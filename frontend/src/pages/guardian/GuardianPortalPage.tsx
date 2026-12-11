import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { ShieldCheck, BedDouble, Receipt, Megaphone, MapPin } from 'lucide-react';

export const GuardianPortalPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/guardian/portal')
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="p-8 text-center text-slate-500">Loading your ward's hostel portal...</div>;
  }

  const { ward, todayAttendance, attendanceHistory, rentSummary, rentCharges, notices } = data;

  return (
    <div className="space-y-6">
      {/* Ward Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase text-amber-400 flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-4 h-4" /> Parent / Guardian View (Scoped to Your Ward Only)
          </div>
          <h1 className="text-2xl font-black">{ward.name}</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Guardian: {ward.father_name} ({ward.guardian_relation || 'Father'}) • Code:{' '}
            <span className="font-mono text-amber-300 font-bold">{ward.personal_code}</span>
          </p>
        </div>

        <div className="bg-white/10 p-4 rounded-2xl text-xs flex items-center gap-3">
          <BedDouble className="w-6 h-6 text-blue-300" />
          <div>
            <div className="text-slate-300">Room Allocation</div>
            <div className="font-black text-sm">
              {ward.campus_name || 'Campus'} — Room {ward.room_number || 'N/A'} ({ward.bed_number || 'N/A'})
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-blue-600" /> Tonight's Attendance ({data.istDate})
          </div>
          <div
            className={`text-2xl font-black mt-1 ${
              todayAttendance.status === 'PRESENT'
                ? 'text-emerald-600'
                : todayAttendance.status === 'UNVERIFIED'
                ? 'text-amber-600'
                : 'text-rose-600'
            }`}
          >
            {todayAttendance.status}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {todayAttendance.submitted_at ? `Marked at ${todayAttendance.submitted_at}` : 'Awaiting night verification'}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
            <Receipt className="w-3.5 h-3.5 text-emerald-600" /> Outstanding Rent Balance
          </div>
          <div className="text-2xl font-black text-rose-600 mt-1">
            ₹{Number(rentSummary.totalPendingBalance || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Monthly Rent: ₹{Number(rentSummary.monthlyRent || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase">Upcoming Rent Due Date</div>
          <div className="text-2xl font-black text-amber-400 mt-1">{rentSummary.upcomingDueDate}</div>
          <div className="text-[11px] text-slate-400 mt-1">
            Late fee after due date: ₹{rentSummary.lateFeePerDay}/day
          </div>
        </div>
      </div>

      {/* Attendance History & Rent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 mb-3">Ward Night Attendance History</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-100 uppercase text-[10px]">
                  <th className="p-2">Date</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Verification</th>
                  <th className="p-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(attendanceHistory || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-400">No attendance history yet.</td>
                  </tr>
                ) : (
                  attendanceHistory.map((a: any, i: number) => (
                    <tr key={i}>
                      <td className="p-2 font-bold">{a.attendance_date}</td>
                      <td className="p-2 font-black">{a.status}</td>
                      <td className="p-2">{a.verification_status}</td>
                      <td className="p-2">{a.submitted_at || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 mb-3">Monthly Rent & Late Fee Status</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-100 uppercase text-[10px]">
                  <th className="p-2">Month</th>
                  <th className="p-2">Rent</th>
                  <th className="p-2">Late Fee</th>
                  <th className="p-2">Paid</th>
                  <th className="p-2">Balance</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rentCharges || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-slate-400">No rent entries yet.</td>
                  </tr>
                ) : (
                  rentCharges.map((rc: any) => (
                    <tr key={rc.id}>
                      <td className="p-2 font-mono font-bold">{rc.month_year}</td>
                      <td className="p-2">₹{Number(rc.rent_charged).toLocaleString()}</td>
                      <td className="p-2 text-amber-700 font-bold">₹{Number(rc.late_fee_amount || 0).toLocaleString()}</td>
                      <td className="p-2 text-emerald-700 font-bold">₹{Number(rc.paid_amount).toLocaleString()}</td>
                      <td className="p-2 text-rose-600 font-black">₹{Number(rc.pending_amount).toLocaleString()}</td>
                      <td className="p-2 font-bold">{rc.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Hostel Notices */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
        <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-purple-600" /> Important Hostel Notices
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {(notices || []).map((n: any) => (
            <div key={n.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{n.title}</span>
                <span className="text-[10px] text-purple-700">{n.priority} • {n.date}</span>
              </div>
              <p className="text-slate-600 mt-1">{n.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
