import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { MapPin, CheckCircle2, AlertTriangle, Clock, ShieldCheck } from 'lucide-react';

export const StudentAttendancePage: React.FC = () => {
  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/student/status');
      setStatusData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleMarkAttendance = () => {
    setFeedback(null);
    if (!navigator.geolocation) {
      setSubmitting(true);
      api
        .post('/attendance/student/mark', { locationDenied: true })
        .catch((err) => {
          setFeedback({
            type: 'error',
            text: err.response?.data?.error || 'Location services unavailable. Attendance remains unverified.',
          });
          fetchStatus();
        })
        .finally(() => setSubmitting(false));
      return;
    }

    setSubmitting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await api.post('/attendance/student/mark', {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            locationDenied: false,
          });
          setFeedback({ type: 'success', text: res.data.message });
          fetchStatus();
        } catch (err: any) {
          setFeedback({
            type: 'error',
            text: err.response?.data?.error || 'Could not verify attendance.',
          });
          fetchStatus();
        } finally {
          setSubmitting(false);
        }
      },
      async () => {
        try {
          await api.post('/attendance/student/mark', { locationDenied: true });
        } catch (err: any) {
          setFeedback({
            type: 'error',
            text:
              err.response?.data?.error ||
              'Location permission denied or unavailable. Attendance remains UNVERIFIED.',
          });
          fetchStatus();
        } finally {
          setSubmitting(false);
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  if (loading && !statusData) {
    return <div className="p-8 text-center text-slate-400">Loading attendance status...</div>;
  }

  const today = statusData?.todayRecord;
  const windowInfo = statusData?.window || {};
  const ist = statusData?.istNow || {};

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <MapPin className="w-6 h-6 text-blue-600" /> Night Hostel Attendance
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Verify your presence inside the Dev Niwas Hostel geofence ({windowInfo.geofenceRadiusMeters}m) during{' '}
            {windowInfo.startIst} – {windowInfo.endIst} IST
          </p>
        </div>

        <div className="text-right text-xs">
          <div className="font-bold text-slate-900">IST Date: {ist.dateStr}</div>
          <div className="text-slate-500">Current IST Time: {ist.timeStr}</div>
        </div>
      </div>

      {/* Attendance Verification Card */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase font-bold text-slate-400">Tonight's Attendance Status</div>
            <div className="text-2xl font-black mt-1">
              {today?.status === 'PRESENT' ? (
                <span className="text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-6 h-6" /> PRESENT ({today.verification_status})
                </span>
              ) : today?.status === 'UNVERIFIED' ? (
                <span className="text-amber-400 flex items-center gap-2">
                  <AlertTriangle className="w-6 h-6" /> UNVERIFIED ({today.verification_status})
                </span>
              ) : (
                <span className="text-slate-200 flex items-center gap-2">
                  <Clock className="w-6 h-6 text-blue-400" /> NOT MARKED YET
                </span>
              )}
            </div>
            {today?.submitted_at && (
              <div className="text-xs text-slate-400 mt-1">
                Submitted: {today.submitted_at}
                {today.distance_m !== null && today.distance_m !== undefined
                  ? ` • Distance from hostel: ${today.distance_m} m`
                  : ''}
              </div>
            )}
          </div>

          <button
            onClick={handleMarkAttendance}
            disabled={submitting || today?.status === 'PRESENT'}
            className={`px-6 py-3 rounded-2xl font-black text-sm shadow-lg transition flex items-center gap-2 ${
              today?.status === 'PRESENT'
                ? 'bg-emerald-700/50 text-emerald-200 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            {today?.status === 'PRESENT'
              ? 'Already Marked Present'
              : submitting
              ? 'Verifying GPS Location...'
              : 'Mark Night Attendance'}
          </button>
        </div>

        <div className="text-[11px] text-slate-400">
          Privacy notice: Your device GPS location is requested only when you click "Mark Night Attendance" and used solely to verify hostel presence. Continuous background tracking is never performed.
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <div className="p-4 border-b border-slate-100 font-black text-sm text-slate-900">
          My Night Attendance History (Last 30 Days)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-900 text-white uppercase text-[10px]">
                <th className="p-3">Date</th>
                <th className="p-3">Status</th>
                <th className="p-3">Verification</th>
                <th className="p-3">Distance</th>
                <th className="p-3">Submitted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(statusData?.history || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    No attendance records yet.
                  </td>
                </tr>
              ) : (
                statusData.history.map((h: any) => (
                  <tr key={h.id}>
                    <td className="p-3 font-bold">{h.attendance_date}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded font-black text-[10px] ${
                          h.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : h.status === 'UNVERIFIED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="p-3">{h.verification_status}</td>
                    <td className="p-3">{h.distance_m !== null ? `${h.distance_m} m` : '-'}</td>
                    <td className="p-3 text-slate-500">{h.submitted_at || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
