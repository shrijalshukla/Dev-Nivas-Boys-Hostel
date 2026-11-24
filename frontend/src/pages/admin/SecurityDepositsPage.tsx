import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Student, Receipt } from '../../types';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { ShieldAlert, Plus, DollarSign, Printer, Search, CheckCircle2, Clock } from 'lucide-react';

export const SecurityDepositsPage: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [depositAmount, setDepositAmount] = useState<number>(5000);
  const [paidAmount, setPaidAmount] = useState<number>(5000);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<string>('UPI');
  const [referenceNumber, setReferenceNumber] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchData = async () => {
    try {
      const [stRes, depRes] = await Promise.all([
        api.get('/students?status=ACTIVE'),
        api.get('/fees/security-deposits')
      ]);
      setStudents(stRes.data.students || []);
      setDeposits(depRes.data.deposits || []);
      if (stRes.data.students?.length > 0 && !selectedStudentId) {
        setSelectedStudentId(String(stRes.data.students[0].id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;

    setLoading(true);
    setError(null);

    try {
      const res = await api.post('/fees/security-deposits', {
        studentId: parseInt(selectedStudentId),
        depositAmount,
        paidAmount,
        paymentDate,
        paymentMode,
        referenceNumber
      });

      const recRes = await api.get(`/fees/receipts/${res.data.receiptNumber}`);
      setSelectedReceipt(recRes.data.receipt);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to record deposit.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewReceipt = async (receiptNumber: string) => {
    try {
      const res = await api.get(`/fees/receipts/${receiptNumber}`);
      setSelectedReceipt(res.data.receipt);
    } catch (err) {
      console.error(err);
    }
  };

  const filteredDeposits = deposits.filter(d => 
    d.student_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.personal_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.room_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.receipt_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalCollected = deposits.reduce((sum, d) => sum + (d.paid_amount || 0), 0);
  const totalPending = deposits.reduce((sum, d) => sum + (d.pending_amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-blue-600" /> Security Deposits Manager
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Record student security deposits, track refundable balances, and generate official deposit receipts
          </p>
        </div>

        <div className="flex gap-4">
          <div className="bg-blue-50 border border-blue-200/60 rounded-xl px-4 py-2 text-right">
            <div className="text-[10px] font-bold text-blue-600 uppercase">Deposits Held</div>
            <div className="text-lg font-black text-blue-900">₹{totalCollected.toLocaleString()}</div>
          </div>
          {totalPending > 0 && (
            <div className="bg-amber-50 border border-amber-200/60 rounded-xl px-4 py-2 text-right">
              <div className="text-[10px] font-bold text-amber-600 uppercase">Pending Balance</div>
              <div className="text-lg font-black text-amber-900">₹{totalPending.toLocaleString()}</div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Record Deposit Form */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm lg:col-span-1 h-fit">
          <h2 className="text-base font-black text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
            <Plus className="w-5 h-5 text-blue-600" /> Record Security Deposit
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 text-xs font-bold rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Student *</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold"
              >
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.personal_code}) - Room {s.room_number || 'N/A'}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Total Deposit (₹) *</label>
                <input
                  type="number"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(parseFloat(e.target.value))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Paid Now (₹) *</label>
                <input
                  type="number"
                  required
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value))}
                  className="w-full p-2.5 bg-blue-50 border border-blue-300 text-blue-950 font-black rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode *</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="UPI">UPI / Online</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Ref / Reference Number</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. UPI-DEP-887766"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition"
              >
                <DollarSign className="w-4 h-4" /> Save Deposit & Print Receipt
              </button>
            </div>
          </form>
        </div>

        {/* Deposits Ledger Table */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm lg:col-span-2">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-2 border-b border-slate-100">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-indigo-600" /> Recorded Security Deposits
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
                {deposits.length}
              </span>
            </h2>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by student, room..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="p-3">Student</th>
                  <th className="p-3">Room</th>
                  <th className="p-3">Deposit</th>
                  <th className="p-3">Paid</th>
                  <th className="p-3">Pending</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDeposits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
                      No security deposits recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredDeposits.map(dep => {
                    const isFullyPaid = (dep.pending_amount || 0) === 0;
                    return (
                      <tr key={dep.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{dep.student_name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{dep.personal_code}</div>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-slate-700">Room {dep.room_number || 'N/A'}</span>
                          <div className="text-[10px] text-slate-400">{dep.campus_name}</div>
                        </td>
                        <td className="p-3 font-bold text-slate-900">₹{(dep.deposit_amount || 0).toLocaleString()}</td>
                        <td className="p-3 font-bold text-emerald-600">₹{(dep.paid_amount || 0).toLocaleString()}</td>
                        <td className="p-3 font-bold text-rose-600">
                          {dep.pending_amount > 0 ? `₹${dep.pending_amount.toLocaleString()}` : '—'}
                        </td>
                        <td className="p-3">
                          {isFullyPaid ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3 h-3" /> Fully Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                              <Clock className="w-3 h-3" /> Partial
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {dep.receipt_number && (
                            <button
                              onClick={() => handleViewReceipt(dep.receipt_number)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition"
                            >
                              <Printer className="w-3 h-3" /> View
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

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

