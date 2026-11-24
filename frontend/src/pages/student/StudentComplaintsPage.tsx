import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Complaint } from '../../types';
import { Modal } from '../../components/Modal';
import { MessageSquareWarning, Plus, Send, Clock } from 'lucide-react';

export const StudentComplaintsPage: React.FC = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showModal, setShowModal] = useState<boolean>(false);

  // Submit Form
  const [category, setCategory] = useState<string>('Room');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Selected Complaint for detail & conversation
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [replyMessage, setReplyMessage] = useState<string>('');

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const res = await api.get('/complaints');
      setComplaints(res.data.complaints || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/complaints', { category, subject, description });
      setShowModal(false);
      setSubject('');
      setDescription('');
      fetchComplaints();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to submit complaint');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !replyMessage.trim()) return;

    try {
      await api.put(`/complaints/${selectedComplaint.id}`, { replyMessage });
      setReplyMessage('');
      fetchComplaints();
      const updated = await api.get('/complaints');
      const fresh = updated.data.complaints?.find((c: any) => c.id === selectedComplaint.id);
      if (fresh) setSelectedComplaint(fresh);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send reply');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <MessageSquareWarning className="w-6 h-6 text-amber-600" /> Hostel Complaint Box
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Report maintenance issues, electrical faults, water problems, cleaning or WiFi issues directly to warden & management
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-600/30 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" /> Register Complaint
        </button>
      </div>

      {/* Complaints List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="p-8 text-center text-slate-400 col-span-2">Loading your complaints...</div>
        ) : complaints.length === 0 ? (
          <div className="p-8 text-center text-slate-400 col-span-2 bg-white rounded-2xl border">
            No complaints registered.
          </div>
        ) : (
          complaints.map((cmp) => (
            <div
              key={cmp.id}
              onClick={() => setSelectedComplaint(cmp)}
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

              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Submitted: {new Date(cmp.created_at).toLocaleDateString()}</span>
                <span className="text-blue-600 font-bold">View Conversation &gt;</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Submit Complaint Modal */}
      {showModal && (
        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Register New Complaint" maxWidth="md">
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Complaint Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                <option value="Room">Room Issue</option>
                <option value="Electricity">Electricity / Light / Fan</option>
                <option value="Water">Water Supply / RO</option>
                <option value="Cleaning">Cleaning & Housekeeping</option>
                <option value="Food">Food / Mess</option>
                <option value="WiFi">Wi-Fi & Internet</option>
                <option value="Maintenance">Plumbing / Maintenance</option>
                <option value="Other">Other Concern</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Fan in Room G1 not working"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Detailed Description *</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue clearly..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="pt-2 flex justify-end space-x-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl shadow-md">
                {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Complaint Detail & Conversation Modal */}
      {selectedComplaint && (
        <Modal
          isOpen={!!selectedComplaint}
          onClose={() => setSelectedComplaint(null)}
          title={`Complaint: ${selectedComplaint.subject}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-2xl border space-y-1">
              <div className="flex justify-between font-bold">
                <span className="text-blue-900">Category: {selectedComplaint.category}</span>
                <span className="text-amber-700">Status: {selectedComplaint.status}</span>
              </div>
              <p className="text-slate-800 font-medium pt-1">{selectedComplaint.description}</p>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-900">Admin Replies & Message Thread</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto p-3 bg-slate-100/60 rounded-xl">
                {selectedComplaint.replies?.length === 0 ? (
                  <p className="text-slate-400 text-center py-2">No replies yet. Warden will review your complaint shortly.</p>
                ) : (
                  selectedComplaint.replies?.map((rp: any) => (
                    <div
                      key={rp.id}
                      className={`p-2.5 rounded-xl text-xs max-w-[85%] ${
                        rp.sender_role === 'ADMIN' ? 'bg-blue-600 text-white font-medium' : 'bg-white text-slate-800 border ml-auto'
                      }`}
                    >
                      <div className="font-bold text-[10px] opacity-80 mb-0.5">{rp.sender_role}</div>
                      <div>{rp.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleSendReply} className="flex gap-2">
              <input
                type="text"
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Type your message reply..."
                className="flex-1 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold rounded-xl flex items-center gap-1">
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
