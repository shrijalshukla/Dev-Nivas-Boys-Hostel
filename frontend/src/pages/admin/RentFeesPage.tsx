import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { Student, Receipt } from '../../types';
import { Receipt as ReceiptIcon, Plus, DollarSign, CheckCircle2, Search, Printer } from 'lucide-react';

export const RentFeesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedStudentId = searchParams.get('studentId');

  const [students, setStudents] = useState<Student[]>([]);
  const [feeSummary, setFeeSummary] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Collect Rent Form
  const [selectedStudentId, setSelectedStudentId] = useState<string>(preselectedStudentId || '');
  const [monthYear, setMonthYear] = useState<string>(new Date().toISOString().substring(0, 7));
  const [amount, setAmount] = useState<number>(8000);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<string>('UPI');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedReceipt, setGeneratedReceipt] = useState<Receipt | null>(null);

  const [recentPayments, setRecentPayments] = useState<any[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sumRes, stRes, payRes] = await Promise.all([
        api.get('/fees/summary'),
        api.get('/students?status=ACTIVE'),
        api.get('/fees/payments?limit=25')
      ]);
      setFeeSummary(sumRes.data);
      setStudents(stRes.data.students || []);
      setRecentPayments(payRes.data.payments || []);

      if (preselectedStudentId) {
        setSelectedStudentId(preselectedStudentId);
      } else if (stRes.data.students?.length > 0) {
        setSelectedStudentId(String(stRes.data.students[0].id));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleViewReceipt = async (receiptNumber: string) => {
    try {
      const res = await api.get(`/fees/receipts/${receiptNumber}`);
      setGeneratedReceipt(res.data.receipt);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [preselectedStudentId]);

  useEffect(() => {
    if (selectedStudentId) {
      const st = students.find(s => String(s.id) === selectedStudentId);
      if (st) setAmount(st.monthly_rent || 8000);
    }
  }, [selectedStudentId, students]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      setError('Please select a student.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const res = await api.post('/fees/collect-rent', {
        studentId: parseInt(selectedStudentId),
        monthYear,
        amount,
        paymentDate,
        paymentMode,
        referenceNumber,
        remarks
      });

      // Fetch receipt details to show printable modal instantly
      const recRes = await api.get(`/fees/receipts/${res.data.receiptNumber}`);
      setGeneratedReceipt(recRes.data.receipt);

      // Refresh fee summary
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to collect rent payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <ReceiptIcon className="w-6 h-6 text-emerald-600" /> Rent & Fee Collection Desk
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Record monthly rent payments, issue receipts, and track collection percentages across all residents
        </p>
      </div>

      {/* KPI Cards */}
      {feeSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs text-slate-500 font-bold uppercase mb-1">Total Expected Rent</div>
            <div className="text-xl font-black text-slate-900">₹{(feeSummary.totalExpected || 0).toLocaleString()}</div>
            <div className="text-[11px] text-slate-400 mt-1">All months overall</div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs text-slate-500 font-bold uppercase mb-1">Total Rent Collected</div>
            <div className="text-xl font-black text-emerald-700">₹{(feeSummary.totalCollected || 0).toLocaleString()}</div>
            <div className="text-[11px] text-emerald-600 font-bold mt-1">Rate: {feeSummary.collectionRate}%</div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs text-slate-500 font-bold uppercase mb-1">Total Pending Rent</div>
            <div className="text-xl font-black text-rose-600">₹{(feeSummary.totalPending || 0).toLocaleString()}</div>
            <div className="text-[11px] text-rose-600 font-bold mt-1">Outstanding Balance</div>
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
            <div className="text-xs text-slate-400 font-bold uppercase mb-1">Unpaid Fines</div>
            <div className="text-2xl font-black text-amber-400">₹{(feeSummary.unpaidFines || 0).toLocaleString()}</div>
            <div className="text-[11px] text-slate-400 mt-1">Pending Fines</div>
          </div>
        </div>
      )}

      {/* Main Grid: Form + Recent Collections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Record Rent Payment Form */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm lg:col-span-5 h-fit">
          <h2 className="text-base font-black text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-600" /> Collect Rent Payment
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
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
              >
                {students.map(st => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.personal_code}) - Room {st.room_number || 'N/A'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Month / Year *</label>
                <input
                  type="month"
                  required
                  value={monthYear}
                  onChange={(e) => setMonthYear(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value))}
                  className="w-full p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-950 font-black text-xs rounded-xl"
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
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode *</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
                >
                  <option value="UPI">UPI / GPay / PhonePe</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer / NEFT</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Transaction Ref / Reference No.</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. UPI-9876543210"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Remarks / Notes</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. October Rent Paid in Full"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition"
              >
                <DollarSign className="w-4 h-4" /> {submitting ? 'Recording Payment...' : 'Collect Rent & Print Receipt'}
              </button>
            </div>
          </form>
        </div>

        {/* Recent Rent Collections Table */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm lg:col-span-7">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <ReceiptIcon className="w-5 h-5 text-emerald-600" /> Recent Rent Collections
              <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                {recentPayments.length} Entries
              </span>
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="p-3">Student</th>
                  <th className="p-3">Room</th>
                  <th className="p-3">Month</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Mode</th>
                  <th className="p-3">Date</th>
                  <th className="p-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentPayments.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{p.student_name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{p.personal_code}</div>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">Room {p.room_number || 'N/A'}</td>
                      <td className="p-3 font-mono font-bold text-indigo-600">{p.month_year}</td>
                      <td className="p-3 font-bold text-emerald-600">₹{(p.amount || 0).toLocaleString()}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold">
                          {p.payment_mode}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500 text-[11px]">{p.payment_date}</td>
                      <td className="p-3 text-right">
                        {p.receipt_number && (
                          <button
                            onClick={() => handleViewReceipt(p.receipt_number)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition"
                          >
                            <Printer className="w-3 h-3" /> View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Generated Receipt Printable Modal */}
      {generatedReceipt && (
        <ReceiptPrintModal
          isOpen={!!generatedReceipt}
          onClose={() => setGeneratedReceipt(null)}
          receipt={generatedReceipt}
        />
      )}
    </div>
  );
};
