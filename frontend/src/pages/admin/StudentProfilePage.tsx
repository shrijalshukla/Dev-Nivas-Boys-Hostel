import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { RoomChangeModal } from './RoomChangeModal';
import { Student, Receipt } from '../../types';
import {
  User,
  ArrowLeft,
  Building2,
  Receipt as ReceiptIcon,
  DollarSign,
  AlertCircle,
  FileText,
  Clock,
  MessageSquare,
  KeyRound,
  Printer
} from 'lucide-react';

export const StudentProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [studentData, setStudentData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'room_history' | 'payments' | 'fines' | 'receipts' | 'complaints'>('overview');

  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [showRoomChange, setShowRoomChange] = useState<boolean>(false);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/students/${id}`);
      setStudentData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [id]);

  if (loading || !studentData) {
    return (
      <div className="p-8 text-center text-slate-500 font-medium">
        Loading student profile & financial history...
      </div>
    );
  }

  const { student, financialSummary, roomHistories, paymentHistory, rentCharges, fines, receipts, complaints } = studentData;

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/admin/students')}
        className="text-slate-500 hover:text-slate-900 flex items-center gap-2 text-xs font-bold transition"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Student Directory
      </button>

      {/* Header Profile Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-blue-600/30">
            {student.photo_url ? (
              <img src={student.photo_url} alt={student.name} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              student.name.substring(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div className="flex items-center space-x-3 mb-1">
              <h1 className="text-2xl font-black text-slate-900">{student.name}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                student.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {student.status}
              </span>
            </div>
            <div className="text-xs text-slate-500 font-medium flex flex-wrap items-center gap-3">
              <span>Personal Code: <strong className="font-mono text-blue-700">{student.personal_code}</strong></span>
              <span>Mobile: <strong>{student.student_mobile}</strong></span>
              <span>Father: <strong>{student.father_name} ({student.father_mobile})</strong></span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {student.status === 'ACTIVE' && (
            <button
              onClick={() => setShowRoomChange(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition"
            >
              Change Room
            </button>
          )}
          <button
            onClick={() => navigate(`/admin/rent-fees?studentId=${student.id}`)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition"
          >
            Record Rent Payment
          </button>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs text-slate-500 font-bold uppercase mb-1">Total Rent Charged</div>
          <div className="text-xl font-black text-slate-900">₹{(financialSummary?.totalRentCharged || 0).toLocaleString()}</div>
          <div className="text-[11px] text-emerald-600 font-bold mt-1">
            Paid: ₹{(financialSummary?.totalRentPaid || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs text-slate-500 font-bold uppercase mb-1">Pending Rent</div>
          <div className="text-xl font-black text-rose-600">₹{(financialSummary?.pendingRent || 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Monthly: ₹{student.monthly_rent?.toLocaleString()}</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs text-slate-500 font-bold uppercase mb-1">Security Deposit</div>
          <div className="text-xl font-black text-blue-900">₹{(financialSummary?.securityDepositPaid || 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Total: ₹{(financialSummary?.securityDepositTotal || 0).toLocaleString()}</div>
        </div>

        <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
          <div className="text-xs text-slate-400 font-bold uppercase mb-1">Total Outstanding</div>
          <div className="text-2xl font-black text-amber-400">₹{(financialSummary?.totalOutstanding || 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Includes Rent + Unpaid Fines</div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 text-xs font-bold bg-slate-50 overflow-x-auto">
          {[
            { id: 'overview', label: 'Personal & Room Details', icon: User },
            { id: 'room_history', label: 'Room History', icon: Building2 },
            { id: 'payments', label: 'Payment History', icon: DollarSign },
            { id: 'fines', label: 'Fines', icon: AlertCircle },
            { id: 'receipts', label: 'Receipts', icon: FileText },
            { id: 'complaints', label: 'Complaints', icon: MessageSquare }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-5 py-3 flex items-center space-x-2 border-b-2 transition shrink-0 ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-6 text-xs text-slate-800">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-bold text-sm text-slate-900 mb-3 border-b border-slate-100 pb-1">Personal Details</h3>
                <div className="space-y-2">
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Student Name:</span>
                    <span className="font-bold text-slate-900">{student.name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Father's Name:</span>
                    <span className="font-semibold">{student.father_name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Student Mobile:</span>
                    <span className="font-semibold">{student.student_mobile}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Father Mobile:</span>
                    <span className="font-semibold">{student.father_mobile}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Date of Birth:</span>
                    <span className="font-semibold">{student.dob}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Entry Date:</span>
                    <span className="font-semibold">{student.entry_date}</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sm text-slate-900 mb-3 border-b border-slate-100 pb-1">Current Room Allocation</h3>
                <div className="space-y-2">
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Campus:</span>
                    <span className="font-bold text-slate-900">{student.campus_name || 'Campus 1'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Floor & Room:</span>
                    <span className="font-bold text-blue-900">{student.floor_name} - Room {student.room_number}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Bed Number:</span>
                    <span className="font-bold text-emerald-700">{student.bed_number}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Monthly Rent:</span>
                    <span className="font-bold text-slate-900">₹{student.monthly_rent?.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'room_history' && (
            <div className="space-y-3">
              {roomHistories?.length === 0 ? (
                <p className="text-slate-400 text-center py-4">No room history recorded.</p>
              ) : (
                roomHistories.map((rh: any) => (
                  <div key={rh.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">{rh.campus_name} - Room {rh.room_number} ({rh.bed_number})</div>
                      <div className="text-[11px] text-slate-500">Floor: {rh.floor_name} • Reason: {rh.reason || 'Allocation'}</div>
                    </div>
                    <div className="text-right text-[11px] font-semibold text-slate-600">
                      <div>From: {rh.start_date}</div>
                      <div>To: {rh.end_date || 'Present (Current Room)'}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-100 uppercase text-[10px] text-slate-600">
                    <th className="p-2">Receipt #</th>
                    <th className="p-2">Month</th>
                    <th className="p-2">Amount</th>
                    <th className="p-2">Payment Date</th>
                    <th className="p-2">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentHistory?.map((p: any) => (
                    <tr key={p.id}>
                      <td className="p-2 font-mono font-bold text-blue-700">{p.receipt_number}</td>
                      <td className="p-2 font-bold">{p.month_year}</td>
                      <td className="p-2 font-black text-emerald-700">₹{p.amount.toLocaleString()}</td>
                      <td className="p-2">{p.payment_date}</td>
                      <td className="p-2">{p.payment_mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'receipts' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {receipts?.map((rec: any) => (
                <div key={rec.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-blue-900 text-sm">{rec.receipt_number}</div>
                    <div className="text-[11px] text-slate-500">{rec.date} • {rec.payment_mode}</div>
                    <div className="font-black text-emerald-700 text-sm mt-1">₹{rec.amount.toLocaleString()}</div>
                  </div>
                  <button
                    onClick={() => setSelectedReceipt(rec)}
                    className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition flex items-center gap-1 font-bold text-xs"
                  >
                    <Printer className="w-3.5 h-3.5" /> View Receipt
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Room Change Modal */}
      {showRoomChange && (
        <RoomChangeModal
          isOpen={showRoomChange}
          onClose={() => setShowRoomChange(false)}
          student={student}
          onSuccess={() => {
            setShowRoomChange(false);
            fetchProfile();
          }}
        />
      )}

      {/* Printable Receipt Modal */}
      {selectedReceipt && (
        <ReceiptPrintModal
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          receipt={selectedReceipt}
        />
      )}
    </div>
  );
};
