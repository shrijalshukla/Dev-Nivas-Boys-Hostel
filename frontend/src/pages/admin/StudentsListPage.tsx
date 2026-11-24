import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Student } from '../../types';
import { RoomChangeModal } from './RoomChangeModal';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import {
  Users,
  Search,
  Filter,
  Plus,
  Eye,
  Edit,
  ArrowRightLeft,
  DollarSign,
  LogOut,
  FileText,
  KeyRound,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const StudentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [search, setSearch] = useState<string>('');
  const [campusFilter, setCampusFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE');
  const [paymentFilter, setPaymentFilter] = useState<string>('');

  // Selected Student for Modals
  const [selectedStudentForRoomChange, setSelectedStudentForRoomChange] = useState<Student | null>(null);
  const [studentToCheckout, setStudentToCheckout] = useState<Student | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await api.get('/students', {
        params: {
          search,
          campus: campusFilter,
          status: statusFilter,
          paymentStatus: paymentFilter
        }
      });
      setStudents(res.data.students || []);
    } catch (err) {
      console.error('Failed to load student list', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [search, campusFilter, statusFilter, paymentFilter]);

  const handleCheckout = async () => {
    if (!studentToCheckout) return;
    setIsCheckingOut(true);
    try {
      await api.post(`/students/${studentToCheckout.id}/checkout`);
      setStudentToCheckout(null);
      fetchStudents();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to checkout student');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleResetCode = async (studentId: number, name: string) => {
    if (!window.confirm(`Reset personal login code for ${name}?`)) return;
    try {
      const res = await api.post(`/students/${studentId}/reset-code`);
      alert(`New Personal Login Code for ${name}: ${res.data.personalCode}`);
      fetchStudents();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to reset code');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" /> Student Resident Directory
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Search, filter, allocate rooms, record payments, issue receipts and checkout residents
          </p>
        </div>

        <button
          onClick={() => navigate('/admin/students/add')}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" /> Add New Student
        </button>
      </div>

      {/* Filter Controls Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Search */}
        <div className="relative col-span-1 sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, mobile, code, room..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Campus Filter */}
        <select
          value={campusFilter}
          onChange={(e) => setCampusFilter(e.target.value)}
          className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">All Campuses</option>
          <option value="Campus 1">Campus 1</option>
          <option value="Campus 2">Campus 2</option>
        </select>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active Students</option>
          <option value="INACTIVE">Checked Out / Inactive</option>
        </select>

        {/* Payment Filter */}
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">All Payment Statuses</option>
          <option value="PAID">Fully Paid</option>
          <option value="PENDING">Pending Fees / Fines</option>
        </select>
      </div>

      {/* Student Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                <th className="p-3">Student & Code</th>
                <th className="p-3">Father & Contact</th>
                <th className="p-3">Allocation (Room/Bed)</th>
                <th className="p-3">Monthly Rent</th>
                <th className="p-3">Pending Rent</th>
                <th className="p-3">Fines</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">Loading student records...</td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">No students match your filter criteria.</td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50 transition">
                    {/* Student & Code */}
                    <td className="p-3">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                          {st.photo_url ? (
                            <img src={st.photo_url} alt={st.name} className="w-full h-full rounded-full object-cover" />
                          ) : (
                            st.name.substring(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{st.name}</div>
                          <div className="text-[11px] font-mono font-bold text-blue-700 flex items-center gap-1">
                            {st.personal_code}
                            <button
                              onClick={() => handleResetCode(st.id, st.name)}
                              title="Reset Code"
                              className="text-slate-400 hover:text-blue-600"
                            >
                              <KeyRound className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Father & Contact */}
                    <td className="p-3">
                      <div className="font-medium text-slate-900">{st.student_mobile}</div>
                      <div className="text-[11px] text-slate-500">Father: {st.father_name} ({st.father_mobile})</div>
                    </td>

                    {/* Room & Bed */}
                    <td className="p-3">
                      {st.status === 'ACTIVE' && st.room_number ? (
                        <div>
                          <span className="font-bold text-slate-900">
                            {st.campus_name || 'Campus 1'} - Room {st.room_number}
                          </span>
                          <div className="text-[11px] text-slate-500">{st.floor_name} • {st.bed_number}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No Room Allocated</span>
                      )}
                    </td>

                    {/* Rent */}
                    <td className="p-3 font-bold text-slate-900">
                      ₹{st.monthly_rent?.toLocaleString()}
                    </td>

                    {/* Pending Rent */}
                    <td className="p-3 font-bold">
                      {st.pending_rent && st.pending_rent > 0 ? (
                        <span className="text-rose-600">₹{st.pending_rent.toLocaleString()}</span>
                      ) : (
                        <span className="text-emerald-600">Clear</span>
                      )}
                    </td>

                    {/* Pending Fines */}
                    <td className="p-3 font-bold">
                      {st.pending_fines && st.pending_fines > 0 ? (
                        <span className="text-amber-600">₹{st.pending_fines.toLocaleString()}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="p-3">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                        st.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {st.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <button
                          onClick={() => navigate(`/admin/students/${st.id}`)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {st.status === 'ACTIVE' && (
                          <>
                            <button
                              onClick={() => setSelectedStudentForRoomChange(st)}
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Change Room"
                            >
                              <ArrowRightLeft className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => navigate(`/admin/rent-fees?studentId=${st.id}`)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                              title="Collect Rent"
                            >
                              <DollarSign className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => setStudentToCheckout(st)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Checkout Student"
                            >
                              <LogOut className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Room Change Modal */}
      {selectedStudentForRoomChange && (
        <RoomChangeModal
          isOpen={!!selectedStudentForRoomChange}
          onClose={() => setSelectedStudentForRoomChange(null)}
          student={selectedStudentForRoomChange}
          onSuccess={() => {
            setSelectedStudentForRoomChange(null);
            fetchStudents();
          }}
        />
      )}

      {/* Checkout Confirmation Modal */}
      {studentToCheckout && (
        <ConfirmationModal
          isOpen={!!studentToCheckout}
          onClose={() => setStudentToCheckout(null)}
          onConfirm={handleCheckout}
          title={`Checkout ${studentToCheckout.name}`}
          message={`Are you sure you want to checkout ${studentToCheckout.name}? This will free bed ${studentToCheckout.bed_number || ''}, mark student as INACTIVE, but retain all financial & receipt history in the database.`}
          confirmText="Confirm Checkout"
          isLoading={isCheckingOut}
        />
      )}
    </div>
  );
};
