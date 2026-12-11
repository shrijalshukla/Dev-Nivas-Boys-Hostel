import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { Student, Receipt } from '../../types';
import { Receipt as ReceiptIcon, Plus, DollarSign, Printer, Clock, ShieldAlert, Settings } from 'lucide-react';
import { Modal } from '../../components/Modal';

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
  const [ledgerCharges, setLedgerCharges] = useState<any[]>([]);
  const [lateFeeLogs, setLateFeeLogs] = useState<any[]>([]);
  const [feeConfig, setFeeConfig] = useState<any>({
    rent_due_day: 5,
    late_fee_per_day: 100,
    late_fee_enabled: 1,
    sms_test_mode: 1
  });
  const [waiveTarget, setWaiveTarget] = useState<any>(null);
  const [waiveAction, setWaiveAction] = useState<'WAIVE_ALL' | 'ADJUST_AMOUNT'>('WAIVE_ALL');
  const [waiveAmount, setWaiveAmount] = useState<number>(0);
  const [waiveReason, setWaiveReason] = useState<string>('');
  const [simDate, setSimDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sumRes, stRes, payRes, ledRes] = await Promise.all([
        api.get('/fees/summary'),
        api.get('/students?status=ACTIVE'),
        api.get('/fees/payments?limit=25'),
        api.get('/fees/ledger')
      ]);
      setFeeSummary(sumRes.data);
      setStudents(stRes.data.students || []);
      setRecentPayments(payRes.data.payments || []);
      setLedgerCharges(ledRes.data.charges || []);
      setLateFeeLogs(ledRes.data.auditLogs || []);
      if (ledRes.data.config) setFeeConfig(ledRes.data.config);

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

  const handleSaveFeeConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/fees/automation-config', {
        rentDueDay: Number(feeConfig.rent_due_day),
        lateFeePerDay: Number(feeConfig.late_fee_per_day),
        lateFeeEnabled: Boolean(feeConfig.late_fee_enabled),
        smsTestMode: Boolean(feeConfig.sms_test_mode)
      });
      alert('Rent due date & late fee configuration updated.');
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update settings');
    }
  };

  const handleRunMonthlyReminders = async () => {
    try {
      const res = await api.post('/fees/run-monthly-reminders', {
        simulatedDate: simDate,
        forceTestMode: true,
        ignoreDayCheck: true
      });
      alert(`Monthly rent reminders processed (${res.data.monthYear || simDate}): ${res.data.count || 0} student(s) (Safe Test Mode).`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Reminder trigger failed');
    }
  };

  const handleRunLateFees = async () => {
    try {
      const res = await api.post('/fees/run-late-fees', {
        simulatedDate: simDate,
        notifyGuardians: true,
        forceTestMode: true
      });
      alert(res.data.message || `Late fee run complete: ${res.data.updatedCount || 0} overdue charge(s) updated.`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Late fee calculation failed');
    }
  };

  const handleWaiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waiveTarget || !waiveReason.trim()) return;
    try {
      await api.post('/fees/late-fee-waive', {
        rentChargeId: waiveTarget.id,
        action: waiveAction,
        newLateFeeAmount: waiveAction === 'ADJUST_AMOUNT' ? waiveAmount : undefined,
        reason: waiveReason.trim()
      });
      setWaiveTarget(null);
      setWaiveReason('');
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to adjust late fee');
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

      {/* Monthly Rent Ledger & Late Fee Automation */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" /> Monthly Rent Ledger & Late Fee Automation
            </h2>
            <p className="text-xs text-slate-500">
              Due date: {feeConfig.rent_due_day}th of month • Late fee: ₹{feeConfig.late_fee_per_day}/day ({feeConfig.late_fee_enabled ? 'Enabled' : 'Disabled'})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={simDate}
              onChange={(e) => setSimDate(e.target.value)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
            />
            <button
              onClick={handleRunMonthlyReminders}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl"
            >
              Run 1st Reminders (Test Mode)
            </button>
            <button
              onClick={handleRunLateFees}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl"
            >
              Calculate Late Fees
            </button>
          </div>
        </div>

        {/* Late Fee & Due Date Controls */}
        <form onSubmit={handleSaveFeeConfig} className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs items-end">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Due Day of Month</label>
            <input
              type="number"
              min={1}
              max={28}
              value={feeConfig.rent_due_day}
              onChange={(e) => setFeeConfig({ ...feeConfig, rent_due_day: e.target.value })}
              className="w-full p-2 bg-white border border-slate-200 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Late Fee / Day (₹)</label>
            <input
              type="number"
              min={0}
              value={feeConfig.late_fee_per_day}
              onChange={(e) => setFeeConfig({ ...feeConfig, late_fee_per_day: e.target.value })}
              className="w-full p-2 bg-white border border-slate-200 rounded-xl font-bold"
            />
          </div>
          <label className="flex items-center gap-2 font-bold text-slate-800 pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(feeConfig.late_fee_enabled)}
              onChange={(e) => setFeeConfig({ ...feeConfig, late_fee_enabled: e.target.checked ? 1 : 0 })}
            />
            Enable Daily Late Fees
          </label>
          <button type="submit" className="py-2 px-4 bg-slate-900 text-white font-bold rounded-xl flex items-center justify-center gap-1.5">
            <Settings className="w-3.5 h-3.5" /> Save Fee Rules
          </button>
        </form>

        {/* Ledger Table */}
        <div className="overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-900 text-white uppercase text-[10px]">
                <th className="p-3">Student</th>
                <th className="p-3">Month</th>
                <th className="p-3">Monthly Rent</th>
                <th className="p-3">Late Fee</th>
                <th className="p-3">Paid</th>
                <th className="p-3">Total Outstanding</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgerCharges.map((rc) => (
                <tr key={rc.id}>
                  <td className="p-3 font-bold">{rc.student_name} <span className="text-[10px] text-slate-400">({rc.personal_code})</span></td>
                  <td className="p-3 font-mono">{rc.month_year}</td>
                  <td className="p-3 font-semibold">₹{Number(rc.rent_charged).toLocaleString()}</td>
                  <td className="p-3 font-bold text-amber-700">
                    ₹{Number(rc.late_fee_amount || 0).toLocaleString()}
                    {rc.late_fee_days > 0 && <span className="text-[10px] text-slate-500"> ({rc.late_fee_days}d)</span>}
                  </td>
                  <td className="p-3 font-bold text-emerald-700">₹{Number(rc.paid_amount).toLocaleString()}</td>
                  <td className="p-3 font-black text-rose-600">₹{Number(rc.pending_amount).toLocaleString()}</td>
                  <td className="p-3 font-bold text-[10px]">{rc.status}</td>
                  <td className="p-3 text-right">
                    {(rc.late_fee_amount || 0) > 0 && (
                      <button
                        onClick={() => {
                          setWaiveTarget(rc);
                          setWaiveAction('WAIVE_ALL');
                          setWaiveAmount(rc.late_fee_amount || 0);
                        }}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg font-bold"
                      >
                        Waive / Adjust
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {lateFeeLogs.length > 0 && (
          <div className="pt-2 text-xs">
            <div className="font-black text-slate-800 mb-2 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" /> Late Fee Waiver & Adjustment Audit Log
            </div>
            <div className="space-y-1.5">
              {lateFeeLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex justify-between">
                  <span>
                    <strong>{log.student_name}</strong> ({log.month_year}): {log.action} ₹{log.amount} — {log.reason}
                  </span>
                  <span className="text-slate-400">By {log.performed_by}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Waive / Adjust Late Fee Modal */}
      {waiveTarget && (
        <Modal
          isOpen={!!waiveTarget}
          onClose={() => setWaiveTarget(null)}
          title={`Late Fee Adjustment: ${waiveTarget.student_name} (${waiveTarget.month_year})`}
          maxWidth="md"
        >
          <form onSubmit={handleWaiveSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Action</label>
              <select
                value={waiveAction}
                onChange={(e) => setWaiveAction(e.target.value as any)}
                className="w-full p-2.5 border rounded-xl font-bold"
              >
                <option value="WAIVE_ALL">Waive Entire Late Fee (₹{waiveTarget.late_fee_amount})</option>
                <option value="ADJUST_AMOUNT">Adjust Late Fee to Custom Amount</option>
              </select>
            </div>
            {waiveAction === 'ADJUST_AMOUNT' && (
              <div>
                <label className="block font-bold mb-1">New Late Fee Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={waiveAmount}
                  onChange={(e) => setWaiveAmount(Number(e.target.value))}
                  className="w-full p-2.5 border rounded-xl font-bold"
                />
              </div>
            )}
            <div>
              <label className="block font-bold mb-1">Mandatory Reason (Audit Trail) *</label>
              <textarea
                required
                rows={3}
                value={waiveReason}
                onChange={(e) => setWaiveReason(e.target.value)}
                placeholder="e.g. Approved medical/exam extension by warden"
                className="w-full p-2.5 border rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setWaiveTarget(null)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-xl font-bold">Apply & Log</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
