import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Expense } from '../../types';
import { Modal } from '../../components/Modal';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { Wallet, Plus, Edit2, Trash2, Sparkles } from 'lucide-react';

export const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalExpense, setTotalExpense] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  // Modal
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // Delete confirmation
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Form State
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<string>('Electricity');
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<string>('Bank Transfer');
  const [vendor, setVendor] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [campusId, setCampusId] = useState<string>('');
  const [expenseType, setExpenseType] = useState<string>('OPERATING');
  const [itemName, setItemName] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [unit, setUnit] = useState<string>('kg');
  const [analyzePrice, setAnalyzePrice] = useState<boolean>(true);
  const [marketResult, setMarketResult] = useState<any>(null);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/expenses');
      setExpenses(res.data.expenses || []);
      setTotalExpense(res.data.totalExpense || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleOpenAdd = () => {
    setEditingExpense(null);
    setDate(new Date().toISOString().split('T')[0]);
    setCategory('Electricity');
    setDescription('');
    setAmount(0);
    setPaymentMode('Bank Transfer');
    setVendor('');
    setNotes('');
    setCampusId('');
    setExpenseType('OPERATING');
    setItemName('');
    setQuantity('');
    setUnit('kg');
    setAnalyzePrice(true);
    setShowModal(true);
  };

  const handleOpenEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setDate(exp.date);
    setCategory(exp.category);
    setDescription(exp.description);
    setAmount(exp.amount);
    setPaymentMode(exp.payment_mode);
    setVendor(exp.vendor || '');
    setNotes(exp.notes || '');
    setCampusId(exp.campus_id ? String(exp.campus_id) : '');
    setExpenseType(exp.expense_type || 'OPERATING');
    setItemName(exp.item_name || '');
    setQuantity(exp.quantity ? String(exp.quantity) : '');
    setUnit(exp.unit || 'kg');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        date,
        category,
        description,
        amount,
        paymentMode,
        vendor,
        notes,
        campusId: campusId ? parseInt(campusId) : null,
        expenseType,
        itemName: itemName || undefined,
        quantity: quantity ? parseFloat(quantity) : undefined,
        unit: quantity ? unit : undefined,
        analyzePrice: !editingExpense && analyzePrice && Boolean(itemName || description)
      };
      if (editingExpense) {
        await api.put(`/expenses/${editingExpense.id}`, payload);
      } else {
        const res = await api.post('/expenses', payload);
        if (res.data.marketAnalysis) {
          setMarketResult(res.data.marketAnalysis);
        }
      }
      setShowModal(false);
      fetchExpenses();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save expense');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/expenses/${deleteId}`);
      setDeleteId(null);
      fetchExpenses();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete expense');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-rose-600" /> Operational Expense Manager
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Track utility bills, maintenance, repairs, food mess expenses, and staff operational costs
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" /> Add New Expense
        </button>
      </div>

      <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Recorded Expenses</div>
          <div className="text-3xl font-black text-rose-400">₹{totalExpense.toLocaleString()}</div>
        </div>
      </div>

      {marketResult && (
        <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-black text-indigo-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" /> AI Market Price Check: {marketResult.itemName} ({marketResult.status})
            </div>
            <div className="text-indigo-800 mt-1">
              Paid: ₹{marketResult.totalAmount?.toLocaleString()} •{' '}
              {marketResult.estimatedMarketTotal !== null
                ? `Est. Market: ₹${marketResult.estimatedMarketTotal.toLocaleString()} • `
                : ''}
              {marketResult.analysisNotes}
            </div>
          </div>
          <button
            onClick={() => setMarketResult(null)}
            className="px-3 py-1 bg-white border border-indigo-200 rounded-lg font-bold text-indigo-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
              <th className="p-3">Date</th>
              <th className="p-3">Category</th>
              <th className="p-3">Campus / Type</th>
              <th className="p-3">Description</th>
              <th className="p-3">Vendor / Recipient</th>
              <th className="p-3">Mode</th>
              <th className="p-3">Amount</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">Loading expense records...</td>
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">No expenses recorded yet.</td>
              </tr>
            ) : (
              expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50 transition">
                  <td className="p-3 font-semibold">{exp.date}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                      {exp.category}
                    </span>
                  </td>
                  <td className="p-3 text-[11px] text-slate-600">
                    <div>{exp.campus_name || 'Combined'}</div>
                    <div className="text-[10px] text-slate-400 font-semibold">{exp.expense_type || 'OPERATING'}</div>
                  </td>
                  <td className="p-3 font-medium">{exp.description}</td>
                  <td className="p-3 text-slate-600">{exp.vendor || 'N/A'}</td>
                  <td className="p-3">{exp.payment_mode}</td>
                  <td className="p-3 font-black text-rose-600">₹{exp.amount.toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end space-x-1">
                      <button
                        onClick={() => handleOpenEdit(exp)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteId(exp.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Expense Modal */}
      {showModal && (
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingExpense ? 'Edit Expense' : 'Add New Operational Expense'}
          maxWidth="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Food">Food & Groceries</option>
                  <option value="Electricity">Electricity Bill</option>
                  <option value="Water">Water Supply</option>
                  <option value="Gas">Gas / Fuel</option>
                  <option value="WiFi">Internet / Wi-Fi</option>
                  <option value="Salaries">Staff Salary</option>
                  <option value="Cleaning">Cleaning & Housekeeping</option>
                  <option value="Maintenance">Repairs & Maintenance</option>
                  <option value="Property Rent">Property Rent</option>
                  <option value="Admin">Administrative Expenses</option>
                  <option value="Other">Other Miscellaneous</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Campus Allocation</label>
                <select
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="">Combined / Shared</option>
                  <option value="1">Campus 1</option>
                  <option value="2">Campus 2</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Expense Type</label>
                <select
                  value={expenseType}
                  onChange={(e) => setExpenseType(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="OPERATING">Operating (Regular)</option>
                  <option value="RECURRING">Recurring Monthly</option>
                  <option value="ONE_TIME">One-Time</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Description *</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Monthly Electricity Bill MPPKVVCL"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value))}
                  className="w-full p-2.5 bg-rose-50 border border-rose-300 text-rose-950 font-black rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode *</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI / GPay</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Vendor / Person Paid To</label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. MPPKVVCL Online / Aquaguard Service"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 bg-indigo-50/70 p-3 rounded-xl border border-indigo-100">
              <div>
                <label className="block font-bold text-indigo-900 mb-1">Item Name (AI Check)</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Rice"
                  className="w-full p-2 bg-white border border-indigo-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-indigo-900 mb-1">Quantity</label>
                <input
                  type="number"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 25"
                  className="w-full p-2 bg-white border border-indigo-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-indigo-900 mb-1">Unit</label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full p-2 bg-white border border-indigo-200 rounded-lg font-bold">
                  <option value="kg">kg</option>
                  <option value="litre">litre</option>
                  <option value="packet">packet</option>
                  <option value="piece">piece</option>
                  <option value="unit">unit</option>
                </select>
              </div>
            </div>

            {!editingExpense && (
              <label className="flex items-center gap-2 text-xs font-bold text-indigo-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={analyzePrice}
                  onChange={(e) => setAnalyzePrice(e.target.checked)}
                />
                Automatically compare price with AI Market Intelligence
              </label>
            )}

            <div className="pt-2 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-md"
              >
                Save Expense
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <ConfirmationModal
          isOpen={!!deleteId}
          onClose={() => setDeleteId(null)}
          onConfirm={handleDelete}
          title="Delete Expense Record"
          message="Are you sure you want to delete this expense record from the database?"
        />
      )}
    </div>
  );
};
