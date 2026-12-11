import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { Student, Receipt, Notice, Complaint } from '../../types';
import {
  User,
  BedDouble,
  Receipt as ReceiptIcon,
  Megaphone,
  MessageSquareWarning,
  Bell,
  ArrowRight,
  ShieldCheck,
  Printer
} from 'lucide-react';

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [student, setStudent] = useState<Student | null>(null);
  const [financialSummary, setFinancialSummary] = useState<any>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [latestReceipt, setLatestReceipt] = useState<Receipt | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStudentDashboard = async () => {
    if (!user?.studentId) return;
    setLoading(true);
    try {
      const [pRes, nRes, cRes, rRes] = await Promise.all([
        api.get(`/students/${user.studentId}`),
        api.get('/notices'),
        api.get('/complaints'),
        api.get('/fees/receipts')
      ]);

      setStudent(pRes.data.student);
      setFinancialSummary(pRes.data.financialSummary);
      setNotices(nRes.data.notices || []);
      setComplaints(cRes.data.complaints || []);
      if (rRes.data.receipts?.length > 0) {
        setLatestReceipt(rRes.data.receipts[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentDashboard();
  }, [user]);

  if (loading || !student) {
    return (
      <div className="p-8 text-center text-slate-500 font-medium">
        Loading student resident portal...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 p-6 rounded-3xl text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-slate-800">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-blue-500/30">
            {student.photo_url ? (
              <img src={student.photo_url} alt={student.name} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              student.name.substring(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-2xl font-black tracking-tight">{student.name}</span>
              <span className="bg-emerald-500/20 text-emerald-300 text-xs px-2.5 py-0.5 rounded-full font-bold uppercase border border-emerald-500/30">
                Active Resident
              </span>
            </div>
            <p className="text-xs text-blue-200 font-semibold">
              Personal Code: <span className="font-mono text-amber-400 font-bold">{student.personal_code}</span> • Mobile: {student.student_mobile}
            </p>
          </div>
        </div>

        {/* Room Info Box */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60 text-xs flex items-center space-x-4 shrink-0">
            <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-400">
              <BedDouble className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase font-bold">Current Room</div>
              <div className="font-black text-white text-base">
                {student.campus_name || 'Campus 1'} - Room {student.room_number || 'N/A'}
              </div>
              <div className="text-emerald-400 font-bold">{student.bed_number} ({student.floor_name})</div>
            </div>
          </div>

          <button
            onClick={() => navigate('/student/attendance')}
            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-2xl shadow-lg transition"
          >
            Mark Night Attendance
          </button>
        </div>
      </div>

      {financialSummary?.pendingRent > 0 && (
        <div className="bg-amber-50 border border-amber-300 p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-amber-950">
            Monthly Rent Reminder: Your current pending balance (including any applicable late fee) is ₹
            {Number(financialSummary.pendingRent).toLocaleString()}. Please pay by the 5th to avoid ₹100/day late fees.
          </div>
          <button
            onClick={() => navigate('/student/fees-receipts')}
            className="px-3 py-1.5 bg-amber-600 text-white font-bold rounded-xl"
          >
            View Fee Ledger
          </button>
        </div>
      )}

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs text-slate-500 font-bold uppercase mb-1">Monthly Room Rent</div>
          <div className="text-2xl font-black text-slate-900">₹{student.monthly_rent?.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Due on 5th of every month</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs text-slate-500 font-bold uppercase mb-1">Pending Fees Balance</div>
          <div className="text-2xl font-black text-rose-600">
            {financialSummary?.pendingRent > 0 ? (
              `₹${financialSummary.pendingRent.toLocaleString()}`
            ) : (
              <span className="text-emerald-600">₹0 (Fully Paid)</span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Total Rent Paid: ₹{(financialSummary?.totalRentPaid || 0).toLocaleString()}</div>
        </div>

        <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs text-slate-400 font-bold uppercase mb-1">Security Deposit Status</div>
          <div className="text-2xl font-black text-emerald-400">₹{(financialSummary?.securityDepositPaid || 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Deposit Paid & Active</div>
        </div>
      </div>

      {/* Content Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Notice Board Widget */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-purple-600" /> Important Hostel Notices
            </h3>
            <button
              onClick={() => navigate('/student/notices')}
              className="text-xs text-purple-600 font-bold hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3">
            {notices.length === 0 ? (
              <p className="text-slate-400 text-center py-4 text-xs">No notices posted.</p>
            ) : (
              notices.slice(0, 3).map((nt) => (
                <div key={nt.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">{nt.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      nt.priority === 'Urgent' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {nt.priority}
                    </span>
                  </div>
                  <p className="text-slate-600 line-clamp-2">{nt.description}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Complaints Widget */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-amber-600" /> My Active Complaints
            </h3>
            <button
              onClick={() => navigate('/student/complaints')}
              className="text-xs text-amber-600 font-bold hover:underline flex items-center gap-1"
            >
              Complaint Box <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3">
            {complaints.length === 0 ? (
              <p className="text-slate-400 text-center py-4 text-xs">No complaints submitted.</p>
            ) : (
              complaints.slice(0, 3).map((cmp) => (
                <div key={cmp.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{cmp.subject}</div>
                    <div className="text-[11px] text-slate-500">Category: {cmp.category}</div>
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
      </div>

      {/* Latest Receipt Bar */}
      {latestReceipt && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div className="flex items-center space-x-3 text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 font-bold">
              <ReceiptIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">Latest Payment Receipt: {latestReceipt.receipt_number}</div>
              <div className="text-slate-500">Date: {latestReceipt.date} • Amount: ₹{latestReceipt.amount.toLocaleString()} ({latestReceipt.payment_mode})</div>
            </div>
          </div>

          <button
            onClick={() => setShowReceiptModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4" /> View / Download Receipt
          </button>
        </div>
      )}

      {showReceiptModal && latestReceipt && (
        <ReceiptPrintModal
          isOpen={showReceiptModal}
          onClose={() => setShowReceiptModal(false)}
          receipt={latestReceipt}
        />
      )}
    </div>
  );
};
