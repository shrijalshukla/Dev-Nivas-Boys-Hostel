import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { NearbyShopsMap } from '../../components/NearbyShopsMap';
import {
  Sparkles,
  MapPin,
  Search,
  MessageSquare,
  ExternalLink,
  Phone,
  Clock,
  Star,
  AlertCircle,
  Scale,
  Map,
} from 'lucide-react';

export const AIExpenseIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'market' | 'shops' | 'assistant'>('market');

  // Market Price State
  const [itemName, setItemName] = useState('Rice');
  const [category, setCategory] = useState('Food');
  const [quantity, setQuantity] = useState<number>(25);
  const [unit, setUnit] = useState('kg');
  const [totalAmount, setTotalAmount] = useState<number>(1500);
  const [analyzing, setAnalyzing] = useState(false);
  const [latestAnalysis, setLatestAnalysis] = useState<any>(null);
  const [analysesHistory, setAnalysesHistory] = useState<any[]>([]);
  const [configStatus, setConfigStatus] = useState<{ aiConfigured: boolean; googleMapsConfigured: boolean; hostelLocation?: { hostel_latitude: number; hostel_longitude: number } }>({
    aiConfigured: false,
    googleMapsConfigured: false,
  });

  // Map view toggle
  const [showMap, setShowMap] = useState(true);

  // Nearby Shop Finder State
  const [shopQuery, setShopQuery] = useState('50 kg rice');
  const [searchingShops, setSearchingShops] = useState(false);
  const [shopResults, setShopResults] = useState<any>(null);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);

  // Assistant State
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [assistantResult, setAssistantResult] = useState<any>(null);

  const loadHistory = async () => {
    try {
      const res = await api.get('/ai-expense/analyses');
      setAnalysesHistory(res.data.analyses || []);
      setConfigStatus({
        aiConfigured: Boolean(res.data.aiConfigured),
        googleMapsConfigured: Boolean(res.data.googleMapsConfigured),
        hostelLocation: res.data.hostelLocation,
      });
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleAnalyzePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    try {
      const res = await api.post('/ai-expense/analyze-price', {
        itemName,
        category,
        quantity,
        unit,
        totalAmount,
      });
      setLatestAnalysis(res.data.analysis);
      loadHistory();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to analyze market price.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSearchShops = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopQuery.trim()) return;
    setSearchingShops(true);
    setSelectedCompareIds([]);
    try {
      const res = await api.get('/ai-expense/nearby-shops', { params: { q: shopQuery } });
      setShopResults(res.data);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to search nearby shops.');
    } finally {
      setSearchingShops(false);
    }
  };

  const handleAskAssistant = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    if (promptText) setQuestion(promptText);
    setAsking(true);
    try {
      const res = await api.post('/ai-expense/assistant', { question: q });
      setAssistantResult(res.data);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Assistant request failed.');
    } finally {
      setAsking(false);
    }
  };

  const toggleCompare = (placeId: string) => {
    setSelectedCompareIds((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [...prev, placeId]
    );
  };

  const comparedShops = (shopResults?.shops || []).filter((s: any) =>
    selectedCompareIds.includes(s.placeId || s.name)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-600" /> AI Expense & Market Intelligence
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Compare hostel purchase prices with market benchmarks, find nearby suppliers via Google Maps, and ask procurement questions
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
          <span
            className={`px-3 py-1 rounded-full border ${
              configStatus.aiConfigured
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            AI Provider: {configStatus.aiConfigured ? 'Connected' : 'AI_API_KEY Not Set'}
          </span>
          <span
            className={`px-3 py-1 rounded-full border ${
              configStatus.googleMapsConfigured
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            Google Maps API: {configStatus.googleMapsConfigured ? 'Connected' : 'GOOGLE_MAPS_API_KEY Not Set'}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'market', label: 'A. Market Price Intelligence', icon: Scale },
          { id: 'shops', label: 'B. Nearby Shop Finder (Google Maps)', icon: MapPin },
          { id: 'assistant', label: 'C. AI Purchase Assistant', icon: MessageSquare },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB A: MARKET PRICE INTELLIGENCE */}
      {activeTab === 'market' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm lg:col-span-5">
              <h2 className="text-sm font-black text-slate-900 mb-4">Check Item Purchase Price vs Market</h2>
              <form onSubmit={handleAnalyzePrice} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Item Name *</label>
                    <input
                      type="text"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. Basmati Rice / Phenyl"
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="Food">Food & Groceries</option>
                      <option value="Cleaning">Cleaning Supplies</option>
                      <option value="Maintenance">Maintenance Materials</option>
                      <option value="Gas">Gas / Fuel</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Quantity *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Unit *</label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="kg">kg</option>
                      <option value="litre">litre</option>
                      <option value="packet">packet</option>
                      <option value="piece">piece</option>
                      <option value="cylinder">cylinder</option>
                      <option value="box">box</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Total Paid (₹) *</label>
                    <input
                      type="number"
                      required
                      value={totalAmount}
                      onChange={(e) => setTotalAmount(Number(e.target.value))}
                      className="w-full p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl font-black text-indigo-950"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={analyzing}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow transition"
                >
                  {analyzing ? 'Checking Market Benchmark...' : 'Compare Against Market Price'}
                </button>
              </form>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm lg:col-span-7">
              <h2 className="text-sm font-black text-slate-900 mb-4">Latest Price Comparison Result</h2>
              {!latestAnalysis ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Enter an item purchase (or add an expense with item details) to inspect market price comparison.
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-base font-black text-slate-900">{latestAnalysis.itemName}</span>
                      <span className="ml-2 text-slate-500">
                        ({latestAnalysis.quantity} {latestAnalysis.unit})
                      </span>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-black text-[11px] ${
                        latestAnalysis.status === 'EXPENSIVE'
                          ? 'bg-rose-100 text-rose-800'
                          : latestAnalysis.status === 'CHEAPER'
                          ? 'bg-emerald-100 text-emerald-800'
                          : latestAnalysis.status === 'REASONABLE'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {latestAnalysis.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl">
                    <div>
                      <div className="text-slate-500">Hostel Paid</div>
                      <div className="font-black text-slate-900 text-sm">
                        ₹{Number(latestAnalysis.totalAmount).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        ₹{latestAnalysis.purchaseUnitPrice}/{latestAnalysis.unit}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Est. Market Price</div>
                      <div className="font-black text-indigo-700 text-sm">
                        {latestAnalysis.estimatedMarketTotal !== null
                          ? `₹${Number(latestAnalysis.estimatedMarketTotal).toLocaleString()}`
                          : 'Unavailable'}
                      </div>
                      {latestAnalysis.estimatedMarketUnitPrice !== null && (
                        <div className="text-[10px] text-slate-500">
                          ₹{latestAnalysis.estimatedMarketUnitPrice}/{latestAnalysis.unit}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-slate-500">Price Difference</div>
                      <div
                        className={`font-black text-sm ${
                          (latestAnalysis.priceDifference || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {latestAnalysis.priceDifference !== null
                          ? `${latestAnalysis.priceDifference > 0 ? '+' : ''}₹${Number(
                              latestAnalysis.priceDifference
                            ).toLocaleString()}`
                          : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Suggested Buying Price</div>
                      <div className="font-black text-emerald-700 text-sm">
                        {latestAnalysis.suggestedBuyingPrice !== null
                          ? `₹${Number(latestAnalysis.suggestedBuyingPrice).toLocaleString()}`
                          : 'N/A'}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div>
                      <strong>Source:</strong> {latestAnalysis.sourceName}{' '}
                      {latestAnalysis.isEstimate && (
                        <span className="ml-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px] font-bold">
                          ESTIMATE
                        </span>
                      )}
                    </div>
                    <div>
                      <strong>Last Checked:</strong> {new Date(latestAnalysis.lastCheckedAt).toLocaleString()}
                    </div>
                    <div className="text-slate-600">{latestAnalysis.analysisNotes}</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* History Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-100 font-black text-sm text-slate-900">
              Market Price Comparison History
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase text-[10px]">
                    <th className="p-3">Item</th>
                    <th className="p-3">Qty</th>
                    <th className="p-3">Hostel Paid</th>
                    <th className="p-3">Market Est.</th>
                    <th className="p-3">Diff</th>
                    <th className="p-3">Verdict</th>
                    <th className="p-3">Source & Checked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysesHistory.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        No market price checks logged yet.
                      </td>
                    </tr>
                  ) : (
                    analysesHistory.map((row: any) => (
                      <tr key={row.id}>
                        <td className="p-3 font-bold text-slate-900">
                          {row.item_name} <span className="text-slate-400 font-normal">({row.category})</span>
                        </td>
                        <td className="p-3">{row.quantity} {row.unit}</td>
                        <td className="p-3 font-bold">₹{Number(row.total_amount).toLocaleString()}</td>
                        <td className="p-3 font-bold text-indigo-700">
                          {row.estimated_market_total !== null
                            ? `₹${Number(row.estimated_market_total).toLocaleString()}`
                            : 'Unavailable'}
                        </td>
                        <td className="p-3 font-bold">
                          {row.price_difference !== null ? `₹${Number(row.price_difference).toLocaleString()}` : '-'}
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">
                            {row.status}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-slate-600">
                          <div>{row.source_name}</div>
                          <div className="text-[10px] text-slate-400">{String(row.last_checked_at).slice(0, 16)}</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB B: NEARBY SHOP FINDER */}
      {activeTab === 'shops' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            {/* Search bar */}
            <form onSubmit={handleSearchShops} className="flex flex-wrap gap-3 text-xs">
              <input
                type="text"
                required
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="Search item or supplier near Dev Niwas (e.g. 50 kg rice, phenyl, plumbing hardware)"
                className="flex-1 min-w-[260px] p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
              />
              <button
                type="submit"
                disabled={searchingShops}
                className="px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow flex items-center gap-2"
              >
                <Search className="w-4 h-4" />
                {searchingShops ? 'Searching Google Places...' : 'Find Nearby Shops'}
              </button>
            </form>

            {/* Quick category buttons */}
            <div className="flex flex-wrap gap-2 text-[11px]">
              {['Rice & Grains', 'Vegetables & Fruits', 'Cleaning Supplies', 'LPG Gas Cylinder', 'Plumbing Hardware', 'Stationary'].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => { setShopQuery(cat); }}
                    className="px-3 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg font-bold transition border border-slate-200"
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            {/* API not configured warning */}
            {shopResults && !shopResults.configured && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                <div className="font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700" /> {shopResults.message}
                </div>
                <a
                  href={shopResults.fallbackMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-blue-700 font-bold hover:underline"
                >
                  Open search directly in Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* API error */}
            {shopResults?.error && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-bold">
                {shopResults.error}
              </div>
            )}

            {/* Results */}
            {shopResults?.shops?.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <span className="text-slate-500">{shopResults.attribution}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowMap((v) => !v)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${showMap ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                    >
                      <Map className="w-3.5 h-3.5" /> {showMap ? 'Hide Map' : 'Show Map'}
                    </button>
                    <span className="text-slate-400">Select 2+ shops to compare</span>
                  </div>
                </div>

                {/* Interactive Google Map */}
                {showMap && (
                  <NearbyShopsMap
                    shops={shopResults.shops}
                    hostelLocation={
                      configStatus.hostelLocation
                        ? {
                            lat: configStatus.hostelLocation.hostel_latitude,
                            lng: configStatus.hostelLocation.hostel_longitude,
                          }
                        : undefined
                    }
                    fallbackMapsUrl={shopResults.fallbackMapsUrl}
                  />
                )}

                {/* Shop cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shopResults.shops.map((shop: any, idx: number) => {
                    const key = shop.placeId || shop.name;
                    const checked = selectedCompareIds.includes(key);
                    return (
                      <div key={key} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black shrink-0">
                                {idx + 1}
                              </span>
                              {shop.name}
                            </div>
                            <div className="text-slate-600 mt-0.5 ml-6">{shop.address}</div>
                          </div>
                          <label className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 cursor-pointer shrink-0">
                            <input type="checkbox" checked={checked} onChange={() => toggleCompare(key)} />
                            Compare
                          </label>
                        </div>

                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-700">
                          <span className="flex items-center gap-1 font-bold text-blue-700">
                            <MapPin className="w-3.5 h-3.5" />
                            {shop.distanceKm !== null ? `${shop.distanceKm} km (${shop.distanceMeters} m)` : 'Distance N/A'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-500" /> {shop.phoneNumber}
                          </span>
                          {shop.rating !== null && (
                            <span className="flex items-center gap-1 font-bold text-amber-600">
                              <Star className="w-3.5 h-3.5" /> {shop.rating} ({shop.totalRatings} reviews)
                            </span>
                          )}
                          {shop.openNow !== null && (
                            <span
                              className={`flex items-center gap-1 font-bold ${
                                shop.openNow ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" /> {shop.openNow ? 'Open Now' : 'Closed'}
                            </span>
                          )}
                        </div>

                        {/* Opening hours */}
                        {shop.openingHours && shop.openingHours.length > 0 && (
                          <details className="text-[10px] text-slate-500">
                            <summary className="cursor-pointer font-bold text-slate-600">View opening hours</summary>
                            <ul className="mt-1 space-y-0.5 pl-2">
                              {shop.openingHours.map((h: string, i: number) => (
                                <li key={i}>{h}</li>
                              ))}
                            </ul>
                          </details>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded text-[10px] font-bold">
                            {shop.availabilityStatus}
                          </span>
                          <a
                            href={shop.directionsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-700 font-bold hover:underline flex items-center gap-1"
                          >
                            Directions on Google Maps <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Comparison table */}
                {comparedShops.length >= 2 && (
                  <div className="bg-white border border-indigo-200 rounded-2xl overflow-hidden text-xs">
                    <div className="p-3 bg-indigo-950 text-white font-black">Shop Comparison</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="bg-slate-100 text-[10px] uppercase">
                            <th className="p-2.5">Shop</th>
                            <th className="p-2.5">Distance</th>
                            <th className="p-2.5">Phone</th>
                            <th className="p-2.5">Rating</th>
                            <th className="p-2.5">Status</th>
                            <th className="p-2.5">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {comparedShops.map((s: any) => (
                            <tr key={s.placeId || s.name}>
                              <td className="p-2.5 font-bold">{s.name}</td>
                              <td className="p-2.5">{s.distanceKm !== null ? `${s.distanceKm} km` : 'N/A'}</td>
                              <td className="p-2.5">{s.phoneNumber}</td>
                              <td className="p-2.5">{s.rating ? `${s.rating} (${s.totalRatings})` : 'N/A'}</td>
                              <td className="p-2.5">
                                {s.openNow !== null ? (
                                  <span className={`font-bold ${s.openNow ? 'text-emerald-700' : 'text-rose-600'}`}>
                                    {s.openNow ? 'Open' : 'Closed'}
                                  </span>
                                ) : 'Unknown'}
                              </td>
                              <td className="p-2.5 text-amber-700 font-bold">{s.availabilityStatus}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Attribution footer — required by Google Maps ToS */}
                <p className="text-[10px] text-slate-400 text-right">
                  Shop data powered by Google Maps Platform · Phone numbers, hours and availability sourced from Google Places · Availability not confirmed by Dev Niwas.
                </p>
              </div>
            )}

            {/* Zero results */}
            {shopResults && shopResults.configured && shopResults.shops?.length === 0 && !shopResults.error && (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No shops found near Bhawarkua, Indore for "<strong>{shopResults.query}</strong>". Try a broader search term.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB C: AI PURCHASE ASSISTANT */}
      {activeTab === 'assistant' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <h2 className="text-sm font-black text-slate-900">Ask AI Purchase Assistant</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              'Where can I buy 50 kg rice near the hostel?',
              'Is this cleaning material overpriced?',
              'Which nearby shop has a better price?',
              'What is the estimated monthly grocery expense?',
              'How can I reduce hostel expenses?',
            ].map((q) => (
              <button
                key={q}
                onClick={() => handleAskAssistant(q)}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-xl font-bold transition"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAssistant();
            }}
            className="flex gap-3 text-xs"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about hostel procurement, nearby shops, or expense optimization..."
              className="flex-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            />
            <button
              type="submit"
              disabled={asking}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow"
            >
              {asking ? 'Analyzing...' : 'Ask Assistant'}
            </button>
          </form>

          {assistantResult && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-900">Response</span>
                <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full font-bold">
                  {assistantResult.mode}
                </span>
              </div>
              <div className="whitespace-pre-line text-slate-800 leading-relaxed">{assistantResult.answer}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
