import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import {
  authenticate,
  requireAdmin,
  requireGuardian,
  AuthRequest,
} from '../middleware/auth.middleware.js';
import { getAttendanceConfig } from '../services/attendanceService.js';
import { dispatchGuardianSms } from '../services/smsService.js';
import { getISTNow } from '../utils/istTime.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_niwas_hostel_super_secret_jwt_key_2026_indore';

function last10Digits(mobile: string): string {
  const d = (mobile || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

// 1. Guardian Portal Login (Father/Guardian Registered Mobile + Ward Personal Code)
router.post('/login', (req, res) => {
  const { guardianMobile, studentCode } = req.body || {};
  if (!guardianMobile || !studentCode) {
    return res.status(400).json({ error: 'Registered guardian mobile and student personal code are required.' });
  }

  const cleanMobile = last10Digits(String(guardianMobile));
  const cleanCode = String(studentCode).trim();

  const student = db
    .prepare(
      `
      SELECT s.*, c.name as campus_name, r.room_number, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE UPPER(s.personal_code) = UPPER(?) AND s.status = 'ACTIVE'
      `
    )
    .get(cleanCode) as any;

  if (!student || last10Digits(student.father_mobile) !== cleanMobile || !cleanMobile) {
    return res.status(401).json({
      error: 'Invalid guardian mobile number or student personal code.',
    });
  }

  const token = jwt.sign(
    {
      userId: student.id,
      username: `guardian_${student.personal_code}`,
      role: 'GUARDIAN',
      studentId: student.id,
      guardianName: student.father_name,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: {
      id: student.id,
      role: 'GUARDIAN',
      studentId: student.id,
      name: student.father_name,
      studentName: student.name,
      personalCode: student.personal_code,
      campusName: student.campus_name,
      roomNumber: student.room_number,
      bedNumber: student.bed_number,
    },
    message: `Welcome, ${student.father_name}!`,
  });
});

// 2. Guardian Own Ward View (Strictly scoped to req.user.studentId)
router.get('/portal', authenticate, requireGuardian, (req: AuthRequest, res: Response) => {
  const studentId = req.user!.studentId!;
  const ist = getISTNow();
  const config = getAttendanceConfig();

  const ward = db
    .prepare(
      `
      SELECT s.id, s.name, s.personal_code, s.father_name, s.father_mobile, s.guardian_relation,
             s.guardian_verified, s.guardian_consent, s.monthly_rent, s.status,
             c.name as campus_name, fl.name as floor_name, r.room_number, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN floors fl ON ra.floor_id = fl.id
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE s.id = ?
      `
    )
    .get(studentId) as any;

  if (!ward) {
    return res.status(404).json({ error: 'Ward record not found.' });
  }

  const todayAttendance = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
    .get(studentId, ist.dateStr);

  const attendanceHistory = db
    .prepare(
      `SELECT attendance_date, status, verification_status, submitted_at, distance_m
       FROM attendance_records WHERE student_id = ? ORDER BY attendance_date DESC LIMIT 30`
    )
    .all(studentId);

  const rentCharges = db
    .prepare(`SELECT * FROM rent_charges WHERE student_id = ? ORDER BY month_year DESC`)
    .all(studentId) as any[];

  const payments = db
    .prepare(
      `SELECT receipt_number, month_year, amount, payment_date, payment_mode
       FROM payments WHERE student_id = ? ORDER BY id DESC LIMIT 12`
    )
    .all(studentId);

  const notices = db
    .prepare(`SELECT id, title, description, priority, date FROM notices WHERE is_published = 1 ORDER BY id DESC LIMIT 10`)
    .all();

  const totalPendingRent = rentCharges.reduce((a, r) => a + Number(r.pending_amount || 0), 0);
  const dueDay = String(config.rent_due_day || 5).padStart(2, '0');
  const upcomingDueDate = `${ist.monthYear}-${dueDay}`;

  res.json({
    ward,
    istDate: ist.dateStr,
    todayAttendance: todayAttendance || { attendance_date: ist.dateStr, status: 'PENDING' },
    attendanceHistory,
    rentSummary: {
      monthlyRent: ward.monthly_rent,
      totalPendingBalance: totalPendingRent,
      upcomingDueDate,
      lateFeePerDay: config.late_fee_per_day,
    },
    rentCharges,
    payments,
    notices,
  });
});

// --- ADMIN GUARDIAN MANAGEMENT ROUTES ---

router.get('/admin/contacts', authenticate, requireAdmin, (_req: AuthRequest, res: Response) => {
  const contacts = db
    .prepare(
      `
      SELECT s.id, s.name, s.personal_code, s.student_mobile, s.father_name, s.father_mobile,
             s.guardian_relation, s.guardian_verified, s.guardian_consent, s.guardian_consent_date,
             c.name as campus_name, r.room_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE s.status = 'ACTIVE'
      ORDER BY s.name ASC
      `
    )
    .all();

  res.json({ contacts });
});

router.put('/admin/contacts/:studentId', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.studentId as string, 10);
  const { fatherName, fatherMobile, guardianRelation, guardianVerified, guardianConsent } = req.body || {};

  const existing = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId) as any;
  if (!existing) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const consentFlag = guardianConsent ? 1 : 0;
  const consentDate =
    consentFlag === 1 ? existing.guardian_consent_date || getISTNow().dateStr : null;

  db.prepare(
    `
    UPDATE students
    SET father_name = ?,
        father_mobile = ?,
        guardian_relation = ?,
        guardian_verified = ?,
        guardian_consent = ?,
        guardian_consent_date = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `
  ).run(
    fatherName !== undefined ? String(fatherName).trim() : existing.father_name,
    fatherMobile !== undefined ? String(fatherMobile).trim() : existing.father_mobile,
    guardianRelation !== undefined ? String(guardianRelation).trim() : existing.guardian_relation || 'Father',
    guardianVerified ? 1 : 0,
    consentFlag,
    consentDate,
    studentId
  );

  res.json({ message: 'Guardian contact and consent settings updated.' });
});

router.get('/admin/notification-logs', authenticate, requireAdmin, (_req: AuthRequest, res: Response) => {
  const logs = db
    .prepare(
      `
      SELECT nl.*, s.name as student_name, s.personal_code
      FROM notification_logs nl
      LEFT JOIN students s ON nl.student_id = s.id
      ORDER BY nl.id DESC LIMIT 100
      `
    )
    .all();
  res.json({ logs });
});

router.post('/admin/send-test-sms', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { studentId, customMessage } = req.body || {};
  if (!studentId) {
    return res.status(400).json({ error: 'studentId is required.' });
  }
  const ist = getISTNow();
  const result = await dispatchGuardianSms({
    studentId: Number(studentId),
    notificationType: 'MANUAL_TEST',
    eventDate: ist.dateStr,
    monthYear: ist.monthYear,
    message:
      customMessage ||
      `Dev Niwas Hostel (Test Alert): Verification message for ${ist.dateStr} (${ist.timeStr} IST).`,
    forceTestMode: true,
  });
  res.json({ result });
});

export default router;
