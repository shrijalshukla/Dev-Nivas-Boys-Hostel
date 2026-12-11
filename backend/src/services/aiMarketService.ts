import db from '../db.js';
import { haversineDistanceMeters } from '../utils/istTime.js';

export interface MarketPriceInput {
  expenseId?: number | null;
  itemName: string;
  category: string;
  quantity: number;
  unit: string;
  totalAmount: number;
}

export interface MarketPriceResult {
  itemName: string;
  category: string;
  quantity: number;
  unit: string;
  purchaseUnitPrice: number;
  totalAmount: number;
  estimatedMarketUnitPrice: number | null;
  estimatedMarketTotal: number | null;
  priceDifference: number | null;
  status: 'REASONABLE' | 'EXPENSIVE' | 'CHEAPER' | 'ESTIMATE_UNAVAILABLE';
  suggestedBuyingPrice: number | null;
  sourceName: string;
  isEstimate: boolean;
  lastCheckedAt: string;
  analysisNotes: string;
  requiresApiKey?: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

async function callConfiguredAI(prompt: string): Promise<{ text: string; provider: string } | null> {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_ai_api_key_here') return null;

  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();

  try {
    if (provider === 'openai') {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'You are a procurement and market-price assistant for Dev Niwas Boys Hostel in Bhawarkua, Indore, India. Never fabricate exact shop phone numbers or claim confirmed stock. Always distinguish estimates from verified facts.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as any;
      const text = data?.choices?.[0]?.message?.content;
      return text ? { text, provider: 'OpenAI' } : null;
    }

    // Default: Gemini REST API
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as any;
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? { text, provider: 'Google Gemini' } : null;
  } catch {
    return null;
  }
}

export async function analyzeExpenseMarketPrice(
  input: MarketPriceInput
): Promise<MarketPriceResult> {
  const qty = input.quantity > 0 ? input.quantity : 1;
  const totalAmount = Math.max(0, input.totalAmount);
  const purchaseUnitPrice = round2(totalAmount / qty);
  const nowIso = new Date().toISOString();

  let estimatedMarketUnitPrice: number | null = null;
  let sourceName = 'Unavailable (Live AI_API_KEY not configured)';
  let isEstimate = true;
  let analysisNotes = '';
  let requiresApiKey: string | undefined;

  // 1. Try configured AI tool (AI_API_KEY) for Indore/India market estimate
  const aiPrompt = `Estimate the current wholesale/bulk retail market price in Indore, Madhya Pradesh, India for:
Item: "${input.itemName}" (Category: ${input.category})
Quantity purchased: ${qty} ${input.unit}
Hostel paid: ₹${totalAmount} total (₹${purchaseUnitPrice} per ${input.unit}).
Respond ONLY as strict JSON with keys:
{
  "estimatedMarketUnitPrice": number,
  "suggestedBuyingPriceTotal": number,
  "sourceName": string,
  "notes": string
}`;

  const aiResp = await callConfiguredAI(aiPrompt);
  if (aiResp) {
    try {
      const jsonMatch = aiResp.text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.estimatedMarketUnitPrice === 'number' && parsed.estimatedMarketUnitPrice > 0) {
          estimatedMarketUnitPrice = round2(parsed.estimatedMarketUnitPrice);
          sourceName = `${aiResp.provider} Market Estimate (Indore)`;
          isEstimate = true;
          analysisNotes = String(parsed.notes || 'AI-estimated market benchmark for Indore.');
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Fallback to historical Dev Niwas purchase records for the same item/unit (real internal DB data, never invented!)
  if (estimatedMarketUnitPrice === null) {
    const cleanItem = input.itemName.trim().toLowerCase();
    const pastPurchases = db
      .prepare(
        `
        SELECT id, item_name, description, quantity, unit, unit_price, amount, date
        FROM expenses
        WHERE (LOWER(COALESCE(item_name, description)) LIKE ? OR LOWER(description) LIKE ?)
          AND amount > 0
          ${input.expenseId ? 'AND id != ?' : ''}
        ORDER BY date DESC LIMIT 10
        `
      )
      .all(
        `%${cleanItem}%`,
        `%${cleanItem}%`,
        ...(input.expenseId ? [input.expenseId] : [])
      ) as any[];

    const unitPrices = pastPurchases
      .map((p) => {
        if (p.unit_price && p.unit_price > 0 && (!p.unit || p.unit.toLowerCase() === input.unit.toLowerCase())) {
          return Number(p.unit_price);
        }
        if (p.quantity && p.quantity > 0 && (!p.unit || p.unit.toLowerCase() === input.unit.toLowerCase())) {
          return Number(p.amount) / Number(p.quantity);
        }
        return null;
      })
      .filter((v): v is number => v !== null && v > 0);

    if (unitPrices.length > 0) {
      estimatedMarketUnitPrice = round2(unitPrices.reduce((a, b) => a + b, 0) / unitPrices.length);
      sourceName = `Dev Niwas Historical Purchase Average (${unitPrices.length} past record${
        unitPrices.length > 1 ? 's' : ''
      })`;
      isEstimate = true;
      analysisNotes = `Estimated using past Dev Niwas purchase records for "${input.itemName}". Configure AI_API_KEY in backend/.env for external market benchmarks.`;
    } else {
      requiresApiKey = 'AI_API_KEY';
      analysisNotes =
        'No live market price source or prior hostel purchase history is available for this item. Configure AI_API_KEY in backend/.env for live market price comparison.';
    }
  }

  let estimatedMarketTotal: number | null = null;
  let priceDifference: number | null = null;
  let suggestedBuyingPrice: number | null = null;
  let status: MarketPriceResult['status'] = 'ESTIMATE_UNAVAILABLE';

  if (estimatedMarketUnitPrice !== null && estimatedMarketUnitPrice > 0) {
    estimatedMarketTotal = round2(estimatedMarketUnitPrice * qty);
    priceDifference = round2(totalAmount - estimatedMarketTotal);
    suggestedBuyingPrice = estimatedMarketTotal;

    const pctDiff = ((totalAmount - estimatedMarketTotal) / estimatedMarketTotal) * 100;
    if (pctDiff > 8) status = 'EXPENSIVE';
    else if (pctDiff < -8) status = 'CHEAPER';
    else status = 'REASONABLE';
  }

  // Persist analysis if linked to an expense or explicit item check
  db.prepare(
    `
    INSERT INTO market_price_analyses (
      expense_id, item_name, category, quantity, unit, purchase_unit_price, total_amount,
      estimated_market_unit_price, estimated_market_total, price_difference, status,
      suggested_buying_price, source_name, is_estimate, last_checked_at, analysis_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
  ).run(
    input.expenseId || null,
    input.itemName,
    input.category,
    qty,
    input.unit || 'unit',
    purchaseUnitPrice,
    totalAmount,
    estimatedMarketUnitPrice,
    estimatedMarketTotal,
    priceDifference,
    status,
    suggestedBuyingPrice,
    sourceName,
    isEstimate ? 1 : 0,
    nowIso,
    analysisNotes
  );

  return {
    itemName: input.itemName,
    category: input.category,
    quantity: qty,
    unit: input.unit || 'unit',
    purchaseUnitPrice,
    totalAmount,
    estimatedMarketUnitPrice,
    estimatedMarketTotal,
    priceDifference,
    status,
    suggestedBuyingPrice,
    sourceName,
    isEstimate,
    lastCheckedAt: nowIso,
    analysisNotes,
    requiresApiKey,
  };
}

export async function findNearbyShops(queryItem: string) {
  const settings = db.prepare(`SELECT * FROM attendance_settings WHERE id = 1`).get() as any;
  const hostelLat = settings ? Number(settings.hostel_latitude) : 22.6915;
  const hostelLng = settings ? Number(settings.hostel_longitude) : 75.8676;

  const mapsKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  const cleanQuery = queryItem.trim();
  const mapsGenericSearchUrl = `https://www.google.com/maps/search/${encodeURIComponent(
    `${cleanQuery} near ${hostelLat},${hostelLng}`
  )}`;

  if (!mapsKey || mapsKey === 'your_backend_google_maps_api_key_here') {
    return {
      configured: false,
      requiredKey: 'GOOGLE_MAPS_API_KEY',
      query: cleanQuery,
      hostelLocation: { latitude: hostelLat, longitude: hostelLng },
      attribution: 'Google Maps Platform (API key required for live shop results)',
      fallbackMapsUrl: mapsGenericSearchUrl,
      shops: [],
      message:
        'GOOGLE_MAPS_API_KEY is not configured in backend/.env. Add a restricted Google Maps Places API key to fetch verified nearby shops, addresses, phone numbers, hours, and ratings.',
    };
  }

  try {
    // Use Google Places Text Search API centered near Dev Niwas Hostel
    const textQuery = `${cleanQuery} shop store wholesale near Bhawarkua Indore`;
    const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
      textQuery
    )}&location=${hostelLat},${hostelLng}&radius=5000&key=${encodeURIComponent(mapsKey)}`;

    const resp = await fetch(searchUrl);
    const data = (await resp.json()) as any;

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return {
        configured: true,
        query: cleanQuery,
        hostelLocation: { latitude: hostelLat, longitude: hostelLng },
        attribution: 'Powered by Google Maps Platform',
        fallbackMapsUrl: mapsGenericSearchUrl,
        shops: [],
        error: `Google Places API error (${data.status}): ${data.error_message || 'Check API restrictions/billing.'}`,
      };
    }

    const rawResults = (data.results || []).slice(0, 8);
    const shops = await Promise.all(
      rawResults.map(async (place: any) => {
        const sLat = place.geometry?.location?.lat;
        const sLng = place.geometry?.location?.lng;
        const distanceMeters =
          typeof sLat === 'number' && typeof sLng === 'number'
            ? haversineDistanceMeters(hostelLat, hostelLng, sLat, sLng)
            : null;

        // Fetch Place Details for phone number and opening hours
        let phoneNumber: string | null = null;
        let openingHours: string[] | null = null;
        let openNow: boolean | null = place.opening_hours?.open_now ?? null;

        if (place.place_id) {
          try {
            const detUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
              place.place_id
            )}&fields=formatted_phone_number,opening_hours,url&key=${encodeURIComponent(mapsKey)}`;
            const detResp = await fetch(detUrl);
            const detData = (await detResp.json()) as any;
            if (detData.status === 'OK' && detData.result) {
              phoneNumber = detData.result.formatted_phone_number || null;
              openingHours = detData.result.opening_hours?.weekday_text || null;
              if (detData.result.opening_hours?.open_now !== undefined) {
                openNow = detData.result.opening_hours.open_now;
              }
            }
          } catch {
            // ignore detail failure
          }
        }

        const directionsUrl =
          typeof sLat === 'number' && typeof sLng === 'number'
            ? `https://www.google.com/maps/dir/?api=1&origin=${hostelLat},${hostelLng}&destination=${sLat},${sLng}${
                place.place_id ? `&destination_place_id=${encodeURIComponent(place.place_id)}` : ''
              }`
            : mapsGenericSearchUrl;

        return {
          placeId: place.place_id,
          name: place.name,
          address: place.formatted_address || 'Address unavailable',
          phoneNumber: phoneNumber || 'Not publicly listed',
          distanceMeters,
          distanceKm: distanceMeters !== null ? round2(distanceMeters / 1000) : null,
          rating: place.rating ?? null,
          totalRatings: place.user_ratings_total ?? 0,
          openNow,
          openingHours,
          location: { lat: sLat, lng: sLng },
          directionsUrl,
          availabilityStatus: 'Availability not confirmed',
        };
      })
    );

    shops.sort((a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999));

    db.prepare(
      `INSERT INTO shop_searches (query_text, item_name, results_json, source) VALUES (?, ?, ?, ?)`
    ).run(textQuery, cleanQuery, JSON.stringify(shops), 'Google Places API');

    return {
      configured: true,
      query: cleanQuery,
      hostelLocation: { latitude: hostelLat, longitude: hostelLng },
      attribution: 'Powered by Google Maps Platform',
      fallbackMapsUrl: mapsGenericSearchUrl,
      shops,
    };
  } catch (err: any) {
    return {
      configured: true,
      query: cleanQuery,
      hostelLocation: { latitude: hostelLat, longitude: hostelLng },
      attribution: 'Powered by Google Maps Platform',
      fallbackMapsUrl: mapsGenericSearchUrl,
      shops: [],
      error: err.message || 'Failed to query Google Places API.',
    };
  }
}

export async function askPurchaseAssistant(question: string) {
  const q = question.trim();
  const activeStudents = (
    db.prepare(`SELECT COUNT(*) as cnt FROM students WHERE status = 'ACTIVE'`).get() as { cnt: number }
  ).cnt;

  const categoryTotals = db
    .prepare(
      `
      SELECT category, COUNT(*) as count, COALESCE(SUM(amount), 0) as total, COALESCE(AVG(amount), 0) as avg_amount
      FROM expenses
      GROUP BY category
      ORDER BY total DESC
      `
    )
    .all() as any[];

  const foodMonths = db
    .prepare(
      `
      SELECT substr(date, 1, 7) as month, SUM(amount) as total
      FROM expenses
      WHERE LOWER(category) LIKE '%food%' OR LOWER(category) LIKE '%grocer%' OR LOWER(category) LIKE '%mess%'
      GROUP BY substr(date, 1, 7)
      ORDER BY month DESC
      `
    )
    .all() as Array<{ month: string; total: number }>;

  const recentAnalyses = db
    .prepare(`SELECT * FROM market_price_analyses ORDER BY id DESC LIMIT 10`)
    .all() as any[];

  const recentShopSearches = db
    .prepare(`SELECT item_name, results_json, created_at FROM shop_searches ORDER BY id DESC LIMIT 5`)
    .all() as any[];

  const contextSummary = {
    hostelLocation: 'Near Ribosome Institute, Mangal Nagar, Bhawarkua, Indore (M.P.)',
    activeStudents,
    expenseCategoryTotals: categoryTotals,
    monthlyFoodExpenses: foodMonths,
    recentPriceAnalyses: recentAnalyses.map((a) => ({
      item: a.item_name,
      paid: a.total_amount,
      marketEstimate: a.estimated_market_total,
      status: a.status,
      source: a.source_name,
    })),
    recentShopSearches: recentShopSearches.map((s) => ({
      item: s.item_name,
      topShops: JSON.parse(s.results_json || '[]').slice(0, 3),
    })),
  };

  const aiResp = await callConfiguredAI(
    `Answer this hostel admin question accurately using ONLY the verified database context below for facts, and explicitly label any market estimates as estimates. Never invent shop phone numbers or claim confirmed stock.

Question: "${q}"

Verified Hostel Database Context:
${JSON.stringify(contextSummary, null, 2)}`
  );

  if (aiResp) {
    return {
      question: q,
      answer: aiResp.text,
      mode: `AI (${aiResp.provider}) + Verified Hostel DB`,
      verifiedFacts: contextSummary,
      distinctionNote: 'Verified hostel records are separated from AI-generated market estimates.',
    };
  }

  // Deterministic data-grounded assistant when AI_API_KEY is not configured
  const qLower = q.toLowerCase();
  const facts: string[] = [];
  const estimates: string[] = [];

  if (qLower.includes('grocery') || qLower.includes('food') || qLower.includes('mess')) {
    if (foodMonths.length > 0) {
      const avgFood = round2(foodMonths.reduce((a, m) => a + m.total, 0) / foodMonths.length);
      facts.push(
        `Verified DB: Recorded food/mess expenses across ${foodMonths.length} month(s) average ₹${avgFood.toLocaleString()}/month.`
      );
      if (activeStudents > 0) {
        estimates.push(
          `Estimate: Based on ${activeStudents} active student(s), that equals ~₹${round2(
            avgFood / activeStudents
          ).toLocaleString()} per student/month.`
        );
      }
    } else {
      facts.push('Verified DB: No Food/Grocery expenses have been recorded yet in the expenses table.');
    }
  } else if (qLower.includes('shop') || qLower.includes('buy') || qLower.includes('rice') || qLower.includes('where')) {
    if (recentShopSearches.length > 0) {
      const latest = JSON.parse(recentShopSearches[0].results_json || '[]').slice(0, 3);
      facts.push(
        `Verified Google Places cache for "${recentShopSearches[0].item_name}": ${latest
          .map((s: any) => `${s.name} (${s.distanceKm ?? '?'} km, availability not confirmed)`)
          .join('; ')}.`
      );
    } else {
      facts.push(
        'Use the Nearby Shop Finder above (powered by Google Maps Places API) to retrieve real shops near Bhawarkua, Indore.'
      );
    }
  } else if (qLower.includes('overpriced') || qLower.includes('price') || qLower.includes('cleaning')) {
    if (recentAnalyses.length > 0) {
      facts.push(
        `Verified Price Checks: ${recentAnalyses
          .slice(0, 3)
          .map(
            (a) =>
              `${a.item_name}: paid ₹${a.total_amount} vs ${
                a.estimated_market_total ? `₹${a.estimated_market_total}` : 'no benchmark'
              } (${a.status})`
          )
          .join(' | ')}.`
      );
    } else {
      facts.push('No market price checks logged yet. Add or analyze an expense item to compare prices.');
    }
  }

  if (facts.length === 0) {
    const totalExp = categoryTotals.reduce((a, c) => a + Number(c.total), 0);
    facts.push(
      `Verified DB: ${activeStudents} active students; total recorded expenses ₹${totalExp.toLocaleString()} across ${
        categoryTotals.length
      } categories (${categoryTotals.map((c) => `${c.category}: ₹${Number(c.total).toLocaleString()}`).join(', ') || 'none'}).`
    );
  }

  estimates.push(
    'Note: Configure AI_API_KEY in backend/.env to enable conversational AI synthesis alongside your verified hostel database.'
  );

  return {
    question: q,
    answer: [...facts, ...estimates].join('\n\n'),
    mode: 'Verified Hostel Database Synthesis (AI_API_KEY not configured)',
    verifiedFacts: contextSummary,
    requiresApiKey: 'AI_API_KEY',
  };
}
