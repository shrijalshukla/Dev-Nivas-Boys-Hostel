import db from '../db.js';
import {
  getISTNow,
  haversineDistanceMeters,
  isAfterTimeWindow,
  isWithinTimeWindow,
} from '../utils/istTime.js';
import { dispatchGuardianSms } from './smsService.js';

export function getAttendanceConfig() {
  const row = db.prepare(`SELECT * FROM attendance_settings WHERE id = 1`).get() as any;
  return (
    row || {
      id: 1,
      hostel_latitude: parseFloat(process.env.HOSTEL_LATITUDE || '22.6915'),
      hostel_longitude: parseFloat(process.env.HOSTEL_LONGITUDE || '75.8676'),
      geofence_radius_m: parseInt(process.env.HOSTEL_GEOFENCE_RADIUS || '100', 10),
      window_start_ist: '21:30',
      window_end_ist: '22:30',
      auto_absent_sms_enabled: 1,
      rent_due_day: 5,
      late_fee_per_day: 100,
      late_fee_enabled: 1,
      sms_test_mode: 1,
    }
  );
}

export function updateAttendanceConfig(updates: Record<string, any>) {
  const cur = getAttendanceConfig();
  const next = {
    hostel_latitude:
      updates.hostelLatitude !== undefined ? Number(updates.hostelLatitude) : cur.hostel_latitude,
    hostel_longitude:
      updates.hostelLongitude !== undefined ? Number(updates.hostelLongitude) : cur.hostel_longitude,
    geofence_radius_m:
      updates.geofenceRadiusM !== undefined
        ? Math.max(10, Math.round(Number(updates.geofenceRadiusM)))
        : cur.geofence_radius_m,
    window_start_ist: updates.windowStartIst || cur.window_start_ist,
    window_end_ist: updates.windowEndIst || cur.window_end_ist,
    auto_absent_sms_enabled:
      updates.autoAbsentSmsEnabled !== undefined
        ? updates.autoAbsentSmsEnabled
          ? 1
          : 0
        : cur.auto_absent_sms_enabled,
    rent_due_day:
      updates.rentDueDay !== undefined
        ? Math.min(28, Math.max(1, Math.round(Number(updates.rentDueDay))))
        : cur.rent_due_day,
    late_fee_per_day:
      updates.lateFeePerDay !== undefined
        ? Math.max(0, Number(updates.lateFeePerDay))
        : cur.late_fee_per_day,
    late_fee_enabled:
      updates.lateFeeEnabled !== undefined
        ? updates.lateFeeEnabled
          ? 1
          : 0
        : cur.late_fee_enabled,
    sms_test_mode:
      updates.smsTestMode !== undefined ? (updates.smsTestMode ? 1 : 0) : cur.sms_test_mode,
  };

  db.prepare(
    `
    UPDATE attendance_settings SET
      hostel_latitude = ?,
      hostel_longitude = ?,
      geofence_radius_m = ?,
      window_start_ist = ?,
      window_end_ist = ?,
      auto_absent_sms_enabled = ?,
      rent_due_day = ?,
      late_fee_per_day = ?,
      late_fee_enabled = ?,
      sms_test_mode = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
    `
  ).run(
    next.hostel_latitude,
    next.hostel_longitude,
    next.geofence_radius_m,
    next.window_start_ist,
    next.window_end_ist,
    next.auto_absent_sms_enabled,
    next.rent_due_day,
    next.late_fee_per_day,
    next.late_fee_enabled,
    next.sms_test_mode
  );

  return getAttendanceConfig();
}

export function markStudentNightAttendance(params: {
  studentId: number;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  locationDenied?: boolean;
  isMockFlagged?: boolean;
  referenceTime?: Date | string;
}) {
  const { studentId, latitude, longitude, accuracy, locationDenied, isMockFlagged, referenceTime } = params;
  const config = getAttendanceConfig();
  const ist = getISTNow(referenceTime);

  const student = db
    .prepare(
      `
      SELECT s.id, s.name, s.status, ra.campus_id, r.room_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE s.id = ?
      `
    )
    .get(studentId) as any;

  if (!student || student.status !== 'ACTIVE') {
    return { ok: false, httpStatus: 403, error: 'Active student record not found.' };
  }

  // Prevent duplicate valid submission for the same student & IST date
  const existing = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
    .get(studentId, ist.dateStr) as any;

  if (existing && existing.status === 'PRESENT') {
    return {
      ok: false,
      httpStatus: 409,
      duplicateBlocked: true,
      error: `Attendance already marked PRESENT for today (${ist.dateStr}) at ${existing.submitted_at}.`,
      record: existing,
    };
  }

  // Enforce IST attendance window
  const withinWindow = isWithinTimeWindow(ist.timeStr, config.window_start_ist, config.window_end_ist);
  if (!withinWindow) {
    return {
      ok: false,
      httpStatus: 400,
      outsideWindow: true,
      error: `Night attendance window is closed. Allowed window: ${config.window_start_ist} – ${config.window_end_ist} IST (Current IST: ${ist.timeStr}).`,
      istTime: ist,
    };
  }

  const upsertAttempt = (
    status: 'PRESENT' | 'ABSENT' | 'UNVERIFIED',
    verificationStatus: string,
    distanceM: number | null,
    isSuspicious: number,
    suspiciousReason: string | null
  ) => {
    db.prepare(
      `
      INSERT INTO attendance_records (
        student_id, attendance_date, status, verification_status, submitted_at,
        latitude, longitude, accuracy_m, distance_m, is_suspicious, suspicious_reason,
        marked_by, campus_id, room_number, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'STUDENT', ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(student_id, attendance_date) DO UPDATE SET
        status = excluded.status,
        verification_status = excluded.verification_status,
        submitted_at = excluded.submitted_at,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        accuracy_m = excluded.accuracy_m,
        distance_m = excluded.distance_m,
        is_suspicious = excluded.is_suspicious,
        suspicious_reason = excluded.suspicious_reason,
        marked_by = 'STUDENT',
        updated_at = CURRENT_TIMESTAMP
      `
    ).run(
      studentId,
      ist.dateStr,
      status,
      verificationStatus,
      `${ist.dateStr} ${ist.timeStr} IST`,
      typeof latitude === 'number' ? latitude : null,
      typeof longitude === 'number' ? longitude : null,
      typeof accuracy === 'number' ? accuracy : null,
      distanceM,
      isSuspicious,
      suspiciousReason,
      student.campus_id || null,
      student.room_number || null
    );

    return db
      .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
      .get(studentId, ist.dateStr);
  };

  // Location denied or unavailable -> remains UNVERIFIED, never PRESENT
  if (
    locationDenied ||
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude)
  ) {
    const rec = upsertAttempt(
      'UNVERIFIED',
      locationDenied ? 'LOCATION_DENIED' : 'UNAVAILABLE',
      null,
      0,
      null
    );
    return {
      ok: false,
      httpStatus: 400,
      error: 'Location permission was denied or GPS coordinates could not be verified. Attendance remains UNVERIFIED.',
      record: rec,
    };
  }

  // Basic mock / low-accuracy GPS anomaly detection (honest about limitations)
  let isSuspicious = 0;
  let suspiciousReason: string | null = null;
  if (isMockFlagged) {
    isSuspicious = 1;
    suspiciousReason = 'Client environment signaled potential mock location (GPS spoofing cannot be prevented with 100% certainty).';
  } else if (typeof accuracy === 'number' && accuracy > 1500) {
    isSuspicious = 1;
    suspiciousReason = `Low GPS accuracy (${Math.round(accuracy)}m) indicates approximate network/IP location rather than device GPS.`;
  }

  if (isSuspicious) {
    const rec = upsertAttempt('UNVERIFIED', 'SUSPICIOUS_GPS', null, 1, suspiciousReason);
    return {
      ok: false,
      httpStatus: 400,
      error: `Attendance remains UNVERIFIED: ${suspiciousReason}`,
      record: rec,
    };
  }

  // Calculate backend distance using Haversine
  const distanceM = haversineDistanceMeters(
    latitude,
    longitude,
    Number(config.hostel_latitude),
    Number(config.hostel_longitude)
  );

  if (distanceM > Number(config.geofence_radius_m)) {
    const rec = upsertAttempt('UNVERIFIED', 'OUTSIDE_GEOFENCE', distanceM, 0, null);
    return {
      ok: false,
      httpStatus: 400,
      outsideGeofence: true,
      distanceMeters: distanceM,
      allowedRadiusMeters: config.geofence_radius_m,
      error: 'You are outside the hostel attendance zone.',
      record: rec,
    };
  }

  // Inside geofence & within IST window -> Verified PRESENT
  const rec = upsertAttempt('PRESENT', 'VERIFIED_GPS', distanceM, 0, null);
  return {
    ok: true,
    httpStatus: 200,
    message: `Night attendance verified and marked PRESENT (${distanceM}m from hostel).`,
    distanceMeters: distanceM,
    record: rec,
  };
}

export function adminManualAttendanceOverride(params: {
  studentId: number;
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT' | 'UNVERIFIED';
  reason: string;
  adminUsername: string;
}) {
  const { studentId, attendanceDate, status, reason, adminUsername } = params;
  const student = db
    .prepare(
      `
      SELECT s.id, ra.campus_id, r.room_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE s.id = ?
      `
    )
    .get(studentId) as any;

  if (!student) {
    throw new Error('Student not found.');
  }

  const existing = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
    .get(studentId, attendanceDate) as any;

  const oldStatus = existing ? existing.status : null;
  const ist = getISTNow();

  db.prepare(
    `
    INSERT INTO attendance_records (
      student_id, attendance_date, status, verification_status, submitted_at,
      manual_override_reason, marked_by, campus_id, room_number, updated_at
    ) VALUES (?, ?, ?, 'MANUAL_ADMIN', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(student_id, attendance_date) DO UPDATE SET
      status = excluded.status,
      verification_status = 'MANUAL_ADMIN',
      manual_override_reason = excluded.manual_override_reason,
      marked_by = excluded.marked_by,
      updated_at = CURRENT_TIMESTAMP
    `
  ).run(
    studentId,
    attendanceDate,
    status,
    existing?.submitted_at || `${attendanceDate} ${ist.timeStr} IST (Admin)`,
    reason,
    adminUsername,
    student.campus_id || null,
    student.room_number || null
  );

  const updated = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
    .get(studentId, attendanceDate) as any;

  db.prepare(
    `
    INSERT INTO attendance_audit_logs (
      attendance_id, student_id, attendance_date, old_status, new_status, reason, changed_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `
  ).run(updated.id, studentId, attendanceDate, oldStatus, status, reason, adminUsername);

  return updated;
}

export async function closeAttendanceWindowAndNotify(options?: {
  dateStr?: string;
  forceTestMode?: boolean;
  ignoreTimeCheck?: boolean;
}) {
  const config = getAttendanceConfig();
  const ist = getISTNow();
  const targetDate = options?.dateStr || ist.dateStr;

  if (!options?.ignoreTimeCheck && !isAfterTimeWindow(ist.timeStr, config.window_end_ist)) {
    return {
      executed: false,
      reason: `Attendance window (${config.window_start_ist}–${config.window_end_ist} IST) has not closed yet.`,
    };
  }

  const existingRun = db
    .prepare(`SELECT * FROM scheduler_job_runs WHERE job_name = 'nightly_absent_check' AND run_date_ist = ?`)
    .get(targetDate) as any;

  if (existingRun && !options?.forceTestMode) {
    return {
      executed: false,
      alreadyRan: true,
      reason: `Nightly absent check already executed for ${targetDate}.`,
    };
  }

  const activeStudents = db
    .prepare(
      `
      SELECT s.id, s.name, s.father_name, s.father_mobile, s.guardian_verified, s.guardian_consent,
             ra.campus_id, r.room_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE s.status = 'ACTIVE'
      `
    )
    .all() as any[];

  const absentStudents: any[] = [];
  const smsResults: any[] = [];

  for (const st of activeStudents) {
    const rec = db
      .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
      .get(st.id, targetDate) as any;

    if (!rec || rec.status !== 'PRESENT') {
      if (!rec) {
        db.prepare(
          `
          INSERT INTO attendance_records (
            student_id, attendance_date, status, verification_status, marked_by, campus_id, room_number
          ) VALUES (?, ?, 'ABSENT', 'AUTO_CLOSED_ABSENT', 'SCHEDULER', ?, ?)
          `
        ).run(st.id, targetDate, st.campus_id || null, st.room_number || null);
      } else if (rec.status === 'UNVERIFIED') {
        db.prepare(
          `UPDATE attendance_records SET status = 'ABSENT', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).run(rec.id);
      }

      absentStudents.push({ studentId: st.id, name: st.name });

      if (config.auto_absent_sms_enabled === 1) {
        const msg = `Dev Niwas Hostel: Your ward ${st.name} has not marked verified hostel attendance for tonight (${targetDate}). Please contact the hostel administration for confirmation.`;
        const smsRes = await dispatchGuardianSms({
          studentId: st.id,
          notificationType: 'ABSENT_ALERT',
          eventDate: targetDate,
          monthYear: targetDate.substring(0, 7),
          message: msg,
          forceTestMode: options?.forceTestMode,
        });
        smsResults.push({ studentName: st.name, ...smsRes });
      }
    }
  }

  const summary = {
    targetDate,
    totalActiveStudents: activeStudents.length,
    absentCount: absentStudents.length,
    autoAbsentSmsEnabled: config.auto_absent_sms_enabled === 1,
    smsResults,
  };

  db.prepare(
    `
    INSERT INTO scheduler_job_runs (job_name, run_date_ist, status, summary_json)
    VALUES ('nightly_absent_check', ?, 'COMPLETED', ?)
    ON CONFLICT(job_name, run_date_ist) DO UPDATE SET
      summary_json = excluded.summary_json,
      created_at = CURRENT_TIMESTAMP
    `
  ).run(targetDate, JSON.stringify(summary));

  return { executed: true, ...summary };
}

export function getAdminAttendanceDashboard(filters: {
  date?: string;
  campusId?: number | null;
  roomNumber?: string;
  status?: string;
}) {
  const ist = getISTNow();
  const targetDate = filters.date || ist.dateStr;
  const config = getAttendanceConfig();

  const students = db
    .prepare(
      `
      SELECT s.id as student_id, s.name, s.personal_code, s.student_mobile, s.father_name, s.father_mobile,
             s.guardian_verified, s.guardian_consent,
             ra.campus_id, c.name as campus_name, r.room_number, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE s.status = 'ACTIVE'
      ${filters.campusId ? 'AND ra.campus_id = ?' : ''}
      ${filters.roomNumber ? 'AND r.room_number = ?' : ''}
      ORDER BY c.id, r.room_number, s.name
      `
    )
    .all(
      ...(filters.campusId ? [filters.campusId] : []),
      ...(filters.roomNumber ? [filters.roomNumber] : [])
    ) as any[];

  const dayRecords = db
    .prepare(`SELECT * FROM attendance_records WHERE attendance_date = ?`)
    .all(targetDate) as any[];
  const recMap = new Map<number, any>();
  for (const r of dayRecords) recMap.set(r.student_id, r);

  let rows = students.map((st) => {
    const rec = recMap.get(st.student_id);
    return {
      ...st,
      attendanceDate: targetDate,
      status: rec ? rec.status : 'ABSENT',
      verificationStatus: rec ? rec.verification_status : 'NOT_SUBMITTED',
      submittedAt: rec ? rec.submitted_at : null,
      distanceMeters: rec ? rec.distance_m : null,
      isSuspicious: rec ? rec.is_suspicious : 0,
      suspiciousReason: rec ? rec.suspicious_reason : null,
      manualOverrideReason: rec ? rec.manual_override_reason : null,
      markedBy: rec ? rec.marked_by : null,
      hasRecord: Boolean(rec),
    };
  });

  const presentCount = rows.filter((r) => r.status === 'PRESENT').length;
  const unverifiedCount = rows.filter((r) => r.status === 'UNVERIFIED').length;
  const absentCount = rows.filter((r) => r.status === 'ABSENT').length;

  if (filters.status && filters.status !== 'ALL') {
    rows = rows.filter((r) => r.status === filters.status);
  }

  // Weekly & Monthly summaries
  const monthPrefix = targetDate.substring(0, 7);
  const weeklyRows = db
    .prepare(
      `
      SELECT attendance_date,
             SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) as present_cnt,
             SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) as absent_cnt,
             SUM(CASE WHEN status = 'UNVERIFIED' THEN 1 ELSE 0 END) as unverified_cnt
      FROM attendance_records
      WHERE attendance_date >= date(?, '-6 days') AND attendance_date <= ?
      GROUP BY attendance_date
      ORDER BY attendance_date DESC
      `
    )
    .all(targetDate, targetDate);

  const monthlySummary = db
    .prepare(
      `
      SELECT SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) as present_cnt,
             SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) as absent_cnt,
             SUM(CASE WHEN status = 'UNVERIFIED' THEN 1 ELSE 0 END) as unverified_cnt
      FROM attendance_records
      WHERE attendance_date LIKE ?
      `
    )
    .get(`${monthPrefix}%`) as any;

  const auditLogs = db
    .prepare(
      `
      SELECT al.*, s.name as student_name
      FROM attendance_audit_logs al
      JOIN students s ON al.student_id = s.id
      ORDER BY al.id DESC LIMIT 20
      `
    )
    .all();

  return {
    date: targetDate,
    istNow: ist,
    config,
    kpis: {
      totalStudents: students.length,
      presentStudents: presentCount,
      absentStudents: absentCount,
      unverifiedStudents: unverifiedCount,
    },
    rows,
    weeklyReport: weeklyRows,
    monthlySummary: {
      month: monthPrefix,
      presentCount: monthlySummary?.present_cnt || 0,
      absentCount: monthlySummary?.absent_cnt || 0,
      unverifiedCount: monthlySummary?.unverified_cnt || 0,
    },
    auditLogs,
  };
}
