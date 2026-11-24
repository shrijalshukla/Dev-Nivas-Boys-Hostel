import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import {
  Users,
  Building2,
  BedDouble,
  Receipt,
  Wallet,
  AlertCircle,
  Plus,
  TrendingUp,
  Clock,
  MessageSquare,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<any>(null);

  const fetchDashboardData = async () => {
    try {
      const res = await api.get('/reports/dashboard');
      setData(res.data);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 font-medium">
        Loading live hostel database metrics...
      </div>
    );
  }

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 rounded-2xl text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-slate-800">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <h1 className="text-2xl font-black tracking-tight">DEV NIWAS ADMIN DASHBOARD</h1>
          </div>
          <p className="text-xs text-slate-300">
            Real-time live hostel monitoring, room allocations, financial collections & resident management
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate('/admin/students/add')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> New Admission
          </button>
          <button
            onClick={() => navigate('/admin/rent-fees')}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition"
          >
            <Receipt className="w-4 h-4" /> Collect Rent
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total & Active Students */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Students</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mb-1">{kpis.activeStudents} <span className="text-xs text-slate-400 font-semibold">/ {kpis.totalStudents} Total</span></div>
          <div className="text-xs text-emerald-600 font-bold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> Live Active Residents
          </div>
        </div>

        {/* Room Occupancy */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Rooms Occupancy</span>
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mb-1">{kpis.occupiedRooms + kpis.partialRooms} <span className="text-xs text-slate-400 font-semibold">/ {kpis.totalRooms} Rooms</span></div>
          <div className="text-xs text-slate-500 font-medium space-x-2">
            <span className="text-emerald-600 font-bold">{kpis.occupiedRooms} Full</span> • 
            <span className="text-amber-600 font-bold">{kpis.partialRooms} Partial</span> • 
            <span className="text-slate-400 font-bold">{kpis.emptyRooms} Empty</span>
          </div>
        </div>

        {/* Beds Availability */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Beds (140 Capacity)</span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <BedDouble className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mb-1">{kpis.occupiedBeds} <span className="text-xs text-slate-400 font-semibold">Occupied</span></div>
          <div className="text-xs text-emerald-600 font-bold flex items-center gap-1">
            {kpis.availableBeds} Available Beds Ready
          </div>
        </div>

        {/* Rent Collections */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">This Month Rent</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-700 mb-1">₹{(kpis.collectedThisMonth || 0).toLocaleString()}</div>
          <div className="text-xs text-amber-600 font-bold">
            Pending: ₹{(kpis.pendingThisMonth || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Secondary Metric Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400 font-medium">Expected Rent (This Month)</div>
            <div className="text-xl font-black text-white">₹{(kpis.expectedMonthlyRent || 0).toLocaleString()}</div>
          </div>
          <Wallet className="w-7 h-7 text-blue-400 opacity-60" />
        </div>

        <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400 font-medium">Total Operational Expenses</div>
            <div className="text-xl font-black text-rose-400">₹{(kpis.totalExpenses || 0).toLocaleString()}</div>
          </div>
          <Wallet className="w-7 h-7 text-rose-400 opacity-60" />
        </div>

        <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400 font-medium">Outstanding Student Fines</div>
            <div className="text-xl font-black text-amber-400">₹{(kpis.outstandingFines || 0).toLocaleString()}</div>
          </div>
          <AlertCircle className="w-7 h-7 text-amber-400 opacity-60" />
        </div>
      </div>

      {/* Live Data Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Admissions */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> Recent Admissions
            </h3>
            <button
              onClick={() => navigate('/admin/students')}
              className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {data?.recentAdmissions?.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No recent admissions.</p>
            ) : (
              data?.recentAdmissions?.map((st: any) => (
                <div key={st.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{st.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Code: <span className="font-mono text-blue-700 font-bold">{st.personal_code}</span> • Mobile: {st.student_mobile}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[11px] font-bold">
                      {st.campus_name || 'Campus 1'} - {st.room_number || 'N/A'}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{st.entry_date}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" /> Recent Rent Receipts
            </h3>
            <button
              onClick={() => navigate('/admin/receipts')}
              className="text-xs text-emerald-600 font-bold hover:underline flex items-center gap-1"
            >
              View All Receipts <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {data?.recentPayments?.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No recent payments.</p>
            ) : (
              data?.recentPayments?.map((pm: any) => (
                <div key={pm.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{pm.student_name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">Receipt: {pm.receipt_number}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-emerald-700 text-sm">₹{pm.amount.toLocaleString()}</div>
                    <div className="text-[10px] text-slate-400">{pm.payment_date} ({pm.payment_mode})</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Complaints */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-amber-600" /> Recent Student Complaints
            </h3>
            <button
              onClick={() => navigate('/admin/complaints')}
              className="text-xs text-amber-600 font-bold hover:underline flex items-center gap-1"
            >
              Manage Complaints <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {data?.recentComplaints?.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No recent complaints.</p>
            ) : (
              data?.recentComplaints?.map((cmp: any) => (
                <div key={cmp.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{cmp.subject}</div>
                    <div className="text-[11px] text-slate-500">
                      By {cmp.student_name} • Category: {cmp.category}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    cmp.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {cmp.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Notices */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-600" /> Recent Notices
            </h3>
            <button
              onClick={() => navigate('/admin/notices-polls')}
              className="text-xs text-purple-600 font-bold hover:underline flex items-center gap-1"
            >
              Notice Board <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {data?.recentNotices?.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No notices published.</p>
            ) : (
              data?.recentNotices?.map((nt: any) => (
                <div key={nt.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{nt.title}</div>
                    <div className="text-[11px] text-slate-500">{nt.date}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    nt.priority === 'Urgent' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {nt.priority}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
