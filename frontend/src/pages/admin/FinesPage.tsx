import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Fine, Student } from '../../types';
import { Modal } from '../../components/Modal';
import { DollarSign, Plus, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

export const FinesPage: React.FC = () => {
  const [fines, setFines] = useState<Fine[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showModal, setShowModal] = useState<boolean>(false);

  // Form State
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [reason, setReason] = useState<string>('Late Gate Entry');
  const [fineType, setFineType] = useState<string>('Discipline');
  const [amount, setAmount] = useState<number>(200);
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [fRes, stRes] = await Promise.all([
        api.get('/fees/fines'),
        api.get('/students?status=ACTIVE')
      ]);
      setFines(fRes.data.fines || []);
      setStudents(stRes.data.students || []);
      if (stRes.data.students?.length > 0) setSelectedStudentId(String(stRes.data.students[0].id));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateFine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;

    try {
      await api.post('/fees/fines', {
        studentId: parseInt(selectedStudentId),
        reason,
        fineType,
        amount,
        date,
        dueDate,
        notes
      });
      setShowModal(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to issue fine');
    }
  };

  const handleUpdateStatus = async (fineId: number, newStatus: string) => {
    try {
      await api.put(`/fees/fines/${fineId}/status`, { status: newStatus });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-6 h-6 text-amber-600" /> Disciplinary Fines Desk
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Issue fines for late gate entry, property damage or rule violations. Fines automatically update outstanding student balance
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-600/30 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" /> Issue Fine
        </button>
      </div>

      {/* Fines Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
              <th className="p-3">Student</th>
              <th className="p-3">Reason & Type</th>
              <th className="p-3">Issue Date</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">Loading fine records...</td>
              </tr>
            ) : fines.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">No fines issued yet.</td>
              </tr>
            ) : (
              fines.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50 transition">
                  <td className="p-3 font-bold text-slate-900">
                    {f.student_name} <span className="font-mono text-blue-700 text-[11px]">({f.personal_code})</span>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{f.reason}</div>
                    <div className="text-[11px] text-slate-500">{f.fine_type}</div>
                  </td>
                  <td className="p-3 text-slate-600">{f.date}</td>
                  <td className="p-3 font-black text-rose-600">₹{f.amount.toLocaleString()}</td>
                  <td className="p-3">
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                      f.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                      f.status === 'WAIVED' ? 'bg-slate-200 text-slate-600' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    {f.status === 'UNPAID' && (
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => handleUpdateStatus(f.id, 'PAID')}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold hover:bg-emerald-500"
                        >
                          Mark Paid
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(f.id, 'WAIVED')}
                          className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded text-[11px] font-bold hover:bg-slate-300"
                        >
                          Waive
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Issue Fine Modal */}
      {showModal && (
        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Issue Student Fine" maxWidth="md">
          <form onSubmit={handleCreateFine} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Student *</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.personal_code}) - Room {s.room_number || 'N/A'}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fine Reason *</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Late Night Gate Entry"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Fine Type</label>
                <select
                  value={fineType}
                  onChange={(e) => setFineType(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Discipline">Disciplinary Action</option>
                  <option value="Damage">Property Damage</option>
                  <option value="Late Rent">Late Rent Fee</option>
                  <option value="General">General Fine</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fine Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value))}
                  className="w-full p-2.5 bg-rose-50 border border-rose-300 text-rose-950 font-black rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Issue Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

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
                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl shadow-md"
              >
                Issue Fine
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
