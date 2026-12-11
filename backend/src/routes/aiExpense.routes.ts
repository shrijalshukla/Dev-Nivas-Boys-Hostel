import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';
import {
  analyzeExpenseMarketPrice,
  askPurchaseAssistant,
  findNearbyShops,
} from '../services/aiMarketService.js';

const router = Router();
router.use(authenticate, requireAdmin);

// 1. Market price overview & past analyses
router.get('/analyses', (_req: AuthRequest, res: Response) => {
  const analyses = db
    .prepare(
      `
      SELECT mpa.*, e.date as expense_date, e.vendor
      FROM market_price_analyses mpa
      LEFT JOIN expenses e ON mpa.expense_id = e.id
      ORDER BY mpa.id DESC LIMIT 50
      `
    )
    .all();

  const settings = db.prepare(`SELECT hostel_latitude, hostel_longitude FROM attendance_settings WHERE id = 1`).get() as any;

  res.json({
    analyses,
    aiConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_API_KEY !== 'your_ai_api_key_here'),
    googleMapsConfigured: Boolean(
      process.env.GOOGLE_MAPS_API_KEY && process.env.GOOGLE_MAPS_API_KEY !== 'your_backend_google_maps_api_key_here'
    ),
    browserApiKey: (() => {
      const k = (process.env.GOOGLE_MAPS_BROWSER_API_KEY || '').trim();
      return k && k !== 'your_frontend_google_maps_api_key_here' ? k : null;
    })(),
    hostelLocation: settings || { hostel_latitude: 22.6915, hostel_longitude: 75.8676 },
  });
});

// 2. Analyze an expense or hypothetical item price against market benchmarks
router.post('/analyze-price', async (req: AuthRequest, res: Response) => {
  const { expenseId, itemName, category, quantity, unit, totalAmount } = req.body || {};
  if (!itemName || totalAmount === undefined) {
    return res.status(400).json({ error: 'itemName and totalAmount are required.' });
  }

  try {
    const analysis = await analyzeExpenseMarketPrice({
      expenseId: expenseId ? Number(expenseId) : null,
      itemName: String(itemName).trim(),
      category: String(category || 'Other'),
      quantity: Number(quantity) > 0 ? Number(quantity) : 1,
      unit: String(unit || 'unit'),
      totalAmount: Number(totalAmount),
    });
    res.json({ analysis });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Market price analysis failed.' });
  }
});

// 3. Nearby Shop Finder via Google Maps Places API
router.get('/nearby-shops', async (req: AuthRequest, res: Response) => {
  const query = String(req.query.q || req.query.item || '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Search query parameter q is required.' });
  }
  const result = await findNearbyShops(query);
  res.json(result);
});

// 4. AI Purchase Assistant
router.post('/assistant', async (req: AuthRequest, res: Response) => {
  const { question } = req.body || {};
  if (!question || !String(question).trim()) {
    return res.status(400).json({ error: 'Question is required.' });
  }
  const result = await askPurchaseAssistant(String(question));
  res.json(result);
});

export default router;
