import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Student } from '../../types';
import { User, ShieldCheck } from 'lucide-react';

export const StudentProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (user?.studentId) {
      api.get(`/students/${user.studentId}`)
        .then(res => setStudent(res.data.student))
        .catch(err => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [user]);

  if (loading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading student profile...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center space-x-4 pb-4 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-black text-2xl flex items-center justify-center">
            {student.photo_url ? (
              <img src={student.photo_url} alt={student.name} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              student.name.substring(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">{student.name}</h1>
            <p className="text-xs text-blue-700 font-bold">Personal Code: {student.personal_code}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Father's Name</span>
            <span className="font-bold text-slate-900 text-sm">{student.father_name}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Student Mobile Number</span>
            <span className="font-bold text-slate-900 text-sm">{student.student_mobile}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Father's Mobile Number</span>
            <span className="font-bold text-slate-900 text-sm">{student.father_mobile}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Date of Birth</span>
            <span className="font-bold text-slate-900 text-sm">{student.dob}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Admission / Entry Date</span>
            <span className="font-bold text-slate-900 text-sm">{student.entry_date}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border">
            <span className="text-slate-500 block font-medium">Allocated Campus & Room</span>
            <span className="font-bold text-blue-900 text-sm">
              {student.campus_name || 'Campus 1'} - Room {student.room_number || 'N/A'} ({student.bed_number})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
