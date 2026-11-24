import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Contact2, Users, UserCheck } from 'lucide-react';

export const StudentDirectoryPage: React.FC = () => {
  const [residents, setResidents] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([
      api.get('/students?status=ACTIVE'),
      api.get('/employees')
    ])
      .then(([stRes, empRes]) => {
        setResidents(stRes.data.students || []);
        setEmployees(empRes.data.employees || []);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <Contact2 className="w-6 h-6 text-blue-600" /> Dev Niwas Hostel Contact Directory
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Contact details for hostel wardens, security staff, housekeeping and fellow resident students
        </p>
      </div>

      {/* Staff & Workers Section */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-indigo-600" /> Hostel Staff & Wardens
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {employees.map(emp => (
            <div key={emp.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-4">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">
                {emp.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm">{emp.name}</div>
                <div className="text-blue-900 font-semibold">{emp.role}</div>
                <div className="text-slate-600 font-mono mt-0.5">Mobile: <strong>{emp.mobile}</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resident Students Directory */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-600" /> Resident Students Directory
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {residents.map(st => (
            <div key={st.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                {st.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm">{st.name}</div>
                <div className="text-slate-500 font-medium">
                  {st.campus_name || 'Campus 1'} - Room {st.room_number || 'N/A'}
                </div>
                <div className="text-slate-700 font-mono">Mobile: <strong>{st.student_mobile}</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
