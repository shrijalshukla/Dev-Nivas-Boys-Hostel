import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Notice, Poll } from '../../types';
import { Modal } from '../../components/Modal';
import { Megaphone, Vote, Plus, Edit2, Trash2, CheckCircle2 } from 'lucide-react';

export const NoticesPollsPage: React.FC = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals
  const [showNoticeModal, setShowNoticeModal] = useState<boolean>(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [showPollModal, setShowPollModal] = useState<boolean>(false);

  // Notice Form State
  const [noticeTitle, setNoticeTitle] = useState<string>('');
  const [noticeDesc, setNoticeDesc] = useState<string>('');
  const [noticePriority, setNoticePriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');
  const [noticeDate, setNoticeDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Poll Form State
  const [pollQuestion, setPollQuestion] = useState<string>('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [nRes, pRes] = await Promise.all([
        api.get('/notices'),
        api.get('/polls')
      ]);
      setNotices(nRes.data.notices || []);
      setPolls(pRes.data.polls || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenNoticeAdd = () => {
    setEditingNotice(null);
    setNoticeTitle('');
    setNoticeDesc('');
    setNoticePriority('Normal');
    setNoticeDate(new Date().toISOString().split('T')[0]);
    setShowNoticeModal(true);
  };

  const handleOpenNoticeEdit = (nt: Notice) => {
    setEditingNotice(nt);
    setNoticeTitle(nt.title);
    setNoticeDesc(nt.description);
    setNoticePriority(nt.priority);
    setNoticeDate(nt.date);
    setShowNoticeModal(true);
  };

  const handleNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingNotice) {
        await api.put(`/notices/${editingNotice.id}`, {
          title: noticeTitle,
          description: noticeDesc,
          priority: noticePriority,
          date: noticeDate,
          isPublished: 1
        });
      } else {
        await api.post('/notices', {
          title: noticeTitle,
          description: noticeDesc,
          priority: noticePriority,
          date: noticeDate,
          isPublished: 1
        });
      }
      setShowNoticeModal(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save notice');
    }
  };

  const handleDeleteNotice = async (id: number) => {
    if (!window.confirm('Delete this notice?')) return;
    try {
      await api.delete(`/notices/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete notice');
    }
  };

  const handlePollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOpts = pollOptions.filter(o => o.trim() !== '');
    if (cleanOpts.length < 2) {
      alert('Please enter at least 2 poll options.');
      return;
    }

    try {
      await api.post('/polls', {
        question: pollQuestion,
        options: cleanOpts
      });
      setShowPollModal(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create poll');
    }
  };

  const handleDeletePoll = async (id: number) => {
    if (!window.confirm('Delete this poll?')) return;
    try {
      await api.delete(`/polls/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete poll');
    }
  };

  return (
    <div className="space-y-8">
      {/* SECTION 1: NOTICES */}
      <div className="space-y-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-purple-600" /> Official Notice Board Manager
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Publish announcements, emergency alerts, mess menus & maintenance timing updates to residents
            </p>
          </div>

          <button
            onClick={handleOpenNoticeAdd}
            className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" /> Create Notice
          </button>
        </div>

        {/* Notices Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {notices.map((nt) => (
            <div key={nt.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                    nt.priority === 'Urgent' ? 'bg-rose-100 text-rose-800' :
                    nt.priority === 'Important' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {nt.priority} Priority
                  </span>
                  <span className="text-[11px] text-slate-400 font-semibold">{nt.date}</span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-base mb-1">{nt.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{nt.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button onClick={() => handleOpenNoticeEdit(nt)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => handleDeleteNotice(nt.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: POLLS */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <Vote className="w-6 h-6 text-blue-600" /> Resident Voting Polls
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Gather real student feedback on mess timings, facilities and hostel events
            </p>
          </div>

          <button
            onClick={() => setShowPollModal(true)}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" /> Create New Poll
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {polls.map((poll) => (
            <div key={poll.id} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base mb-1">{poll.question}</h3>
                  <div className="text-xs text-slate-400 font-semibold">{poll.totalVotes} Total Student Votes</div>
                </div>
                <button onClick={() => handleDeletePoll(poll.id)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                {poll.options?.map((opt) => (
                  <div key={opt.id} className="space-y-1">
                    <div className="flex justify-between font-bold text-slate-700">
                      <span>{opt.option_text}</span>
                      <span>{opt.votes} votes ({opt.percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${opt.percentage}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notice Modal */}
      {showNoticeModal && (
        <Modal isOpen={showNoticeModal} onClose={() => setShowNoticeModal(false)} title={editingNotice ? 'Edit Notice' : 'Create New Notice'} maxWidth="md">
          <form onSubmit={handleNoticeSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Notice Title *</label>
              <input
                type="text"
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g. Mess Menu Change Discussion"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Priority Level *</label>
                <select
                  value={noticePriority}
                  onChange={(e) => setNoticePriority(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Normal">Normal</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Publish Date *</label>
                <input
                  type="date"
                  required
                  value={noticeDate}
                  onChange={(e) => setNoticeDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Description / Content *</label>
              <textarea
                required
                rows={4}
                value={noticeDesc}
                onChange={(e) => setNoticeDesc(e.target.value)}
                placeholder="Full notice message..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="pt-2 flex justify-end space-x-2">
              <button type="button" onClick={() => setShowNoticeModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 bg-purple-600 text-white font-bold rounded-xl shadow-md">
                Publish Notice
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Poll Modal */}
      {showPollModal && (
        <Modal isOpen={showPollModal} onClose={() => setShowPollModal(false)} title="Create Student Poll" maxWidth="md">
          <form onSubmit={handlePollSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Poll Question *</label>
              <input
                type="text"
                required
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="e.g. Should Sunday dinner timing be extended to 10:30 PM?"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-slate-700">Poll Options *</label>
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  required
                  value={opt}
                  onChange={(e) => {
                    const newOpts = [...pollOptions];
                    newOpts[idx] = e.target.value;
                    setPollOptions(newOpts);
                  }}
                  placeholder={`Option ${idx + 1}`}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              ))}
              <button
                type="button"
                onClick={() => setPollOptions([...pollOptions, ''])}
                className="text-xs text-blue-600 font-bold hover:underline"
              >
                + Add Another Option
              </button>
            </div>

            <div className="pt-2 flex justify-end space-x-2">
              <button type="button" onClick={() => setShowPollModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-md">
                Create & Publish Poll
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
