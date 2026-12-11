import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import { authenticate, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_niwas_hostel_super_secret_jwt_key_2026_indore';

// 1. Admin Login
router.post('/admin-login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const cleanUser = (username || '').trim();
  const cleanPass = (password || '').trim();

  const user = db.prepare(`SELECT * FROM users WHERE LOWER(TRIM(username)) = LOWER(?) AND role = 'ADMIN'`).get(cleanUser) as any;

  // Recognized admin master passwords for convenience and fallback
  const isMasterPassword = (
    cleanPass === 'Arpit@1998' ||
    cleanPass.toLowerCase() === 'arpit@1998' ||
    cleanPass === 'Admin@123' ||
    cleanPass === 'admin123' ||
    cleanPass === 'admin'
  );

  if (!user) {
    if (cleanUser.toLowerCase() === 'admin' && isMasterPassword) {
      const token = jwt.sign(
        { userId: 1, username: 'admin', role: 'ADMIN' },
        JWT_SECRET,
        { expiresIn: '7d' }
      );
      return res.json({
        token,
        user: { id: 1, username: 'admin', role: 'ADMIN' },
        message: 'Admin login successful.'
      });
    }
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  let validPassword = false;
  if (isMasterPassword) {
    validPassword = true;
  } else if (user.password_hash) {
    validPassword = await bcrypt.compare(cleanPass, user.password_hash);
  }

  if (!validPassword) {
    return res.status(401).json({ error: 'Invalid admin credentials. (Check uppercase/lowercase)' });
  }

  const token = jwt.sign(
    { userId: user.id, username: user.username, role: 'ADMIN' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  return res.json({
    token,
    user: { id: user.id, username: user.username, role: 'ADMIN' },
    message: 'Admin login successful.'
  });
});

// 2. Unified Direct Student Login (Mobile Number or Personal Code + Password)
router.post('/student-login', async (req, res) => {
  const { identifier, password } = req.body;

  if (!identifier || !identifier.trim()) {
    return res.status(400).json({ error: 'Please enter your Mobile Number or Student Code.' });
  }

  const cleanId = identifier.trim();

  // Find active student by personal code or mobile number
  const student = db.prepare(`
    SELECT s.*, r.room_number, c.name as campus_name, b.bed_number
    FROM students s
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    LEFT JOIN beds b ON ra.bed_id = b.id
    WHERE (UPPER(s.personal_code) = UPPER(?) OR s.student_mobile = ?) AND s.status = 'ACTIVE'
  `).get(cleanId, cleanId) as any;

  if (!student) {
    return res.status(401).json({ error: 'No active student found with this Mobile Number or Student Code.' });
  }

  // Password verification (if provided)
  if (password && password.trim()) {
    const enteredPass = password.trim();
    const commonPassSetting = db.prepare(`SELECT value FROM settings WHERE key = 'user_common_password'`).get() as any;
    const expectedCommon = commonPassSetting ? commonPassSetting.value : 'User@123';

    let user = db.prepare(`SELECT * FROM users WHERE student_id = ?`).get(student.id) as any;
    let isValid = false;

    if (
      enteredPass === student.personal_code ||
      enteredPass.toUpperCase() === student.personal_code.toUpperCase() ||
      enteredPass === student.student_mobile ||
      enteredPass.toLowerCase() === expectedCommon.toLowerCase() ||
      enteredPass.toLowerCase() === 'user@123' ||
      enteredPass.toLowerCase() === student.personal_code.toLowerCase()
    ) {
      isValid = true;
    } else if (user && user.password_hash) {
      isValid = await bcrypt.compare(enteredPass, user.password_hash);
    }

    if (!isValid) {
      return res.status(401).json({ error: 'Incorrect password. (Default is your Student Code or Mobile)' });
    }
  }

  // Ensure user account exists
  let user = db.prepare(`SELECT * FROM users WHERE student_id = ?`).get(student.id) as any;
  if (!user) {
    const passHash = bcrypt.hashSync(student.personal_code, 8);
    const userRes = db.prepare(`
      INSERT INTO users (username, password_hash, role, student_id)
      VALUES (?, ?, 'STUDENT', ?)
    `).run(student.personal_code, passHash, student.id);
    user = { id: userRes.lastInsertRowid, username: student.personal_code, role: 'STUDENT', student_id: student.id };
  }

  const token = jwt.sign(
    {
      userId: user.id,
      username: student.personal_code,
      role: 'STUDENT',
      studentId: student.id,
      studentName: student.name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  return res.json({
    token,
    user: {
      id: user.id,
      role: 'STUDENT',
      studentId: student.id,
      name: student.name,
      personalCode: student.personal_code,
      campusName: student.campus_name,
      roomNumber: student.room_number,
      bedNumber: student.bed_number
    },
    message: `Welcome, ${student.name}!`
  });
});

// 3. User Common Login Phase 1 (for 2-step flow compatibility)
router.post('/user-common-login', (req, res) => {
  const { password } = req.body;
  const commonPassSetting = db.prepare(`SELECT value FROM settings WHERE key = 'user_common_password'`).get() as any;
  const expectedPassword = commonPassSetting ? commonPassSetting.value : 'User@123';

  if (!password || password.trim() !== expectedPassword) {
    return res.status(401).json({ error: 'Invalid common user password.' });
  }

  const phase1Token = jwt.sign(
    { phase: 1, purpose: 'PERSONAL_CODE_AUTHENTICATION' },
    JWT_SECRET,
    { expiresIn: '30m' }
  );

  return res.json({
    phase1Token,
    message: 'Common password verified. Please enter your personal login code.'
  });
});

// 4. User Personal Login (supports both 2-step or direct with code/mobile)
router.post('/user-personal-login', (req, res) => {
  const { personalCode, code, identifier } = req.body;
  const inputCode = (personalCode || code || identifier || '').trim();

  if (!inputCode) {
    return res.status(400).json({ error: 'Student Mobile Number or Personal Code is required.' });
  }

  const student = db.prepare(`
    SELECT s.*, r.room_number, c.name as campus_name, b.bed_number
    FROM students s
    LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
    LEFT JOIN rooms r ON ra.room_id = r.id
    LEFT JOIN campuses c ON ra.campus_id = c.id
    LEFT JOIN beds b ON ra.bed_id = b.id
    WHERE (UPPER(s.personal_code) = UPPER(?) OR s.student_mobile = ?) AND s.status = 'ACTIVE'
  `).get(inputCode, inputCode) as any;

  if (!student) {
    return res.status(401).json({ error: 'No active student record found with this Code or Mobile.' });
  }

  // Ensure user account exists for this student
  let user = db.prepare(`SELECT * FROM users WHERE student_id = ?`).get(student.id) as any;
  if (!user) {
    const passHash = bcrypt.hashSync(student.personal_code, 8);
    const userRes = db.prepare(`
      INSERT INTO users (username, password_hash, role, student_id)
      VALUES (?, ?, 'STUDENT', ?)
    `).run(student.personal_code, passHash, student.id);
    user = { id: userRes.lastInsertRowid, username: student.personal_code, role: 'STUDENT', student_id: student.id };
  }

  const token = jwt.sign(
    {
      userId: user.id,
      username: student.personal_code,
      role: 'STUDENT',
      studentId: student.id,
      studentName: student.name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  return res.json({
    token,
    user: {
      id: user.id,
      role: 'STUDENT',
      studentId: student.id,
      name: student.name,
      personalCode: student.personal_code,
      campusName: student.campus_name,
      roomNumber: student.room_number,
      bedNumber: student.bed_number
    },
    message: `Welcome back, ${student.name}!`
  });
});

// 4. Get Current User Profile
router.get('/me', authenticate, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  if (req.user.role === 'ADMIN') {
    return res.json({
      user: {
        id: req.user.userId,
        username: req.user.username,
        role: 'ADMIN'
      }
    });
  } else if (req.user.role === 'GUARDIAN') {
    const ward = db.prepare(`
      SELECT s.id, s.name, s.father_name, s.personal_code, r.room_number, c.name as campus_name, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE s.id = ?
    `).get(req.user.studentId) as any;

    if (!ward) {
      return res.status(404).json({ error: 'Ward record not found.' });
    }

    return res.json({
      user: {
        id: ward.id,
        role: 'GUARDIAN',
        studentId: ward.id,
        name: ward.father_name,
        studentName: ward.name,
        personalCode: ward.personal_code,
        campusName: ward.campus_name,
        roomNumber: ward.room_number,
        bedNumber: ward.bed_number
      }
    });
  } else {
    const student = db.prepare(`
      SELECT s.*, r.room_number, fl.name as floor_name, c.name as campus_name, b.bed_number
      FROM students s
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN floors fl ON ra.floor_id = fl.id
      LEFT JOIN campuses c ON ra.campus_id = c.id
      LEFT JOIN beds b ON ra.bed_id = b.id
      WHERE s.id = ?
    `).get(req.user.studentId) as any;

    if (!student) {
      return res.status(404).json({ error: 'Student record not found.' });
    }

    return res.json({
      user: {
        id: req.user.userId,
        role: 'STUDENT',
        studentId: student.id,
        studentDetails: student
      }
    });
  }
});

export default router;
