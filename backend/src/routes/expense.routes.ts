import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';
import { analyzeExpenseMarketPrice } from '../services/aiMarketService.js';

const router = Router();

// Get Expenses List (Admin Only)
router.get('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { month, category, campusId } = req.query;

  let query = `
    SELECT e.*, c.name as campus_name
    FROM expenses e
    LEFT JOIN campuses c ON e.campus_id = c.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (month) {
    query += ` AND e.date LIKE ?`;
    params.push(`${month}%`);
  }
  if (category) {
    query += ` AND e.category = ?`;
    params.push(category);
  }
  if (campusId && campusId !== 'all') {
    query += ` AND e.campus_id = ?`;
    params.push(parseInt(campusId as string));
  }

  query += ` ORDER BY e.date DESC, e.id DESC`;

  const expenses = db.prepare(query).all(...params);

  const totalExpense = (db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total FROM expenses
  `).get() as any).total;

  res.json({ expenses, totalExpense });
});

// Add Expense (Admin Only)
router.post('/', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const {
    date,
    category,
    description,
    amount,
    paymentMode,
    vendor,
    notes,
    campusId,
    expenseType,
    itemName,
    quantity,
    unit,
    analyzePrice
  } = req.body;

  if (!date || !category || !description || !amount || !paymentMode) {
    return res.status(400).json({ error: 'Date, category, description, amount, and payment mode are required.' });
  }

  const parsedCampusId = campusId ? parseInt(campusId) : null;
  const parsedType = ['RECURRING', 'ONE_TIME', 'OPERATING'].includes(expenseType) ? expenseType : 'OPERATING';
  const parsedAmount = parseFloat(amount);
  const parsedQty = quantity && parseFloat(quantity) > 0 ? parseFloat(quantity) : null;
  const parsedUnit = unit || null;
  const parsedItem = itemName ? String(itemName).trim() : null;
  const unitPrice = parsedQty ? Math.round((parsedAmount / parsedQty) * 100) / 100 : null;

  const expRes = db.prepare(`
    INSERT INTO expenses (date, category, description, amount, payment_mode, vendor, notes, campus_id, expense_type, item_name, quantity, unit, unit_price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    date,
    category,
    description,
    parsedAmount,
    paymentMode,
    vendor || null,
    notes || null,
    parsedCampusId,
    parsedType,
    parsedItem,
    parsedQty,
    parsedUnit,
    unitPrice
  );

  let marketAnalysis = null;
  if (analyzePrice && (parsedItem || description)) {
    try {
      marketAnalysis = await analyzeExpenseMarketPrice({
        expenseId: Number(expRes.lastInsertRowid),
        itemName: parsedItem || description,
        category,
        quantity: parsedQty || 1,
        unit: parsedUnit || 'unit',
        totalAmount: parsedAmount
      });
    } catch {
      // non-fatal
    }
  }

  res.status(201).json({
    message: 'Expense added successfully.',
    expenseId: expRes.lastInsertRowid,
    marketAnalysis
  });
});

// Edit Expense (Admin Only)
router.put('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { date, category, description, amount, paymentMode, vendor, notes, campusId, expenseType, itemName, quantity, unit } = req.body;

  const parsedCampusId = campusId ? parseInt(campusId) : null;
  const parsedType = ['RECURRING', 'ONE_TIME', 'OPERATING'].includes(expenseType) ? expenseType : 'OPERATING';
  const parsedAmount = parseFloat(amount);
  const parsedQty = quantity && parseFloat(quantity) > 0 ? parseFloat(quantity) : null;
  const unitPrice = parsedQty ? Math.round((parsedAmount / parsedQty) * 100) / 100 : null;

  db.prepare(`
    UPDATE expenses
    SET date = ?, category = ?, description = ?, amount = ?, payment_mode = ?, vendor = ?, notes = ?, campus_id = ?, expense_type = ?, item_name = ?, quantity = ?, unit = ?, unit_price = ?
    WHERE id = ?
  `).run(
    date,
    category,
    description,
    parsedAmount,
    paymentMode,
    vendor || null,
    notes || null,
    parsedCampusId,
    parsedType,
    itemName ? String(itemName).trim() : null,
    parsedQty,
    unit || null,
    unitPrice,
    id
  );

  res.json({ message: 'Expense updated successfully.' });
});

// Delete Expense (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`DELETE FROM expenses WHERE id = ?`).run(id);
  res.json({ message: 'Expense deleted successfully.' });
});

export default router;
