import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Expenses List (Admin Only)
router.get('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { month, category } = req.query;

  let query = `SELECT * FROM expenses WHERE 1=1`;
  const params: any[] = [];

  if (month) {
    query += ` AND date LIKE ?`;
    params.push(`${month}%`);
  }
  if (category) {
    query += ` AND category = ?`;
    params.push(category);
  }

  query += ` ORDER BY date DESC, id DESC`;

  const expenses = db.prepare(query).all(...params);

  const totalExpense = (db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total FROM expenses
  `).get() as any).total;

  res.json({ expenses, totalExpense });
});

// Add Expense (Admin Only)
router.post('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { date, category, description, amount, paymentMode, vendor, notes } = req.body;

  if (!date || !category || !description || !amount || !paymentMode) {
    return res.status(400).json({ error: 'Date, category, description, amount, and payment mode are required.' });
  }

  const expRes = db.prepare(`
    INSERT INTO expenses (date, category, description, amount, payment_mode, vendor, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(date, category, description, parseFloat(amount), paymentMode, vendor || null, notes || null);

  res.status(201).json({ message: 'Expense added successfully.', expenseId: expRes.lastInsertRowid });
});

// Edit Expense (Admin Only)
router.put('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { date, category, description, amount, paymentMode, vendor, notes } = req.body;

  db.prepare(`
    UPDATE expenses
    SET date = ?, category = ?, description = ?, amount = ?, payment_mode = ?, vendor = ?, notes = ?
    WHERE id = ?
  `).run(date, category, description, parseFloat(amount), paymentMode, vendor || null, notes || null, id);

  res.json({ message: 'Expense updated successfully.' });
});

// Delete Expense (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`DELETE FROM expenses WHERE id = ?`).run(id);
  res.json({ message: 'Expense deleted successfully.' });
});

export default router;
