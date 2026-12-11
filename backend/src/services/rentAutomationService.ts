import db from '../db.js';
import { getISTNow } from '../utils/istTime.js';
import { getAttendanceConfig } from './attendanceService.js';
import { dispatchGuardianSms } from './smsService.js';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Ensures every active student has a monthly rent_charge row for monthYear,
 * and on the 1st of the month sends rent reminder notifications + portal alerts.
 */
export async function runMonthlyRentReminders(options?: {
  simulatedDate?: Date | string;
  forceTestMode?: boolean;
  ignoreDayCheck?: boolean;
}) {
  const ist = getISTNow(options?.simulatedDate);
  const config = getAttendanceConfig();
  const dueDay = Number(config.rent_due_day || 5);

  if (!options?.ignoreDayCheck && ist.dayOfMonth !== 1) {
    return {
      executed: false,
      reason: `Monthly reminders run on the 1st of each month (current IST date: ${ist.dateStr}).`,
    };
  }

  const jobKeyDate = ist.monthYear;
  const existingRun = db
    .prepare(
      `SELECT * FROM scheduler_job_runs WHERE job_name = 'monthly_rent_reminder' AND run_date_ist = ?`
    )
    .get(jobKeyDate) as any;

  if (existingRun && !options?.forceTestMode) {
    return {
      executed: false,
      alreadyRan: true,
      reason: `Monthly rent reminders already processed for ${ist.monthYear}.`,
    };
  }

  const activeStudents = db
    .prepare(
      `
      SELECT s.*, r.room_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE s.status = 'ACTIVE'
      `
    )
    .all() as any[];

  const dueDateStr = `${ist.monthYear}-${pad2(dueDay)}`;
  const results: any[] = [];

  for (const st of activeStudents) {
    // Ensure monthly rent_charge exists without creating duplicates
    let charge = db
      .prepare(`SELECT * FROM rent_charges WHERE student_id = ? AND month_year = ?`)
      .get(st.id, ist.monthYear) as any;

    if (!charge) {
      const ins = db
        .prepare(
          `
          INSERT INTO rent_charges (student_id, month_year, rent_charged, paid_amount, pending_amount, status, due_date)
          VALUES (?, ?, ?, 0, ?, 'PENDING', ?)
          `
        )
        .run(st.id, ist.monthYear, st.monthly_rent, st.monthly_rent, dueDateStr);
      charge = db.prepare(`SELECT * FROM rent_charges WHERE id = ?`).get(ins.lastInsertRowid);
    }

    const totalOutstandingRow = db
      .prepare(
        `
        SELECT COALESCE(SUM(MAX(0, rent_charged + COALESCE(late_fee_amount, 0) - paid_amount)), 0) as total_due
        FROM rent_charges WHERE student_id = ?
        `
      )
      .get(st.id) as { total_due: number };

    const totalBalance = totalOutstandingRow?.total_due ?? charge.pending_amount;
    const roomLabel = st.room_number ? `Room ${st.room_number}` : 'Hostel Room';
    const message = `Dev Niwas Hostel: Monthly rent for ${st.name} (${roomLabel}) is ₹${Number(
      st.monthly_rent
    ).toLocaleString()}. Please pay by the due date, ${dueDay}th of this month. Outstanding balance: ₹${Number(
      totalBalance
    ).toLocaleString()}. Pay via Hostel UPI/Office.`;

    // Portal notification for student (avoid duplicate same-month rent reminder)
    const existingNotif = db
      .prepare(
        `SELECT id FROM notifications WHERE student_id = ? AND title = ? AND created_at >= date(?, '-15 days')`
      )
      .get(st.id, `Rent Reminder: ${ist.monthYear}`, ist.dateStr);

    if (!existingNotif) {
      db.prepare(
        `INSERT INTO notifications (student_id, title, message, type) VALUES (?, ?, ?, 'RENT_REMINDER')`
      ).run(st.id, `Rent Reminder: ${ist.monthYear}`, message);
    }

    const smsRes = await dispatchGuardianSms({
      studentId: st.id,
      notificationType: 'RENT_REMINDER_1ST',
      eventDate: `${ist.monthYear}-01`,
      monthYear: ist.monthYear,
      message,
      forceTestMode: options?.forceTestMode,
    });

    results.push({ studentId: st.id, studentName: st.name, balance: totalBalance, sms: smsRes });
  }

  const summary = { monthYear: ist.monthYear, count: results.length, results };
  db.prepare(
    `
    INSERT INTO scheduler_job_runs (job_name, run_date_ist, status, summary_json)
    VALUES ('monthly_rent_reminder', ?, 'COMPLETED', ?)
    ON CONFLICT(job_name, run_date_ist) DO UPDATE SET
      summary_json = excluded.summary_json,
      created_at = CURRENT_TIMESTAMP
    `
  ).run(jobKeyDate, JSON.stringify(summary));

  return { executed: true, ...summary };
}

/**
 * Calculates and persists daily late fees starting from (dueDay + 1)th of the month.
 * Formula: Late Fee = Overdue Days * late_fee_per_day (default ₹100/day).
 * Total Outstanding = Monthly Rent + Late Fee - Payments Received.
 * Idempotent via UNIQUE(rent_charge_id, charge_date).
 */
export async function calculateAndApplyLateFees(options?: {
  simulatedDate?: Date | string;
  notifyGuardians?: boolean;
  forceTestMode?: boolean;
}) {
  const ist = getISTNow(options?.simulatedDate);
  const config = getAttendanceConfig();
  const dueDay = Number(config.rent_due_day || 5);
  const perDay = Number(config.late_fee_per_day ?? 100);
  const enabled = Number(config.late_fee_enabled ?? 1) === 1;

  if (!enabled || perDay <= 0) {
    return { executed: false, reason: 'Automatic late fees are currently disabled by admin.' };
  }

  if (ist.dayOfMonth <= dueDay) {
    return {
      executed: true,
      monthYear: ist.monthYear,
      dayOfMonth: ist.dayOfMonth,
      overdueDays: 0,
      updatedCount: 0,
      message: `No late fee applicable on day ${ist.dayOfMonth} (due date is ${dueDay}th).`,
    };
  }

  const charges = db
    .prepare(
      `
      SELECT rc.*, s.name as student_name, s.status as student_status
      FROM rent_charges rc
      JOIN students s ON rc.student_id = s.id
      WHERE rc.month_year = ? AND s.status = 'ACTIVE'
      `
    )
    .all(ist.monthYear) as any[];

  let updatedCount = 0;
  const overdueSmsResults: any[] = [];

  for (const rc of charges) {
    // Stop adding late fees once monthly rent is fully paid
    const unpaidBaseRent = Math.max(0, Number(rc.rent_charged) - Number(rc.paid_amount));
    if (unpaidBaseRent <= 0 || rc.status === 'PAID') {
      continue;
    }

    // Add daily entry for each overdue day from (dueDay + 1) up to ist.dayOfMonth
    // UNIQUE(rent_charge_id, charge_date) prevents duplicate charges if job runs multiple times
    for (let d = dueDay + 1; d <= ist.dayOfMonth; d++) {
      const chargeDate = `${ist.monthYear}-${pad2(d)}`;
      db.prepare(
        `
        INSERT OR IGNORE INTO late_fee_entries (rent_charge_id, student_id, month_year, charge_date, amount)
        VALUES (?, ?, ?, ?, ?)
        `
      ).run(rc.id, rc.student_id, ist.monthYear, chargeDate, perDay);
    }

    const agg = db
      .prepare(
        `
        SELECT
          COALESCE(SUM(CASE WHEN is_waived = 0 THEN amount ELSE 0 END), 0) as active_late_fee,
          COALESCE(SUM(CASE WHEN is_waived = 1 THEN amount ELSE 0 END), 0) as waived_late_fee,
          COUNT(CASE WHEN is_waived = 0 THEN 1 END) as active_days
        FROM late_fee_entries
        WHERE rent_charge_id = ?
        `
      )
      .get(rc.id) as { active_late_fee: number; waived_late_fee: number; active_days: number };

    const totalOutstanding = Math.max(
      0,
      Number(rc.rent_charged) + agg.active_late_fee - Number(rc.paid_amount)
    );
    const newStatus =
      totalOutstanding === 0 ? 'PAID' : 'OVERDUE';

    db.prepare(
      `
      UPDATE rent_charges
      SET late_fee_amount = ?,
          late_fee_waived = ?,
          late_fee_days = ?,
          last_late_fee_date = ?,
          pending_amount = ?,
          status = ?
      WHERE id = ?
      `
    ).run(
      agg.active_late_fee,
      agg.waived_late_fee,
      agg.active_days,
      ist.dateStr,
      totalOutstanding,
      newStatus,
      rc.id
    );

    updatedCount++;

    // Periodic overdue reminder without spam (days 6, 10, 15, 20, 25)
    if (options?.notifyGuardians && [6, 10, 15, 20, 25].includes(ist.dayOfMonth)) {
      const msg = `Dev Niwas Hostel: Rent for ${rc.student_name} (${ist.monthYear}) is overdue by ${agg.active_days} day(s). Rent: ₹${Number(
        rc.rent_charged
      ).toLocaleString()}, Late Fee: ₹${agg.active_late_fee.toLocaleString()}, Total Due: ₹${totalOutstanding.toLocaleString()}.`;
      const smsRes = await dispatchGuardianSms({
        studentId: rc.student_id,
        notificationType: 'LATE_FEE_REMINDER',
        eventDate: ist.dateStr,
        monthYear: ist.monthYear,
        message: msg,
        forceTestMode: options?.forceTestMode,
      });
      overdueSmsResults.push({ studentName: rc.student_name, ...smsRes });
    }
  }

  return {
    executed: true,
    monthYear: ist.monthYear,
    dayOfMonth: ist.dayOfMonth,
    overdueDays: ist.dayOfMonth - dueDay,
    perDay,
    updatedCount,
    overdueSmsResults,
  };
}

export function waiveOrAdjustLateFee(params: {
  rentChargeId: number;
  action: 'WAIVE_ALL' | 'ADJUST_AMOUNT';
  newLateFeeAmount?: number;
  reason: string;
  adminUsername: string;
}) {
  const { rentChargeId, action, newLateFeeAmount, reason, adminUsername } = params;
  const rc = db.prepare(`SELECT * FROM rent_charges WHERE id = ?`).get(rentChargeId) as any;
  if (!rc) throw new Error('Rent charge record not found.');

  if (action === 'WAIVE_ALL') {
    db.prepare(
      `
      UPDATE late_fee_entries
      SET is_waived = 1, waive_reason = ?, waived_by = ?, waived_at = CURRENT_TIMESTAMP
      WHERE rent_charge_id = ? AND is_waived = 0
      `
    ).run(reason, adminUsername, rentChargeId);

    const waivedTotal = Number(rc.late_fee_amount || 0) + Number(rc.late_fee_waived || 0);
    const totalOutstanding = Math.max(0, Number(rc.rent_charged) - Number(rc.paid_amount));
    const newStatus = totalOutstanding === 0 ? 'PAID' : Number(rc.paid_amount) > 0 ? 'PARTIAL' : 'PENDING';

    db.prepare(
      `
      UPDATE rent_charges
      SET late_fee_amount = 0, late_fee_waived = ?, late_fee_days = 0, pending_amount = ?, status = ?
      WHERE id = ?
      `
    ).run(waivedTotal, totalOutstanding, newStatus, rentChargeId);

    db.prepare(
      `
      INSERT INTO late_fee_audit_logs (rent_charge_id, student_id, month_year, action, amount, reason, performed_by)
      VALUES (?, ?, ?, 'WAIVE_ALL', ?, ?, ?)
      `
    ).run(rentChargeId, rc.student_id, rc.month_year, rc.late_fee_amount || 0, reason, adminUsername);
  } else {
    const adjusted = Math.max(0, Number(newLateFeeAmount ?? 0));
    const diff = Number(rc.late_fee_amount || 0) - adjusted;
    const totalOutstanding = Math.max(0, Number(rc.rent_charged) + adjusted - Number(rc.paid_amount));
    const newStatus = totalOutstanding === 0 ? 'PAID' : Number(rc.paid_amount) > 0 ? 'PARTIAL' : 'OVERDUE';

    db.prepare(
      `
      UPDATE rent_charges
      SET late_fee_amount = ?, late_fee_waived = COALESCE(late_fee_waived, 0) + ?, pending_amount = ?, status = ?
      WHERE id = ?
      `
    ).run(adjusted, Math.max(0, diff), totalOutstanding, newStatus, rentChargeId);

    db.prepare(
      `
      INSERT INTO late_fee_audit_logs (rent_charge_id, student_id, month_year, action, amount, reason, performed_by)
      VALUES (?, ?, ?, 'ADJUST_AMOUNT', ?, ?, ?)
      `
    ).run(rentChargeId, rc.student_id, rc.month_year, adjusted, reason, adminUsername);
  }

  return db.prepare(`SELECT * FROM rent_charges WHERE id = ?`).get(rentChargeId);
}
