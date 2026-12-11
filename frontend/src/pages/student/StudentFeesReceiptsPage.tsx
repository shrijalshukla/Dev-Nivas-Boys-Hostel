import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Receipt } from '../../types';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { Receipt as ReceiptIcon, Printer } from 'lucide-react';

export const StudentFeesReceiptsPage: React.FC = () => {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [financialSummary, setFinancialSummary] = useState<any>(null);
  const [ledgerCharges, setLedgerCharges] = useState<any[]>([]);
  const [feeConfig, setFeeConfig] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    if (user?.studentId) {
      Promise.all([
        api.get('/fees/receipts'),
        api.get(`/students/${user.studentId}`),
        api.get('/fees/ledger')
      ])
        .then(([rRes, sRes, lRes]) => {
          setReceipts(rRes.data.receipts || []);
          setFinancialSummary(sRes.data.financialSummary);
          setLedgerCharges(lRes.data.charges || []);
          setFeeConfig(lRes.data.config || null);
        })
        .catch(err => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [user]);

  if (loading) {
    return <div className="p-8 text-center text-slate-400">Loading your fee receipts...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <ReceiptIcon className="w-6 h-6 text-emerald-600" /> My Fee Summary & Receipts
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          View all your monthly rent payment receipts, security deposit receipts, and pending balances
        </p>
      </div>

      {/* Financial Summary */}
      {financialSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs text-slate-500 font-bold uppercase mb-1">Total Rent Paid</div>
            <div className="text-2xl font-black text-emerald-700">₹{(financialSummary.totalRentPaid || 0).toLocaleString()}</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs text-slate-500 font-bold uppercase mb-1">Pending Rent Dues</div>
            <div className="text-2xl font-black text-rose-600">
              {financialSummary.pendingRent > 0 ? `₹${financialSummary.pendingRent.toLocaleString()}` : 'Clear'}
            </div>
          </div>

          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm">
            <div className="text-xs text-slate-400 font-bold uppercase mb-1">Security Deposit</div>
            <div className="text-2xl font-black text-emerald-400">₹{(financialSummary.securityDepositPaid || 0).toLocaleString()}</div>
          </div>
        </div>
      )}

      {/* Receipts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
              <th className="p-3">Receipt Number</th>
              <th className="p-3">Receipt Type</th>
              <th className="p-3">Date</th>
              <th className="p-3">Payment Mode</th>
              <th className="p-3">Amount (₹)</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {receipts.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">No receipts found.</td>
              </tr>
            ) : (
              receipts.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50 transition">
                  <td className="p-3 font-mono font-bold text-blue-900">{rec.receipt_number}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      rec.receipt_type === 'SECURITY_DEPOSIT' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {rec.receipt_type === 'SECURITY_DEPOSIT' ? 'Deposit' : 'Rent Payment'}
                    </span>
                  </td>
                  <td className="p-3 font-semibold">{rec.date}</td>
                  <td className="p-3">{rec.payment_mode}</td>
                  <td className="p-3 font-black text-slate-900">₹{rec.amount.toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => setSelectedReceipt(rec)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg shadow-sm inline-flex items-center gap-1 text-[11px] transition"
                    >
                      <Printer className="w-3.5 h-3.5" /> View / Print Receipt
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedReceipt && (
        <ReceiptPrintModal
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          receipt={selectedReceipt}
        />
      )}

      {/* Monthly Rent & Late Fee Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-black text-sm text-slate-900">Monthly Rent & Late Fee Ledger</span>
          {feeConfig && (
            <span className="text-[11px] text-slate-500 font-semibold">
              Due Date: {feeConfig.rent_due_day}th of month • Late Fee: ₹{feeConfig.late_fee_per_day}/day
            </span>
          )}
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 text-slate-600 uppercase text-[10px]">
              <th className="p-3">Month</th>
              <th className="p-3">Rent Charged</th>
              <th className="p-3">Late Fee</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Total Balance</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ledgerCharges.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">No monthly rent ledger entries yet.</td>
              </tr>
            ) : (
              ledgerCharges.map((rc: any) => (
                <tr key={rc.id}>
                  <td className="p-3 font-mono font-bold">{rc.month_year}</td>
                  <td className="p-3">₹{Number(rc.rent_charged).toLocaleString()}</td>
                  <td className="p-3 font-bold text-amber-700">₹{Number(rc.late_fee_amount || 0).toLocaleString()}</td>
                  <td className="p-3 font-bold text-emerald-700">₹{Number(rc.paid_amount).toLocaleString()}</td>
                  <td className="p-3 font-black text-rose-600">₹{Number(rc.pending_amount).toLocaleString()}</td>
                  <td className="p-3 font-bold text-[10px]">{rc.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
