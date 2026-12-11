import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, requireStudentOrAdmin, AuthRequest } from '../middleware/auth.middleware.js';
import { getAttendanceConfig, updateAttendanceConfig } from '../services/attendanceService.js';
import {
  calculateAndApplyLateFees,
  runMonthlyRentReminders,
  waiveOrAdjustLateFee
} from '../services/rentAutomationService.js';

const router = Router();

// Helper to generate unique receipt numbers
function generateReceiptNumber(prefix = 'REC'): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${timestamp}-${random}`;
}

// 1. Fee Statistics Summary (Admin Only)
router.get('/summary', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const currentMonth = new Date().toISOString().substring(0, 7);

  const monthSummary = db.prepare(`
    SELECT COALESCE(SUM(rent_charged), 0) as expected_rent,
           COALESCE(SUM(paid_amount), 0) as collected_rent,
           COALESCE(SUM(pending_amount), 0) as pending_rent
    FROM rent_charges WHERE month_year = ?
  `).get(currentMonth) as any;

  const totalSummary = db.prepare(`
    SELECT COALESCE(SUM(rent_charged), 0) as total_expected,
           COALESCE(SUM(paid_amount), 0) as total_collected,
           COALESCE(SUM(pending_amount), 0) as total_pending
    FROM rent_charges
  `).get() as any;

  const fineSummary = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_fines,
           COALESCE(SUM(CASE WHEN status = 'UNPAID' THEN amount ELSE 0 END), 0) as unpaid_fines
    FROM fines
  `).get() as any;

  const collectionRate = totalSummary.total_expected > 0 
    ? Math.round((totalSummary.total_collected / totalSummary.total_expected) * 100) 
    : 100;

  res.json({
    currentMonth,
    monthExpected: monthSummary.expected_rent,
    monthCollected: monthSummary.collected_rent,
    monthPending: monthSummary.pending_rent,
    totalExpected: totalSummary.total_expected,
    totalCollected: totalSummary.total_collected,
    totalPending: totalSummary.total_pending,
    unpaidFines: fineSummary.unpaid_fines,
    collectionRate
  });
});

// 2. Collect Rent Payment (Admin Only)
router.post('/collect-rent', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { studentId, monthYear, amount, paymentDate, paymentMode, referenceNumber, remarks } = req.body;

  if (!studentId || !monthYear || !amount || !paymentMode) {
    return res.status(400).json({ error: 'Student ID, month/year, amount, and payment mode are required.' });
  }

  const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId) as any;
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const payAmount = parseFloat(amount);
  const pDate = paymentDate || new Date().toISOString().split('T')[0];

  // Find or Create Rent Charge for this Month
  let rentCharge = db.prepare(`SELECT * FROM rent_charges WHERE student_id = ? AND month_year = ?`).get(studentId, monthYear) as any;

  if (!rentCharge) {
    const rentCharged = student.monthly_rent;
    const pendingAmount = Math.max(0, rentCharged - payAmount);
    const status = pendingAmount === 0 ? 'PAID' : (payAmount > 0 ? 'PARTIAL' : 'PENDING');

    const resRC = db.prepare(`
      INSERT INTO rent_charges (student_id, month_year, rent_charged, paid_amount, pending_amount, status, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(studentId, monthYear, rentCharged, payAmount, pendingAmount, status, `${monthYear}-05`);

    rentCharge = { id: resRC.lastInsertRowid, rent_charged: rentCharged, paid_amount: payAmount, pending_amount: pendingAmount };
  } else {
    const newPaid = rentCharge.paid_amount + payAmount;
    const totalDue = rentCharge.rent_charged + (rentCharge.late_fee_amount || 0);
    const newPending = Math.max(0, totalDue - newPaid);
    const status = newPending === 0 ? 'PAID' : 'PARTIAL';

    db.prepare(`
      UPDATE rent_charges
      SET paid_amount = ?, pending_amount = ?, status = ?
      WHERE id = ?
    `).run(newPaid, newPending, status, rentCharge.id);
  }

  // Create Payment Record
  const receiptNum = generateReceiptNumber('REC');
  const payRes = db.prepare(`
    INSERT INTO payments (student_id, rent_charge_id, receipt_number, month_year, amount, payment_date, payment_mode, reference_number, remarks, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ADMIN')
  `).run(studentId, rentCharge.id, receiptNum, monthYear, payAmount, pDate, paymentMode, referenceNumber || null, remarks || null);

  const paymentId = payRes.lastInsertRowid as number;

  // Generate Printable Receipt Record
  const roomInfo = db.prepare(`
    SELECT r.room_number, c.name as campus_name, b.bed_number
    FROM room_allocations ra
    JOIN rooms r ON ra.room_id = r.id
    JOIN campuses c ON ra.campus_id = c.id
    JOIN beds b ON ra.bed_id = b.id
    WHERE ra.student_id = ? AND ra.is_current = 1
  `).get(studentId) as any || { room_number: 'N/A', campus_name: 'N/A', bed_number: 'N/A' };

  const detailsJson = JSON.stringify({
    studentName: student.name,
    studentMobile: student.student_mobile,
    fatherName: student.father_name,
    campus: roomInfo.campus_name,
    room: roomInfo.room_number,
    bed: roomInfo.bed_number,
    monthYear,
    remarks
  });

  db.prepare(`
    INSERT INTO receipts (receipt_number, student_id, payment_id, receipt_type, amount, date, payment_mode, transaction_id, details_json)
    VALUES (?, ?, ?, 'RENT', ?, ?, ?, ?, ?)
  `).run(receiptNum, studentId, paymentId, payAmount, pDate, paymentMode, referenceNumber || 'N/A', detailsJson);

  // Send Notification
  db.prepare(`
    INSERT INTO notifications (student_id, title, message, type)
    VALUES (?, 'Payment Received', ?, 'PAYMENT')
  `).run(studentId, `Payment of ₹${payAmount} received for ${monthYear}. Receipt #: ${receiptNum}`);

  res.status(201).json({
    message: 'Rent payment collected successfully.',
    receiptNumber: receiptNum,
    paymentId
  });
});

// 3. Record Security Deposit (Admin Only)
router.post('/security-deposits', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { studentId, depositAmount, paidAmount, paymentDate, paymentMode, referenceNumber } = req.body;

  if (!studentId || !depositAmount) {
    return res.status(400).json({ error: 'Student ID and deposit amount are required.' });
  }

  const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId) as any;
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const total = parseFloat(depositAmount);
  const paid = paidAmount ? parseFloat(paidAmount) : total;
  const pending = Math.max(0, total - paid);
  const pDate = paymentDate || new Date().toISOString().split('T')[0];
  const receiptNum = generateReceiptNumber('DEP');

  const depRes = db.prepare(`
    INSERT INTO security_deposits (student_id, deposit_amount, paid_amount, pending_amount, payment_date, payment_mode, reference_number, receipt_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(studentId, total, paid, pending, pDate, paymentMode || 'Cash', referenceNumber || null, receiptNum);

  const depositId = depRes.lastInsertRowid as number;

  db.prepare(`
    INSERT INTO receipts (receipt_number, student_id, deposit_id, receipt_type, amount, date, payment_mode, transaction_id, details_json)
    VALUES (?, ?, ?, 'SECURITY_DEPOSIT', ?, ?, ?, ?, ?)
  `).run(
    receiptNum,
    studentId,
    depositId,
    paid,
    pDate,
    paymentMode || 'Cash',
    referenceNumber || 'N/A',
    JSON.stringify({ type: 'Security Deposit', studentName: student.name })
  );

  res.status(201).json({
    message: 'Security deposit recorded successfully.',
    receiptNumber: receiptNum
  });
});

// List Security Deposits
router.get('/security-deposits', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    const deposits = db.prepare(`
      SELECT sd.*, s.name as student_name, s.personal_code
      FROM security_deposits sd
      JOIN students s ON sd.student_id = s.id
      WHERE sd.student_id = ?
      ORDER BY sd.id DESC
    `).all(req.user.studentId);
    return res.json({ deposits });
  } else {
    const deposits = db.prepare(`
      SELECT sd.*, s.name as student_name, s.personal_code, s.student_mobile, r.room_number, c.name as campus_name
      FROM security_deposits sd
      JOIN students s ON sd.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN campuses c ON ra.campus_id = c.id
      ORDER BY sd.id DESC
    `).all();
    return res.json({ deposits });
  }
});

// List Payments / Rent Ledger
router.get('/payments', authenticate, (req: AuthRequest, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  if (req.user?.role === 'STUDENT') {
    const payments = db.prepare(`
      SELECT p.*, s.name as student_name, s.personal_code
      FROM payments p
      JOIN students s ON p.student_id = s.id
      WHERE p.student_id = ?
      ORDER BY p.id DESC
      LIMIT ?
    `).all(req.user.studentId, limit);
    return res.json({ payments });
  } else {
    const payments = db.prepare(`
      SELECT p.*, s.name as student_name, s.personal_code, s.student_mobile, r.room_number
      FROM payments p
      JOIN students s ON p.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      ORDER BY p.id DESC
      LIMIT ?
    `).all(limit);
    return res.json({ payments });
  }
});

// List Rent Charges by Month
router.get('/rent-charges', authenticate, (req: AuthRequest, res: Response) => {
  const month = (req.query.month as string) || new Date().toISOString().substring(0, 7);
  if (req.user?.role === 'STUDENT') {
    const charges = db.prepare(`
      SELECT rc.*, s.name as student_name
      FROM rent_charges rc
      JOIN students s ON rc.student_id = s.id
      WHERE rc.student_id = ?
      ORDER BY rc.month_year DESC
    `).all(req.user.studentId);
    return res.json({ charges });
  } else {
    const charges = db.prepare(`
      SELECT rc.*, s.name as student_name, s.personal_code, s.student_mobile, r.room_number
      FROM rent_charges rc
      JOIN students s ON rc.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE rc.month_year = ?
      ORDER BY rc.id DESC
    `).all(month);
    return res.json({ charges, month });
  }
});

// 4. Get Receipts List (Protected: Student ONLY sees their own receipts!)
router.get('/receipts', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    const studentId = req.user.studentId;
    const receipts = db.prepare(`
      SELECT rec.*, s.name as student_name, s.personal_code
      FROM receipts rec
      JOIN students s ON rec.student_id = s.id
      WHERE rec.student_id = ?
      ORDER BY rec.id DESC
    `).all(studentId);
    return res.json({ receipts });
  } else {
    const { studentId, search } = req.query;
    let query = `
      SELECT rec.*, s.name as student_name, s.personal_code, s.student_mobile
      FROM receipts rec
      JOIN students s ON rec.student_id = s.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (studentId) {
      query += ` AND rec.student_id = ?`;
      params.push(studentId);
    }
    if (search) {
      query += ` AND (rec.receipt_number LIKE ? OR s.name LIKE ? OR s.personal_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    query += ` ORDER BY rec.id DESC`;
    const receipts = db.prepare(query).all(...params);
    return res.json({ receipts });
  }
});

// 5. Get Single Receipt Detail by Receipt Number
router.get('/receipts/:receiptNumber', authenticate, (req: AuthRequest, res: Response) => {
  const { receiptNumber } = req.params;

  const receipt = db.prepare(`
    SELECT rec.*, s.name as student_name, s.father_name, s.student_mobile, s.personal_code,
           r.room_number, c.name as campus_name, b.bed_number
    FROM receipts rec
    JOIN students s ON rec.student_id = s.id
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    LEFT JOIN beds b ON ra.bed_id = b.id
    WHERE rec.receipt_number = ?
  `).get(receiptNumber) as any;

  if (!receipt) {
    return res.status(404).json({ error: 'Receipt not found.' });
  }

  // Security check: Student can only view their own receipt
  if (req.user?.role === 'STUDENT' && req.user.studentId !== receipt.student_id) {
    return res.status(403).json({ error: 'Access denied. You cannot view another student receipt.' });
  }

  res.json({ receipt });
});

// 6. Manage Fines
router.get('/fines', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    const fines = db.prepare(`SELECT * FROM fines WHERE student_id = ? ORDER BY id DESC`).all(req.user.studentId);
    return res.json({ fines });
  } else {
    const fines = db.prepare(`
      SELECT f.*, s.name as student_name, s.personal_code, r.room_number
      FROM fines f
      JOIN students s ON f.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      ORDER BY f.id DESC
    `).all();
    return res.json({ fines });
  }
});

router.post('/fines', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { studentId, reason, fineType, amount, date, dueDate, notes } = req.body;

  if (!studentId || !reason || !amount) {
    return res.status(400).json({ error: 'Student ID, reason, and amount are required.' });
  }

  const fDate = date || new Date().toISOString().split('T')[0];
  const fDueDate = dueDate || fDate;

  const fineRes = db.prepare(`
    INSERT INTO fines (student_id, reason, fine_type, amount, date, due_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'UNPAID', ?)
  `).run(studentId, reason, fineType || 'General', parseFloat(amount), fDate, fDueDate, notes || null);

  db.prepare(`
    INSERT INTO notifications (student_id, title, message, type)
    VALUES (?, 'Fine Issued', ?, 'FINE')
  `).run(studentId, `A fine of ₹${amount} has been issued for: ${reason}`);

  res.status(201).json({ message: 'Fine issued successfully.', fineId: fineRes.lastInsertRowid });
});

router.put('/fines/:id/status', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const fineId = parseInt(req.params.id as string);
  const { status } = req.body;

  if (!['UNPAID', 'PAID', 'WAIVED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid fine status.' });
  }

  db.prepare(`UPDATE fines SET status = ? WHERE id = ?`).run(status, fineId);

  res.json({ message: `Fine status updated to ${status}.` });
});

// 7. Monthly Fee Ledger (includes Rent, Late Fees, Payments & Waive Logs)
router.get('/ledger', authenticate, (req: AuthRequest, res: Response) => {
  const month = req.query.month as string | undefined;

  if (req.user?.role === 'STUDENT') {
    const charges = db.prepare(`
      SELECT rc.*, s.name as student_name, s.personal_code
      FROM rent_charges rc
      JOIN students s ON rc.student_id = s.id
      WHERE rc.student_id = ?
      ORDER BY rc.month_year DESC
    `).all(req.user.studentId) as any[];

    const lateFeeEntries = db.prepare(`
      SELECT * FROM late_fee_entries WHERE student_id = ? ORDER BY charge_date DESC
    `).all(req.user.studentId);

    const config = getAttendanceConfig();
    return res.json({ charges, lateFeeEntries, config });
  }

  const charges = db.prepare(`
    SELECT rc.*, s.name as student_name, s.personal_code, s.student_mobile, r.room_number, c.name as campus_name
    FROM rent_charges rc
    JOIN students s ON rc.student_id = s.id
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    ${month ? 'WHERE rc.month_year = ?' : ''}
    ORDER BY rc.month_year DESC, rc.id DESC
  `).all(...(month ? [month] : [])) as any[];

  const lateFeeEntries = db.prepare(`
    SELECT lfe.*, s.name as student_name
    FROM late_fee_entries lfe
    JOIN students s ON lfe.student_id = s.id
    ORDER BY lfe.charge_date DESC LIMIT 100
  `).all();

  const auditLogs = db.prepare(`
    SELECT lfa.*, s.name as student_name
    FROM late_fee_audit_logs lfa
    JOIN students s ON lfa.student_id = s.id
    ORDER BY lfa.id DESC LIMIT 30
  `).all();

  const config = getAttendanceConfig();
  return res.json({ charges, lateFeeEntries, auditLogs, config });
});

// 8. Admin Waive / Adjust Late Fee (mandatory reason + audit log)
router.post('/late-fee-waive', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { rentChargeId, action, newLateFeeAmount, reason } = req.body || {};
  if (!rentChargeId || !reason || !String(reason).trim()) {
    return res.status(400).json({ error: 'rentChargeId and a mandatory reason are required.' });
  }
  try {
    const updated = waiveOrAdjustLateFee({
      rentChargeId: Number(rentChargeId),
      action: action === 'ADJUST_AMOUNT' ? 'ADJUST_AMOUNT' : 'WAIVE_ALL',
      newLateFeeAmount: newLateFeeAmount !== undefined ? Number(newLateFeeAmount) : undefined,
      reason: String(reason).trim(),
      adminUsername: req.user?.username || 'admin'
    });
    res.json({ message: 'Late fee adjustment saved.', charge: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to adjust late fee.' });
  }
});

// 9. Admin Trigger / Simulate Late Fee Calculation & Monthly Rent Reminders
router.post('/run-late-fees', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { simulatedDate, notifyGuardians, forceTestMode } = req.body || {};
  const result = await calculateAndApplyLateFees({
    simulatedDate,
    notifyGuardians: Boolean(notifyGuardians),
    forceTestMode: forceTestMode !== false
  });
  res.json(result);
});

router.post('/run-monthly-reminders', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { simulatedDate, forceTestMode, ignoreDayCheck } = req.body || {};
  const result = await runMonthlyRentReminders({
    simulatedDate,
    forceTestMode: forceTestMode !== false,
    ignoreDayCheck: Boolean(ignoreDayCheck)
  });
  res.json(result);
});

router.get('/automation-config', authenticate, requireAdmin, (_req: AuthRequest, res: Response) => {
  res.json({ config: getAttendanceConfig() });
});

router.put('/automation-config', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const config = updateAttendanceConfig(req.body || {});
  res.json({ message: 'Rent & automation settings updated.', config });
});

export default router;
