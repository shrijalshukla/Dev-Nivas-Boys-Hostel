import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authenticate, requireAdmin, requireStudentOrAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Helper to generate personal code: First 3 letters uppercase + YOB
function generatePersonalCode(name: string, dob: string): string {
  const yob = (dob && dob.split('-')[0]) ? dob.split('-')[0] : '2005';
  const cleanName = name.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const prefix = cleanName.substring(0, 3).padEnd(3, 'X');
  let baseCode = `${prefix}${yob}`;

  let code = baseCode;
  let counter = 1;
  while (true) {
    const existing = db.prepare(`SELECT id FROM students WHERE personal_code = ?`).get(code);
    if (!existing) break;
    counter++;
    code = `${baseCode}-${counter}`;
  }
  return code;
}

// 1. Get All Students (Admin Only)
router.get('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { search, campus, floor, room, status, paymentStatus } = req.query;

  let query = `
    SELECT s.*, 
           c.name as campus_name, 
           fl.name as floor_name, 
           r.room_number, 
           b.bed_number,
           ra.room_id,
           ra.bed_id,
           (SELECT COALESCE(SUM(rent_charged), 0) FROM rent_charges WHERE student_id = s.id) as total_charged,
           (SELECT COALESCE(SUM(paid_amount), 0) FROM rent_charges WHERE student_id = s.id) as total_paid,
           (SELECT COALESCE(SUM(pending_amount), 0) FROM rent_charges WHERE student_id = s.id) as pending_rent,
           (SELECT COALESCE(SUM(amount), 0) FROM fines WHERE student_id = s.id AND status = 'UNPAID') as pending_fines
    FROM students s
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN floors fl ON ra.floor_id = fl.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    LEFT JOIN beds b ON ra.bed_id = b.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (status) {
    query += ` AND s.status = ?`;
    params.push(status);
  }

  if (campus) {
    query += ` AND c.name = ?`;
    params.push(campus);
  }

  if (floor) {
    query += ` AND fl.name = ?`;
    params.push(floor);
  }

  if (room) {
    query += ` AND r.room_number = ?`;
    params.push(room);
  }

  if (search) {
    query += ` AND (s.name LIKE ? OR s.student_mobile LIKE ? OR s.father_name LIKE ? OR s.personal_code LIKE ? OR r.room_number LIKE ?)`;
    const searchPattern = `%${search}%`;
    params.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
  }

  query += ` ORDER BY s.id DESC`;

  const students = db.prepare(query).all(...params) as any[];

  // Filter payment status in JS if requested
  let filtered = students;
  if (paymentStatus) {
    filtered = students.filter(st => {
      if (paymentStatus === 'PAID') return st.pending_rent === 0 && st.pending_fines === 0;
      if (paymentStatus === 'PENDING') return st.pending_rent > 0 || st.pending_fines > 0;
      return true;
    });
  }

  res.json({ students: filtered });
});

// 2. Add New Student / Admission (Admin Only)
router.post('/', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const {
    photoUrl,
    name,
    fatherName,
    studentMobile,
    fatherMobile,
    dob,
    entryDate,
    campusId,
    floorId,
    roomId,
    bedId,
    email,
    aadhaar,
    monthlyRent,
    securityDeposit,
    initialPayment,
    notes
  } = req.body;

  if (!name || !fatherName || !studentMobile || !fatherMobile || !dob || !entryDate || !roomId || !bedId || !monthlyRent) {
    return res.status(400).json({ error: 'Please fill in all mandatory admission fields.' });
  }

  // Check bed availability
  const targetBed = db.prepare(`SELECT * FROM beds WHERE id = ?`).get(bedId) as any;
  if (!targetBed) {
    return res.status(404).json({ error: 'Selected bed does not exist.' });
  }
  if (targetBed.is_occupied === 1) {
    return res.status(400).json({ error: 'Selected bed is already occupied! Double allocation blocked.' });
  }

  const room = db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(roomId) as any;
  const floor = db.prepare(`SELECT * FROM floors WHERE id = ?`).get(floorId || room.floor_id) as any;
  const campus = db.prepare(`SELECT * FROM campuses WHERE id = ?`).get(campusId || room.campus_id) as any;

  // Generate Personal Login Code
  const personalCode = generatePersonalCode(name, dob);

  try {
    // Insert Student
    const studentRes = db.prepare(`
      INSERT INTO students (
        photo_url, name, father_name, student_mobile, father_mobile, dob, entry_date, status,
        email, aadhaar, monthly_rent, security_deposit, initial_payment, personal_code, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      photoUrl || null,
      name.trim(),
      fatherName.trim(),
      studentMobile.trim(),
      fatherMobile.trim(),
      dob,
      entryDate,
      email ? email.trim() : null,
      aadhaar ? aadhaar.trim() : null,
      parseFloat(monthlyRent),
      securityDeposit ? parseFloat(securityDeposit) : 0,
      initialPayment ? parseFloat(initialPayment) : 0,
      personalCode,
      notes || null
    );

    const studentId = studentRes.lastInsertRowid as number;

    // Create User account for student login
    const passHash = await bcrypt.hash(personalCode, 10);
    db.prepare(`
      INSERT INTO users (username, password_hash, role, student_id)
      VALUES (?, ?, 'STUDENT', ?)
    `).run(personalCode, passHash, studentId);

    // Occupy Bed
    db.prepare(`UPDATE beds SET is_occupied = 1, occupied_by_student_id = ? WHERE id = ?`).run(studentId, bedId);

    // Update Room Occupancy Status
    const occupiedCount = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE room_id = ? AND is_occupied = 1`).get(roomId) as any).cnt;
    let roomStatus = 'EMPTY';
    if (occupiedCount >= room.capacity) roomStatus = 'FULL';
    else if (occupiedCount > 0) roomStatus = 'PARTIALLY OCCUPIED';
    db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(roomStatus, roomId);

    // Record Room Allocation
    db.prepare(`
      INSERT INTO room_allocations (student_id, campus_id, floor_id, room_id, bed_id, start_date, is_current, reason)
      VALUES (?, ?, ?, ?, ?, ?, 1, 'Initial Admission')
    `).run(studentId, campus.id, floor.id, room.id, bedId, entryDate);

    // Record Room History
    db.prepare(`
      INSERT INTO room_histories (student_id, campus_name, floor_name, room_number, bed_number, start_date, reason)
      VALUES (?, ?, ?, ?, ?, ?, 'Initial Admission')
    `).run(studentId, campus.name, floor.name, room.room_number, targetBed.bed_number, entryDate);

    // Create First Month Rent Charge as PENDING (Admin manually collects rent later via Rent & Fee desk)
    const monthYear = entryDate.substring(0, 7);
    const rentAmount = parseFloat(monthlyRent);

    db.prepare(`
      INSERT INTO rent_charges (student_id, month_year, rent_charged, paid_amount, pending_amount, status, due_date)
      VALUES (?, ?, ?, 0, ?, 'PENDING', ?)
    `).run(studentId, monthYear, rentAmount, rentAmount, `${monthYear}-05`);

    // Record Security Deposit obligation if specified (PENDING until manually collected)
    if (securityDeposit && parseFloat(securityDeposit) > 0) {
      const depAmt = parseFloat(securityDeposit);
      db.prepare(`
        INSERT INTO security_deposits (student_id, deposit_amount, paid_amount, pending_amount, payment_date, payment_mode, receipt_number)
        VALUES (?, ?, 0, ?, ?, 'Pending', NULL)
      `).run(studentId, depAmt, depAmt, entryDate);
    }

    // Create Welcome Notification
    db.prepare(`
      INSERT INTO notifications (student_id, title, message, type)
      VALUES (?, 'Welcome to Dev Niwas Hostel!', ?, 'WELCOME')
    `).run(studentId, `Welcome ${name}! Your personal code is ${personalCode}. Please keep it safe.`);

    return res.status(201).json({
      message: 'Student admitted successfully.',
      studentId,
      personalCode,
      studentName: name
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to add student.' });
  }
});

// 3. Get Student Profile & Full Details
router.get('/:id', authenticate, requireStudentOrAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);

  const student = db.prepare(`
    SELECT s.*, 
           c.name as campus_name, 
           fl.name as floor_name, 
           r.room_number, 
           b.bed_number,
           ra.campus_id, ra.floor_id, ra.room_id, ra.bed_id
    FROM students s
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN floors fl ON ra.floor_id = fl.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    LEFT JOIN beds b ON ra.bed_id = b.id
    WHERE s.id = ?
  `).get(studentId) as any;

  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  // Fetch financial summaries
  const rentSummary = db.prepare(`
    SELECT COALESCE(SUM(rent_charged), 0) as total_charged,
           COALESCE(SUM(paid_amount), 0) as total_paid,
           COALESCE(SUM(pending_amount), 0) as pending_rent
    FROM rent_charges WHERE student_id = ?
  `).get(studentId) as any;

  const depositSummary = db.prepare(`
    SELECT COALESCE(SUM(deposit_amount), 0) as total_deposit,
           COALESCE(SUM(paid_amount), 0) as paid_deposit,
           COALESCE(SUM(pending_amount), 0) as pending_deposit
    FROM security_deposits WHERE student_id = ?
  `).get(studentId) as any;

  const fineSummary = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_fines,
           COALESCE(SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END), 0) as paid_fines,
           COALESCE(SUM(CASE WHEN status = 'UNPAID' THEN amount ELSE 0 END), 0) as pending_fines
    FROM fines WHERE student_id = ?
  `).get(studentId) as any;

  // Histories
  const roomHistories = db.prepare(`SELECT * FROM room_histories WHERE student_id = ? ORDER BY id DESC`).all(studentId);
  const paymentHistory = db.prepare(`SELECT * FROM payments WHERE student_id = ? ORDER BY id DESC`).all(studentId);
  const rentCharges = db.prepare(`SELECT * FROM rent_charges WHERE student_id = ? ORDER BY id DESC`).all(studentId);
  const fines = db.prepare(`SELECT * FROM fines WHERE student_id = ? ORDER BY id DESC`).all(studentId);
  const receipts = db.prepare(`SELECT * FROM receipts WHERE student_id = ? ORDER BY id DESC`).all(studentId);
  const complaints = db.prepare(`SELECT * FROM complaints WHERE student_id = ? ORDER BY id DESC`).all(studentId);

  res.json({
    student,
    financialSummary: {
      totalRentCharged: rentSummary.total_charged,
      totalRentPaid: rentSummary.total_paid,
      pendingRent: rentSummary.pending_rent,
      securityDepositTotal: depositSummary.total_deposit,
      securityDepositPaid: depositSummary.paid_deposit,
      securityDepositPending: depositSummary.pending_deposit,
      totalFines: fineSummary.total_fines,
      paidFines: fineSummary.paid_fines,
      pendingFines: fineSummary.pending_fines,
      totalOutstanding: rentSummary.pending_rent + fineSummary.pending_fines
    },
    roomHistories,
    paymentHistory,
    rentCharges,
    fines,
    receipts,
    complaints
  });
});

// 4. Update Student Details (Admin Only)
router.put('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);
  const { name, fatherName, studentMobile, fatherMobile, dob, email, aadhaar, monthlyRent, notes, status } = req.body;

  const existing = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId);
  if (!existing) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  db.prepare(`
    UPDATE students
    SET name = ?, father_name = ?, student_mobile = ?, father_mobile = ?, dob = ?,
        email = ?, aadhaar = ?, monthly_rent = ?, notes = ?, status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(name, fatherName, studentMobile, fatherMobile, dob, email || null, aadhaar || null, monthlyRent, notes || null, status || 'ACTIVE', studentId);

  res.json({ message: 'Student information updated successfully.' });
});

// 5. Change Student Room (Admin Only)
router.post('/:id/change-room', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);
  const { newCampusId, newFloorId, newRoomId, newBedId, reason } = req.body;

  if (!newRoomId || !newBedId) {
    return res.status(400).json({ error: 'New room and bed selection are required.' });
  }

  const targetBed = db.prepare(`SELECT * FROM beds WHERE id = ?`).get(newBedId) as any;
  if (!targetBed) {
    return res.status(404).json({ error: 'Target bed not found.' });
  }
  if (targetBed.is_occupied === 1) {
    return res.status(400).json({ error: 'Target bed is already occupied.' });
  }

  const newRoom = db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(newRoomId) as any;
  const newFloor = db.prepare(`SELECT * FROM floors WHERE id = ?`).get(newFloorId || newRoom.floor_id) as any;
  const newCampus = db.prepare(`SELECT * FROM campuses WHERE id = ?`).get(newCampusId || newRoom.campus_id) as any;

  // Get current active allocation
  const currentAlloc = db.prepare(`
    SELECT * FROM room_allocations WHERE student_id = ? AND is_current = 1
  `).get(studentId) as any;

  const today = new Date().toISOString().split('T')[0];

  if (currentAlloc) {
    // Mark old allocation as finished
    db.prepare(`UPDATE room_allocations SET is_current = 0, end_date = ? WHERE id = ?`).run(today, currentAlloc.id);

    // Free old bed
    db.prepare(`UPDATE beds SET is_occupied = 0, occupied_by_student_id = NULL WHERE id = ?`).run(currentAlloc.bed_id);

    // Update old room status
    const oldOccupiedCount = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE room_id = ? AND is_occupied = 1`).get(currentAlloc.room_id) as any).cnt;
    const oldRoom = db.prepare(`SELECT capacity FROM rooms WHERE id = ?`).get(currentAlloc.room_id) as any;
    let oldStatus = 'EMPTY';
    if (oldOccupiedCount >= oldRoom.capacity) oldStatus = 'FULL';
    else if (oldOccupiedCount > 0) oldStatus = 'PARTIALLY OCCUPIED';
    db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(oldStatus, currentAlloc.room_id);

    // Update end date in old room history
    db.prepare(`
      UPDATE room_histories SET end_date = ? WHERE student_id = ? AND end_date IS NULL
    `).run(today, studentId);
  }

  // Occupy new bed
  db.prepare(`UPDATE beds SET is_occupied = 1, occupied_by_student_id = ? WHERE id = ?`).run(studentId, newBedId);

  // Update new room status
  const newOccupiedCount = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE room_id = ? AND is_occupied = 1`).get(newRoomId) as any).cnt;
  let newStatus = 'EMPTY';
  if (newOccupiedCount >= newRoom.capacity) newStatus = 'FULL';
  else if (newOccupiedCount > 0) newStatus = 'PARTIALLY OCCUPIED';
  db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(newStatus, newRoomId);

  // Add new allocation
  db.prepare(`
    INSERT INTO room_allocations (student_id, campus_id, floor_id, room_id, bed_id, start_date, is_current, reason)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `).run(studentId, newCampus.id, newFloor.id, newRoom.id, newBedId, today, reason || 'Room Change Request');

  // Add new room history record
  db.prepare(`
    INSERT INTO room_histories (student_id, campus_name, floor_name, room_number, bed_number, start_date, reason)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(studentId, newCampus.name, newFloor.name, newRoom.room_number, targetBed.bed_number, today, reason || 'Room Change Request');

  // Send Notification to Student
  db.prepare(`
    INSERT INTO notifications (student_id, title, message, type)
    VALUES (?, 'Room Reallocated', ?, 'ROOM_CHANGE')
  `).run(studentId, `Your room has been changed to ${newCampus.name}, Floor: ${newFloor.name}, Room: ${newRoom.room_number}, Bed: ${targetBed.bed_number}.`);

  res.json({ message: 'Student room changed successfully.' });
});

// 6. Checkout Student (Admin Only)
router.post('/:id/checkout', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);
  const today = new Date().toISOString().split('T')[0];

  const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId) as any;
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  // Find active allocation
  const alloc = db.prepare(`SELECT * FROM room_allocations WHERE student_id = ? AND is_current = 1`).get(studentId) as any;

  if (alloc) {
    // End allocation
    db.prepare(`UPDATE room_allocations SET is_current = 0, end_date = ? WHERE id = ?`).run(today, alloc.id);

    // Free bed
    db.prepare(`UPDATE beds SET is_occupied = 0, occupied_by_student_id = NULL WHERE id = ?`).run(alloc.bed_id);

    // Update room status
    const occupiedCount = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE room_id = ? AND is_occupied = 1`).get(alloc.room_id) as any).cnt;
    const rm = db.prepare(`SELECT capacity FROM rooms WHERE id = ?`).get(alloc.room_id) as any;
    let roomStatus = 'EMPTY';
    if (occupiedCount >= rm.capacity) roomStatus = 'FULL';
    else if (occupiedCount > 0) roomStatus = 'PARTIALLY OCCUPIED';
    db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(roomStatus, alloc.room_id);

    // Update room history end date
    db.prepare(`UPDATE room_histories SET end_date = ? WHERE student_id = ? AND end_date IS NULL`).run(today, studentId);
  }

  // Deactivate Student
  db.prepare(`UPDATE students SET status = 'INACTIVE', updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(studentId);

  res.json({ message: 'Student checked out successfully. Bed released and historical records preserved.' });
});

// 7. Reset Personal Login Code (Admin Only)
router.post('/:id/reset-code', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);
  const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(studentId) as any;
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const newCode = generatePersonalCode(student.name, student.dob);

  db.prepare(`UPDATE students SET personal_code = ? WHERE id = ?`).run(newCode, studentId);

  // Update associated user account username
  const passHash = bcrypt.hashSync(newCode, 10);
  db.prepare(`UPDATE users SET username = ?, password_hash = ? WHERE student_id = ?`).run(newCode, passHash, studentId);

  res.json({ message: 'Personal code reset successfully.', personalCode: newCode });
});

// 8. Get Roommates (Protected Privacy - NO Financial/Father Mobile/Aadhaar exposed)
router.get('/:id/roommates', authenticate, requireStudentOrAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);

  const alloc = db.prepare(`SELECT room_id FROM room_allocations WHERE student_id = ? AND is_current = 1`).get(studentId) as any;

  if (!alloc) {
    return res.json({ roommates: [] });
  }

  const roommates = db.prepare(`
    SELECT s.id, s.name, s.photo_url, s.student_mobile, b.bed_number
    FROM room_allocations ra
    JOIN students s ON ra.student_id = s.id
    JOIN beds b ON ra.bed_id = b.id
    WHERE ra.room_id = ? AND ra.is_current = 1 AND s.id != ? AND s.status = 'ACTIVE'
  `).all(alloc.room_id, studentId);

  res.json({ roommates });
});

// 9. Permanently Delete Student Record (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const studentId = parseInt(req.params.id as string);

  // Free allocated bed if any
  const alloc = db.prepare(`SELECT * FROM room_allocations WHERE student_id = ? AND is_current = 1`).get(studentId) as any;
  if (alloc) {
    db.prepare(`UPDATE beds SET is_occupied = 0, occupied_by_student_id = NULL WHERE id = ?`).run(alloc.bed_id);
    const occupiedCount = (db.prepare(`SELECT count(*) as cnt FROM beds WHERE room_id = ? AND is_occupied = 1`).get(alloc.room_id) as any).cnt;
    const rm = db.prepare(`SELECT capacity FROM rooms WHERE id = ?`).get(alloc.room_id) as any;
    let roomStatus = 'EMPTY';
    if (occupiedCount >= rm.capacity) roomStatus = 'FULL';
    else if (occupiedCount > 0) roomStatus = 'PARTIALLY OCCUPIED';
    db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(roomStatus, alloc.room_id);
  }

  db.prepare(`DELETE FROM users WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM room_allocations WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM room_histories WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM rent_charges WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM payments WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM receipts WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM security_deposits WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM fines WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM notifications WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM complaints WHERE student_id = ?`).run(studentId);
  db.prepare(`DELETE FROM students WHERE id = ?`).run(studentId);

  res.json({ message: 'Student and associated records deleted permanently.' });
});

export default router;
