import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Complaint } from '../../types';
import { Modal } from '../../components/Modal';
import { MessageSquareWarning, Search, Filter, Send, CheckCircle2 } from 'lucide-react';

export const ComplaintsPage: React.FC = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [newStatus, setNewStatus] = useState<string>('IN PROGRESS');
  const [replyText, setReplyText] = useState<string>('');
  const [adminNote, setAdminNote] = useState<string>('');

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const res = await api.get('/complaints', {
        params: { status: statusFilter, category: categoryFilter }
      });
      setComplaints(res.data.complaints || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [statusFilter, categoryFilter]);

  const handleOpenDetail = (cmp: Complaint) => {
    setSelectedComplaint(cmp);
    setNewStatus(cmp.status);
    setAdminNote(cmp.admin_note || '');
    setReplyText('');
  };

  const handleUpdateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    try {
      await api.put(`/complaints/${selectedComplaint.id}`, {
        status: newStatus,
        replyMessage: replyText,
        adminNote
      });
      setSelectedComplaint(null);
      fetchComplaints();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update complaint');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <MessageSquareWarning className="w-6 h-6 text-amber-600" /> Student Complaint Resolution Desk
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Review room maintenance issues, electrical, water, WiFi and cleaning complaints, reply and track resolution status
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">SUBMITTED</option>
            <option value="IN REVIEW">IN REVIEW</option>
            <option value="IN PROGRESS">IN PROGRESS</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
          >
            <option value="">All Categories</option>
            <option value="Room">Room</option>
            <option value="Electricity">Electricity</option>
            <option value="Water">Water</option>
            <option value="Cleaning">Cleaning</option>
            <option value="Food">Food</option>
            <option value="WiFi">WiFi</option>
            <option value="Maintenance">Maintenance</option>
          </select>
        </div>
      </div>

      {/* Complaints List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="p-8 text-center text-slate-400 col-span-2">Loading complaints...</div>
        ) : complaints.length === 0 ? (
          <div className="p-8 text-center text-slate-400 col-span-2 bg-white rounded-2xl border border-slate-200">
            No complaints found.
          </div>
        ) : (
          complaints.map((cmp) => (
            <div
              key={cmp.id}
              onClick={() => handleOpenDetail(cmp)}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase bg-blue-100 text-blue-900">
                  {cmp.category}
                </span>
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                  cmp.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' :
                  cmp.status === 'IN PROGRESS' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
                }`}>
                  {cmp.status}
                </span>
              </div>

              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">{cmp.subject}</h3>
                <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{cmp.description}</p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>By <strong>{cmp.student_name}</strong> (Room {cmp.room_number || 'N/A'})</span>
                <span>{new Date(cmp.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Detail & Reply Modal */}
      {selectedComplaint && (
        <Modal
          isOpen={!!selectedComplaint}
          onClose={() => setSelectedComplaint(null)}
          title={`Complaint: ${selectedComplaint.subject}`}
          maxWidth="lg"
        >
          <form onSubmit={handleUpdateComplaint} className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between font-bold">
                <span className="text-blue-900">{selectedComplaint.student_name} ({selectedComplaint.personal_code})</span>
                <span className="text-slate-500">Room {selectedComplaint.room_number || 'N/A'}</span>
              </div>
              <p className="text-slate-800 leading-relaxed font-medium">{selectedComplaint.description}</p>
            </div>

            {/* Replies Thread */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900">Conversation History</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto p-2 bg-slate-100/60 rounded-xl">
                {selectedComplaint.replies?.length === 0 ? (
                  <p className="text-slate-400 text-center py-2">No replies yet.</p>
                ) : (
                  selectedComplaint.replies?.map((rp: any) => (
                    <div
                      key={rp.id}
                      className={`p-2.5 rounded-xl text-xs max-w-[85%] ${
                        rp.sender_role === 'ADMIN' ? 'bg-blue-600 text-white ml-auto text-right' : 'bg-white text-slate-800 border'
                      }`}
                    >
                      <div className="font-bold text-[10px] opacity-80 mb-0.5">{rp.sender_role}</div>
                      <div>{rp.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Change Status */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Update Status *</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="IN REVIEW">IN REVIEW</option>
                <option value="IN PROGRESS">IN PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Add Reply to Student</label>
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type response message..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="pt-2 flex justify-end space-x-2">
              <button type="button" onClick={() => setSelectedComplaint(null)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-md flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" /> Send Reply & Update Status
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
