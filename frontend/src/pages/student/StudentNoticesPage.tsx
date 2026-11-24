import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Notice } from '../../types';
import { Megaphone } from 'lucide-react';

export const StudentNoticesPage: React.FC = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    api.get('/notices')
      .then(res => setNotices(res.data.notices || []))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <Megaphone className="w-6 h-6 text-purple-600" /> Official Hostel Notice Board
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Official announcements, mess menu updates, timing rules, and emergency notices from Dev Niwas management
        </p>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading notices...</div>
        ) : notices.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border">No notices published yet.</div>
        ) : (
          notices.map((nt) => (
            <div key={nt.id} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                  nt.priority === 'Urgent' ? 'bg-rose-100 text-rose-800' :
                  nt.priority === 'Important' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                }`}>
                  {nt.priority} Priority
                </span>
                <span className="text-xs text-slate-400 font-semibold">{nt.date}</span>
              </div>
              <h2 className="text-lg font-black text-slate-900">{nt.title}</h2>
              <p className="text-xs text-slate-700 leading-relaxed">{nt.description}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
