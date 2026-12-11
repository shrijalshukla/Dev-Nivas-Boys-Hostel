import { Router, Response } from 'express';
import db from '../db.js';
import {
  authenticate,
  requireAdmin,
  requireStudent,
  AuthRequest,
} from '../middleware/auth.middleware.js';
import {
  adminManualAttendanceOverride,
  closeAttendanceWindowAndNotify,
  getAdminAttendanceDashboard,
  getAttendanceConfig,
  markStudentNightAttendance,
  updateAttendanceConfig,
} from '../services/attendanceService.js';
import { getISTNow, isWithinTimeWindow } from '../utils/istTime.js';

const router = Router();

// --- STUDENT PORTAL ROUTES ---

// Get today's attendance status, window info (IST), and student's own history
router.get('/student/status', authenticate, requireStudent, (req: AuthRequest, res: Response) => {
  const studentId = req.user!.studentId!;
  const config = getAttendanceConfig();
  const ist = getISTNow();
  const withinWindow = isWithinTimeWindow(ist.timeStr, config.window_start_ist, config.window_end_ist);

  const todayRecord = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? AND attendance_date = ?`)
    .get(studentId, ist.dateStr);

  const history = db
    .prepare(
      `SELECT id, attendance_date, status, verification_status, submitted_at, distance_m, is_suspicious, manual_override_reason
       FROM attendance_records WHERE student_id = ? ORDER BY attendance_date DESC LIMIT 30`
    )
    .all(studentId);

  res.json({
    istNow: ist,
    window: {
      startIst: config.window_start_ist,
      endIst: config.window_end_ist,
      isOpen: withinWindow,
      geofenceRadiusMeters: config.geofence_radius_m,
    },
    todayRecord: todayRecord || null,
    history,
  });
});

// Mark student night attendance using live GPS coordinates verified on backend
router.post('/student/mark', authenticate, requireStudent, (req: AuthRequest, res: Response) => {
  const studentId = req.user!.studentId!;
  const { latitude, longitude, accuracy, locationDenied, isMockFlagged } = req.body || {};

  const result = markStudentNightAttendance({
    studentId,
    latitude: latitude !== undefined && latitude !== null ? Number(latitude) : null,
    longitude: longitude !== undefined && longitude !== null ? Number(longitude) : null,
    accuracy: accuracy !== undefined && accuracy !== null ? Number(accuracy) : null,
    locationDenied: Boolean(locationDenied),
    isMockFlagged: Boolean(isMockFlagged),
  });

  if (!result.ok) {
    return res.status(result.httpStatus).json(result);
  }
  return res.json(result);
});

// --- ADMIN PORTAL ROUTES ---

router.get('/admin/dashboard', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : undefined;
  const campusRaw = req.query.campusId;
  const campusId =
    campusRaw && campusRaw !== 'all' && !Number.isNaN(Number(campusRaw)) ? Number(campusRaw) : null;
  const roomNumber =
    typeof req.query.room === 'string' && req.query.room ? req.query.room : undefined;
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

  const dashboard = getAdminAttendanceDashboard({ date, campusId, roomNumber, status });
  res.json(dashboard);
});

router.get('/admin/student/:studentId', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.studentId as string, 10);
  const student = db
    .prepare(
      `SELECT s.id, s.name, s.personal_code, r.room_number, c.name as campus_name
       FROM students s
       LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
       LEFT JOIN rooms r ON ra.room_id = r.id
       LEFT JOIN campuses c ON ra.campus_id = c.id
       WHERE s.id = ?`
    )
    .get(studentId);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }
  const history = db
    .prepare(`SELECT * FROM attendance_records WHERE student_id = ? ORDER BY attendance_date DESC LIMIT 60`)
    .all(studentId);
  res.json({ student, history });
});

router.post('/admin/override', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { studentId, attendanceDate, status, reason } = req.body || {};
  if (!studentId || !attendanceDate || !['PRESENT', 'ABSENT', 'UNVERIFIED'].includes(status)) {
    return res.status(400).json({ error: 'studentId, attendanceDate, and valid status are required.' });
  }
  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ error: 'Mandatory reason is required for manual attendance correction.' });
  }
  try {
    const record = adminManualAttendanceOverride({
      studentId: Number(studentId),
      attendanceDate: String(attendanceDate),
      status,
      reason: String(reason).trim(),
      adminUsername: req.user?.username || 'admin',
    });
    res.json({ message: 'Attendance manually updated and audited.', record });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Override failed.' });
  }
});

router.get('/admin/config', authenticate, requireAdmin, (_req: AuthRequest, res: Response) => {
  res.json({ config: getAttendanceConfig() });
});

router.put('/admin/config', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const config = updateAttendanceConfig(req.body || {});
  res.json({ message: 'Geofence and attendance settings updated.', config });
});

router.post('/admin/close-window', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { dateStr, forceTestMode, ignoreTimeCheck } = req.body || {};
  const result = await closeAttendanceWindowAndNotify({
    dateStr,
    forceTestMode: forceTestMode !== false,
    ignoreTimeCheck: Boolean(ignoreTimeCheck),
  });
  res.json(result);
});

export default router;
