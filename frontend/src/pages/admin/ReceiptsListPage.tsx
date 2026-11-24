import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Receipt } from '../../types';
import { ReceiptPrintModal } from '../../components/ReceiptPrintModal';
import { FileCheck, Search, Printer } from 'lucide-react';

export const ReceiptsListPage: React.FC = () => {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  const fetchReceipts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/fees/receipts', { params: { search } });
      setReceipts(res.data.receipts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <FileCheck className="w-6 h-6 text-blue-600" /> Official Receipts Archive
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Search, view and print official Dev Niwas Boys Hostel rent & deposit receipts
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by receipt # or student name..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Receipts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
              <th className="p-3">Receipt No.</th>
              <th className="p-3">Student Name</th>
              <th className="p-3">Type</th>
              <th className="p-3">Date</th>
              <th className="p-3">Mode</th>
              <th className="p-3">Amount</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">Loading receipts archive...</td>
              </tr>
            ) : receipts.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">No receipts found.</td>
              </tr>
            ) : (
              receipts.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50 transition">
                  <td className="p-3 font-mono font-bold text-blue-900">{rec.receipt_number}</td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{rec.student_name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{rec.personal_code}</div>
                  </td>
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
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg shadow-sm flex items-center gap-1 text-[11px] ml-auto transition"
                    >
                      <Printer className="w-3.5 h-3.5" /> View / Print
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
    </div>
  );
};
