import React from 'react';
import { Modal } from './Modal';
import { Receipt } from '../types';
import { Printer, Download, CheckCircle, Building } from 'lucide-react';

interface ReceiptPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  receipt: Receipt | null;
}

export const ReceiptPrintModal: React.FC<ReceiptPrintModalProps> = ({
  isOpen,
  onClose,
  receipt
}) => {
  if (!receipt) return null;

  let details: any = {};
  try {
    details = receipt.details_json ? JSON.parse(receipt.details_json) : {};
  } catch (e) {
    details = {};
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Receipt #${receipt.receipt_number}`} maxWidth="2xl">
      <div className="space-y-6">
        {/* Printable Card Area */}
        <div id="printable-receipt" className="p-8 bg-white border-2 border-slate-900 rounded-xl shadow-lg font-sans text-slate-900 relative overflow-hidden">
          {/* Watermark Logo background */}
          <div className="absolute inset-0 opacity-5 flex items-center justify-center pointer-events-none">
            <img src="/dev_niwas_logo.png" alt="watermark" className="w-80 h-80 object-contain" />
          </div>

          {/* Header */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 mb-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-full bg-white p-1 flex items-center justify-center shadow-md border-2 border-slate-900">
                <img src="/dev_niwas_logo.png" alt="Dev Niwas Logo" className="w-full h-full object-contain rounded-full" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-blue-950 tracking-wider">DEV NIWAS BOYS HOSTEL</h1>
                <div className="text-[11px] font-extrabold text-amber-700 tracking-wider uppercase">BY THE BHARADWAJ</div>
                <p className="text-xs text-slate-600 font-semibold mt-0.5">
                  Near Ribosome Institute, Mangal Nagar, Bhawarkua, Indore, M.P.
                </p>
                <p className="text-xs text-blue-900 font-bold mt-0.5">
                  Mobile / WhatsApp: +91 9039020917
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-blue-900 text-white text-xs font-black rounded uppercase tracking-widest mb-2">
                OFFICIAL RECEIPT
              </span>
              <div className="text-xs text-slate-500 font-bold">RECEIPT NO.</div>
              <div className="text-sm font-black text-blue-900">{receipt.receipt_number}</div>
            </div>
          </div>

          {/* Student & Room Info Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200 mb-6 text-xs">
            <div>
              <span className="text-slate-500 font-medium">Student Name:</span>
              <div className="text-sm font-bold text-slate-900">{receipt.student_name || details.studentName || 'N/A'}</div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Student Code:</span>
              <div className="text-sm font-bold text-blue-900">{receipt.personal_code || 'N/A'}</div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Father's Name:</span>
              <div className="font-semibold text-slate-800">{receipt.father_name || details.fatherName || 'N/A'}</div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Mobile Number:</span>
              <div className="font-semibold text-slate-800">{receipt.student_mobile || details.studentMobile || 'N/A'}</div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Campus / Room / Bed:</span>
              <div className="font-bold text-slate-900">
                {receipt.campus_name || details.campus || 'Campus 1'} - Room {receipt.room_number || details.room || 'N/A'} ({receipt.bed_number || details.bed || 'N/A'})
              </div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Payment Month / Type:</span>
              <div className="font-bold text-emerald-700">
                {receipt.receipt_type === 'SECURITY_DEPOSIT' ? 'Security Deposit' : `Rent (${details.monthYear || 'Monthly'})`}
              </div>
            </div>
          </div>

          {/* Financial Breakdown Table */}
          <table className="w-full text-left text-xs mb-6 border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                <th className="p-2.5 rounded-l">Description</th>
                <th className="p-2.5">Date</th>
                <th className="p-2.5">Payment Mode</th>
                <th className="p-2.5">Ref / Trans ID</th>
                <th className="p-2.5 text-right rounded-r">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              <tr>
                <td className="p-2.5 font-bold">
                  {receipt.receipt_type === 'SECURITY_DEPOSIT' ? 'Hostel Security Deposit' : `Hostel Monthly Rent Collection (${details.monthYear || ''})`}
                </td>
                <td className="p-2.5">{receipt.date}</td>
                <td className="p-2.5 font-semibold text-blue-900">{receipt.payment_mode}</td>
                <td className="p-2.5 font-mono text-[11px]">{receipt.transaction_id || 'CASH-REF'}</td>
                <td className="p-2.5 text-right font-black text-sm text-slate-900">₹{receipt.amount.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          {/* Total Amount Box */}
          <div className="flex items-center justify-between p-4 bg-blue-50 border-2 border-blue-900/20 rounded-xl mb-8">
            <div>
              <div className="text-xs text-blue-900 font-bold uppercase tracking-wider">Total Received</div>
              <div className="text-[11px] text-slate-500 font-medium capitalize">
                Amount in Words: (Rupees {receipt.amount.toLocaleString()} Only)
              </div>
            </div>
            <div className="text-2xl font-black text-blue-950">
              ₹{receipt.amount.toLocaleString()}
            </div>
          </div>

          {/* Footer Signatures & Stamp */}
          <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs">
            <div>
              <div className="flex items-center gap-1.5 text-emerald-700 font-bold mb-1">
                <CheckCircle className="w-4 h-4" /> System Verified Receipt
              </div>
              <p className="text-[10px] text-slate-400">Computer generated receipt. Valid with stamp/signature.</p>
            </div>

            <div className="text-center">
              <div className="w-36 border-b-2 border-slate-900 mb-1"></div>
              <div className="font-bold text-slate-900">Authorized Signatory</div>
              <div className="text-[10px] text-slate-500">Dev Niwas Boys Hostel, Indore</div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end space-x-3 no-print">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-200 transition"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-md shadow-blue-600/30 flex items-center gap-2 transition"
          >
            <Printer className="w-4 h-4" /> Print / Download PDF
          </button>
        </div>
      </div>
    </Modal>
  );
};
