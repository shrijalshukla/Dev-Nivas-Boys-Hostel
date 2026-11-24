import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Employee List
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    // Privacy Protected for Students (NO salary, NO address)
    const employees = db.prepare(`
      SELECT id, name, mobile, role, status
      FROM employees
      WHERE status = 'ACTIVE'
      ORDER BY id ASC
    `).all();
    return res.json({ employees });
  } else {
    // Admin Full Access
    const employees = db.prepare(`SELECT * FROM employees ORDER BY id ASC`).all();
    return res.json({ employees });
  }
});

// Add Employee (Admin Only)
router.post('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { name, mobile, role, salary, joiningDate, status, address, notes } = req.body;

  if (!name || !mobile || !role || !salary || !joiningDate) {
    return res.status(400).json({ error: 'Name, mobile, role, salary, and joining date are required.' });
  }

  const empRes = db.prepare(`
    INSERT INTO employees (name, mobile, role, salary, joining_date, status, address, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, mobile, role, parseFloat(salary), joiningDate, status || 'ACTIVE', address || null, notes || null);

  res.status(201).json({ message: 'Employee record created successfully.', employeeId: empRes.lastInsertRowid });
});

// Edit Employee (Admin Only)
router.put('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { name, mobile, role, salary, joiningDate, status, address, notes } = req.body;

  db.prepare(`
    UPDATE employees
    SET name = ?, mobile = ?, role = ?, salary = ?, joining_date = ?, status = ?, address = ?, notes = ?
    WHERE id = ?
  `).run(name, mobile, role, parseFloat(salary), joiningDate, status || 'ACTIVE', address || null, notes || null, id);

  res.json({ message: 'Employee details updated successfully.' });
});

// Delete Employee (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`DELETE FROM employees WHERE id = ?`).run(id);
  res.json({ message: 'Employee deleted successfully.' });
});

export default router;
