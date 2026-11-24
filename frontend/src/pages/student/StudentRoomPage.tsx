import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Student, RoomHistory } from '../../types';
import { BedDouble, Users, Building2, ShieldCheck } from 'lucide-react';

export const StudentRoomPage: React.FC = () => {
  const { user } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [roommates, setRoommates] = useState<any[]>([]);
  const [roomHistories, setRoomHistories] = useState<RoomHistory[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (user?.studentId) {
      Promise.all([
        api.get(`/students/${user.studentId}`),
        api.get(`/students/${user.studentId}/roommates`)
      ])
        .then(([sRes, rmRes]) => {
          setStudent(sRes.data.student);
          setRoomHistories(sRes.data.roomHistories || []);
          setRoommates(rmRes.data.roommates || []);
        })
        .catch(err => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [user]);

  if (loading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading room details...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Current Room Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center space-x-3 pb-3 border-b border-slate-100">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl">
            <BedDouble className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">MY CURRENT ROOM</h1>
            <p className="text-xs text-slate-500 font-medium">
              {student.campus_name || 'Campus 1'} • {student.floor_name} • Room {student.room_number} ({student.bed_number})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-2xl border">
            <span className="text-slate-500 font-medium block">Allocated Bed</span>
            <span className="font-extrabold text-blue-900 text-base">{student.bed_number}</span>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border">
            <span className="text-slate-500 font-medium block">Monthly Rent Rate</span>
            <span className="font-extrabold text-slate-900 text-base">₹{student.monthly_rent?.toLocaleString()}/mo</span>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border">
            <span className="text-slate-500 font-medium block">Entry Date</span>
            <span className="font-extrabold text-slate-900 text-base">{student.entry_date}</span>
          </div>
        </div>
      </div>

      {/* Roommates Card (Privacy Enforced - NO Financial/Father Mobile/Aadhaar) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" /> Current Roommates
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {roommates.length === 0 ? (
            <p className="text-slate-400 text-xs text-center py-4 col-span-2">No other roommates in this room currently.</p>
          ) : (
            roommates.map((rm) => (
              <div key={rm.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-4">
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">
                  {rm.name.substring(0, 2).toUpperCase()}
                </div>
                <div className="text-xs">
                  <div className="font-bold text-slate-900 text-sm">{rm.name}</div>
                  <div className="text-slate-500 font-medium">Bed: <strong className="text-blue-900">{rm.bed_number}</strong></div>
                  <div className="text-slate-500">Mobile: <strong>{rm.student_mobile}</strong></div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Room Allocation History */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-purple-600" /> My Room History
        </h2>

        <div className="space-y-3 text-xs">
          {roomHistories.map((rh) => (
            <div key={rh.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900">{rh.campus_name} - Room {rh.room_number} ({rh.bed_number})</div>
                <div className="text-slate-500">{rh.floor_name} • {rh.reason || 'Allocation'}</div>
              </div>
              <div className="text-right font-semibold text-slate-600">
                <div>From: {rh.start_date}</div>
                <div>To: {rh.end_date || 'Present'}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
