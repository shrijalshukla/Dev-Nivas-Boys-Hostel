import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// 1. Comprehensive Dashboard & Report Metrics (Admin Only)
router.get('/dashboard', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const totalStudents = (db.prepare(`SELECT count(*) as cnt FROM students`).get() as any).cnt;
  const activeStudents = (db.prepare(`SELECT count(*) as cnt FROM students WHERE status = 'ACTIVE'`).get() as any).cnt;

  const totalRooms = (db.prepare(`SELECT count(*) as cnt FROM rooms`).get() as any).cnt;
  const occupiedRooms = (db.prepare(`SELECT count(*) as cnt FROM rooms WHERE status = 'FULL'`).get() as any).cnt;
  const partialRooms = (db.prepare(`SELECT count(*) as cnt FROM rooms WHERE status = 'PARTIALLY OCCUPIED'`).get() as any).cnt;
  const emptyRooms = (db.prepare(`SELECT count(*) as cnt FROM rooms WHERE status = 'EMPTY'`).get() as any).cnt;

  const totalBeds = (db.prepare(`SELECT count(*) as cnt FROM beds`).get() as any).cnt;
  const occupiedBeds = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE is_occupied = 1`).get() as any).cnt;
  const availableBeds = totalBeds - occupiedBeds;

  const currentMonth = new Date().toISOString().substring(0, 7);

  const rentStats = db.prepare(`
    SELECT COALESCE(SUM(rent_charged), 0) as expected,
           COALESCE(SUM(paid_amount), 0) as collected,
           COALESCE(SUM(pending_amount), 0) as pending
    FROM rent_charges WHERE month_year = ?
  `).get(currentMonth) as any;

  const totalExpenses = (db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM expenses`).get() as any).total;
  const outstandingFines = (db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM fines WHERE status = 'UNPAID'`).get() as any).total;

  // Recent lists
  const recentAdmissions = db.prepare(`
    SELECT s.id, s.name, s.personal_code, s.entry_date, s.student_mobile, r.room_number, c.name as campus_name
    FROM students s
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    ORDER BY s.id DESC LIMIT 5
  `).all();

  const recentPayments = db.prepare(`
    SELECT p.*, s.name as student_name, s.personal_code
    FROM payments p
    JOIN students s ON p.student_id = s.id
    ORDER BY p.id DESC LIMIT 5
  `).all();

  const recentComplaints = db.prepare(`
    SELECT c.*, s.name as student_name
    FROM complaints c
    JOIN students s ON c.student_id = s.id
    ORDER BY c.id DESC LIMIT 5
  `).all();

  const recentNotices = db.prepare(`SELECT * FROM notices ORDER BY id DESC LIMIT 5`).all();

  res.json({
    kpis: {
      totalStudents,
      activeStudents,
      totalRooms,
      occupiedRooms,
      partialRooms,
      emptyRooms,
      totalBeds,
      occupiedBeds,
      availableBeds,
      expectedMonthlyRent: rentStats.expected,
      collectedThisMonth: rentStats.collected,
      pendingThisMonth: rentStats.pending,
      totalExpenses,
      outstandingFines
    },
    recentAdmissions,
    recentPayments,
    recentComplaints,
    recentNotices
  });
});

// 2. Specific Report Endpoints (Occupancy, Rent, Expenses, Fines, Staff)
router.get('/export', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { type, campus, month } = req.query;

  if (type === 'students') {
    let query = `
      SELECT s.id, s.name, s.father_name, s.student_mobile, s.father_mobile, s.personal_code,
             s.dob, s.entry_date, s.status, s.monthly_rent, c.name as campus_name, r.room_number, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (campus) {
      query += ` AND c.name = ?`;
      params.push(campus);
    }
    const data = db.prepare(query).all(...params);
    return res.json({ data });
  }

  if (type === 'occupancy') {
    const data = db.prepare(`
      SELECT c.name as campus_name, fl.name as floor_name, r.room_number, r.capacity, r.rent_amount, r.status,
             (SELECT count(*) FROM beds WHERE room_id = r.id AND is_occupied = 1) as occupied_beds
      FROM rooms r
      JOIN floors fl ON r.floor_id = fl.id
      JOIN campuses c ON r.campus_id = c.id
      ORDER BY c.id, fl.floor_level, r.room_number
    `).all();
    return res.json({ data });
  }

  if (type === 'rent') {
    const m = (month as string) || new Date().toISOString().substring(0, 7);
    const data = db.prepare(`
      SELECT rc.*, s.name as student_name, s.personal_code, s.student_mobile, r.room_number
      FROM rent_charges rc
      JOIN students s ON rc.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      WHERE rc.month_year = ?
      ORDER BY rc.id DESC
    `).all(m);
    return res.json({ data, month: m });
  }

  if (type === 'expenses') {
    const data = db.prepare(`SELECT * FROM expenses ORDER BY date DESC`).all();
    return res.json({ data });
  }

  res.status(400).json({ error: 'Invalid report type specified.' });
});

export default router;
