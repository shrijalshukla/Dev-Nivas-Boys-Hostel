/**
 * maps.routes.ts
 * Secure backend proxy for Google Maps Platform APIs.
 * API key is NEVER sent to the frontend — all requests are server-side.
 *
 * Routes:
 *   GET  /api/maps/geocode?address=...             → Geocoding API
 *   GET  /api/maps/reverse-geocode?lat=...&lng=... → Reverse Geocoding API
 *   POST /api/maps/route                           → Routes API (distance/directions)
 *   GET  /api/maps/config                          → Returns browser API key (safe, Maps JS only)
 */

import { Router, Response } from 'express';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';
import db from '../db.js';

const router = Router();
router.use(authenticate, requireAdmin);

const mapsKey = () => (process.env.GOOGLE_MAPS_API_KEY || '').trim();
const isConfigured = () => Boolean(mapsKey() && mapsKey() !== 'your_backend_google_maps_api_key_here');

/** Returns the browser-safe Maps JavaScript API key so the frontend never reads .env directly */
router.get('/config', (_req: AuthRequest, res: Response) => {
  const browserKey = (process.env.GOOGLE_MAPS_BROWSER_API_KEY || '').trim();
  res.json({
    browserApiKey: browserKey && browserKey !== 'your_frontend_google_maps_api_key_here' ? browserKey : null,
    backendConfigured: isConfigured(),
    hostelLocation: getHostelLocation(),
  });
});

function getHostelLocation(): { lat: number; lng: number } {
  const s = db.prepare(`SELECT hostel_latitude, hostel_longitude FROM attendance_settings WHERE id = 1`).get() as any;
  return {
    lat: s ? Number(s.hostel_latitude) : 22.6915,
    lng: s ? Number(s.hostel_longitude) : 75.8676,
  };
}

/** Geocoding: address → coordinates */
router.get('/geocode', async (req: AuthRequest, res: Response) => {
  const address = String(req.query.address || '').trim();
  if (!address) return res.status(400).json({ error: 'address query parameter is required.' });

  if (!isConfigured()) {
    return res.status(503).json({ error: 'GOOGLE_MAPS_API_KEY is not configured on the server.' });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${encodeURIComponent(mapsKey())}`;
    const resp = await fetch(url);
    const data = (await resp.json()) as any;

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return res.status(502).json({ error: `Geocoding API error (${data.status}): ${data.error_message || ''}` });
    }

    const results = (data.results || []).map((r: any) => ({
      formattedAddress: r.formatted_address,
      location: r.geometry?.location,
      placeId: r.place_id,
      types: r.types,
    }));

    res.json({ status: data.status, results, attribution: 'Powered by Google Maps Platform' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Geocoding request failed.' });
  }
});

/** Reverse Geocoding: coordinates → address */
router.get('/reverse-geocode', async (req: AuthRequest, res: Response) => {
  const lat = parseFloat(String(req.query.lat || ''));
  const lng = parseFloat(String(req.query.lng || ''));

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng query parameters are required.' });
  }
  if (!isConfigured()) {
    return res.status(503).json({ error: 'GOOGLE_MAPS_API_KEY is not configured on the server.' });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(mapsKey())}`;
    const resp = await fetch(url);
    const data = (await resp.json()) as any;

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return res.status(502).json({ error: `Geocoding API error (${data.status}): ${data.error_message || ''}` });
    }

    const results = (data.results || []).slice(0, 3).map((r: any) => ({
      formattedAddress: r.formatted_address,
      location: r.geometry?.location,
      placeId: r.place_id,
      types: r.types,
    }));

    res.json({ status: data.status, results, attribution: 'Powered by Google Maps Platform' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Reverse geocoding request failed.' });
  }
});

/**
 * Routes API: distance + directions between hostel and a destination.
 * Uses the Routes API (computeRoutes) for accurate travel information.
 */
router.post('/route', async (req: AuthRequest, res: Response) => {
  const { destinationLat, destinationLng, destinationPlaceId, travelMode = 'DRIVE' } = req.body || {};

  if (!destinationLat && !destinationPlaceId) {
    return res.status(400).json({ error: 'destinationLat/destinationLng or destinationPlaceId is required.' });
  }
  if (!isConfigured()) {
    return res.status(503).json({ error: 'GOOGLE_MAPS_API_KEY is not configured on the server.' });
  }

  const hostel = getHostelLocation();

  const origin = { location: { latLng: { latitude: hostel.lat, longitude: hostel.lng } } };
  const destination = destinationPlaceId
    ? { placeId: destinationPlaceId }
    : { location: { latLng: { latitude: Number(destinationLat), longitude: Number(destinationLng) } } };

  try {
    const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey(),
        'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.legs,routes.description',
      },
      body: JSON.stringify({
        origin,
        destination,
        travelMode,
        computeAlternativeRoutes: false,
        routeModifiers: { avoidTolls: false, avoidHighways: false },
        languageCode: 'en-IN',
        units: 'METRIC',
      }),
    });

    const data = (await resp.json()) as any;

    if (!data.routes || data.routes.length === 0) {
      return res.status(502).json({ error: data.error?.message || 'Routes API returned no results.' });
    }

    const route = data.routes[0];
    const durationSeconds = parseInt(route.duration?.replace('s', '') || '0', 10);

    res.json({
      distanceMeters: route.distanceMeters,
      distanceKm: Math.round((route.distanceMeters / 1000) * 100) / 100,
      durationSeconds,
      durationText: `${Math.round(durationSeconds / 60)} min`,
      description: route.description || '',
      attribution: 'Powered by Google Maps Platform',
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Routes API request failed.' });
  }
});

export default router;
