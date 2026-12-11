/**
 * NearbyShopsMap.tsx
 * Interactive Google Map showing nearby shops as markers.
 *
 * Security model:
 *   - The browser Maps JS API key is fetched from the backend at /api/maps/config.
 *   - The key is never stored in frontend source files or .env files committed to git.
 *   - The backend issues the key only to authenticated admin sessions.
 *
 * Attribution: "Powered by Google Maps Platform" — required by Google Maps ToS.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapPin, ExternalLink, AlertCircle } from 'lucide-react';
import api from '../services/api';

export interface ShopMarker {
  placeId?: string;
  name: string;
  address: string;
  phoneNumber?: string;
  rating?: number | null;
  totalRatings?: number;
  distanceKm?: number | null;
  openNow?: boolean | null;
  location?: { lat: number; lng: number } | null;
  directionsUrl?: string;
  availabilityStatus?: string;
}

interface Props {
  shops: ShopMarker[];
  hostelLocation?: { lat: number; lng: number };
  fallbackMapsUrl?: string;
}

const HOSTEL_DEFAULT = { lat: 22.6915, lng: 75.8676 };

/** Inject the Maps JS API script tag once; resolve when ready. */
function loadMapsScript(apiKey: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // Already loaded
    if (window.google?.maps?.Map) {
      resolve();
      return;
    }
    // Script already injected but still loading
    const existing = document.getElementById('google-maps-script');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load.')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=marker`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google Maps script failed to load. Check your API key and referrer restrictions.'));
    document.head.appendChild(script);
  });
}

export const NearbyShopsMap: React.FC<Props> = ({
  shops,
  hostelLocation = HOSTEL_DEFAULT,
  fallbackMapsUrl,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [browserKey, setBrowserKey] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [selectedShop, setSelectedShop] = useState<ShopMarker | null>(null);

  // Fetch browser API key from backend (authenticated route — key never in frontend source)
  useEffect(() => {
    api
      .get('/maps/config')
      .then((res) => setBrowserKey(res.data.browserApiKey || null))
      .catch(() => setBrowserKey(null))
      .finally(() => setKeyLoading(false));
  }, []);

  const initMap = useCallback(async () => {
    if (!browserKey || !mapRef.current) return;
    try {
      await loadMapsScript(browserKey);

      const hostel = hostelLocation ?? HOSTEL_DEFAULT;

      // Clear previous map instance
      if (mapInstanceRef.current) {
        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current = [];
      }

      const map = new google.maps.Map(mapRef.current, {
        center: hostel,
        zoom: 14,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
      });
      mapInstanceRef.current = map;

      // Hostel marker (purple circle)
      const hostelMarker = new google.maps.Marker({
        position: hostel,
        map,
        title: 'Dev Niwas Boys Hostel',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: '#4f46e5',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
        zIndex: 10,
      });

      const hostelIW = new google.maps.InfoWindow({
        content: `<div style="font-family:sans-serif;font-size:12px;line-height:1.5">
          <strong style="color:#4f46e5">Dev Niwas Boys Hostel</strong><br/>
          <span style="color:#64748b">Near Bhawarkua, Indore</span>
        </div>`,
      });
      hostelMarker.addListener('click', () => hostelIW.open({ map, anchor: hostelMarker }));

      infoWindowRef.current = new google.maps.InfoWindow();

      // Shop markers
      shops.forEach((shop, idx) => {
        if (!shop.location?.lat || !shop.location?.lng) return;

        const marker = new google.maps.Marker({
          position: { lat: shop.location.lat, lng: shop.location.lng },
          map,
          title: shop.name,
          label: {
            text: String(idx + 1),
            color: '#ffffff',
            fontSize: '11px',
            fontWeight: 'bold',
          },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 14,
            fillColor: shop.openNow === false ? '#ef4444' : '#16a34a',
            fillOpacity: 0.9,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });

        const content = `
          <div style="font-family:sans-serif;font-size:12px;line-height:1.6;max-width:220px">
            <strong style="font-size:13px">${shop.name}</strong><br/>
            <span style="color:#64748b">${shop.address}</span><br/>
            ${
              shop.phoneNumber && shop.phoneNumber !== 'Not publicly listed'
                ? `📞 <a href="tel:${shop.phoneNumber}" style="color:#2563eb">${shop.phoneNumber}</a><br/>`
                : `📞 <span style="color:#94a3b8">Not publicly listed</span><br/>`
            }
            ${
              shop.distanceKm !== null && shop.distanceKm !== undefined
                ? `📍 <strong style="color:#4f46e5">${shop.distanceKm} km from hostel</strong><br/>`
                : ''
            }
            ${shop.rating ? `⭐ ${shop.rating} (${shop.totalRatings} reviews)<br/>` : ''}
            ${
              shop.openNow !== null && shop.openNow !== undefined
                ? `<span style="color:${shop.openNow ? '#16a34a' : '#ef4444'}">${shop.openNow ? '🟢 Open Now' : '🔴 Currently Closed'}</span><br/>`
                : ''
            }
            <div style="margin-top:6px">
              <a href="${shop.directionsUrl}" target="_blank" rel="noreferrer"
                style="display:inline-block;padding:3px 8px;background:#2563eb;color:#fff;border-radius:4px;text-decoration:none;font-size:11px;font-weight:bold">
                Get Directions ↗
              </a>
            </div>
            <div style="margin-top:4px;font-size:10px;color:#94a3b8">Availability not confirmed by Dev Niwas</div>
          </div>
        `;

        marker.addListener('click', () => {
          infoWindowRef.current?.setContent(content);
          infoWindowRef.current?.open({ map, anchor: marker });
          setSelectedShop(shop);
        });

        markersRef.current.push(marker);
      });

      // Fit all markers in view
      if (markersRef.current.length > 0) {
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(hostel);
        markersRef.current.forEach((m) => {
          const pos = m.getPosition();
          if (pos) bounds.extend(pos);
        });
        map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 });
      }

      setMapLoaded(true);
    } catch (err: unknown) {
      setMapError(err instanceof Error ? err.message : 'Failed to load Google Maps.');
    }
  }, [browserKey, shops, hostelLocation]);

  useEffect(() => {
    if (!keyLoading && browserKey) {
      initMap();
    }
  }, [keyLoading, browserKey, initMap]);

  if (keyLoading) {
    return (
      <div className="flex items-center justify-center h-56 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
        Loading map configuration...
      </div>
    );
  }

  if (!browserKey) {
    return (
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <AlertCircle className="w-4 h-4 text-amber-600" />
          Interactive map requires GOOGLE_MAPS_BROWSER_API_KEY (Maps JavaScript API)
        </div>
        <p className="text-amber-800">
          Add your browser-restricted Maps JavaScript API key as{' '}
          <code className="bg-amber-100 px-1 rounded">GOOGLE_MAPS_BROWSER_API_KEY</code> in{' '}
          <code className="bg-amber-100 px-1 rounded">backend/.env</code>. Restrict it to Maps JavaScript API
          and your domain in Google Cloud Console.
        </p>
        {fallbackMapsUrl && (
          <a
            href={fallbackMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-blue-700 hover:underline"
          >
            <MapPin className="w-3.5 h-3.5" /> Open search in Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  if (mapError) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 space-y-2">
        <div className="font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> Map failed to load
        </div>
        <p>{mapError}</p>
        {fallbackMapsUrl && (
          <a
            href={fallbackMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-blue-700 hover:underline"
          >
            Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
      {/* Map canvas — rendered by Google Maps JS API */}
      <div ref={mapRef} style={{ height: '400px', width: '100%' }} />

      {/* Attribution — required by Google Maps ToS §10.4 */}
      <div className="px-3 py-1.5 bg-white border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
        <span>Powered by Google Maps Platform</span>
        {selectedShop && (
          <span className="text-slate-600 font-medium">
            Selected: <strong>{selectedShop.name}</strong>
            {selectedShop.distanceKm !== null && selectedShop.distanceKm !== undefined
              ? ` — ${selectedShop.distanceKm} km`
              : ''}
          </span>
        )}
      </div>

      {/* Legend */}
      {mapLoaded && (
        <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-3 text-[10px] text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" /> Dev Niwas Hostel
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-green-600 inline-block" /> Open Now
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Closed / Unknown
          </span>
          <span className="text-slate-400 italic">Click a marker for details · Availability not confirmed</span>
        </div>
      )}
    </div>
  );
};
