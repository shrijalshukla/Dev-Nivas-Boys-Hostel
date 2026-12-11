import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, UserCheck, Building2, MapPin, Phone } from 'lucide-react';

export const LoginSelectionPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background Glow Overlay */}
      <div className="absolute w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-3xl -top-20 -left-20 pointer-events-none"></div>
      <div className="absolute w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-3xl -bottom-20 -right-20 pointer-events-none"></div>

      <div className="max-w-xl w-full z-10 text-center">
        {/* Logo and Header */}
        <div className="w-28 h-28 mx-auto mb-4 rounded-full bg-white p-1 shadow-2xl shadow-blue-500/30 flex items-center justify-center border-2 border-amber-400">
          <img src="/dev_niwas_logo.png" alt="Dev Niwas Boys Hostel Logo" className="w-full h-full object-contain rounded-full" />
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-1">
          DEV NIWAS BOYS HOSTEL
        </h1>
        <div className="inline-block bg-amber-500/20 text-amber-300 text-xs px-3 py-1 rounded-full font-bold uppercase border border-amber-500/30 mb-3 tracking-widest">
          BY THE BHARADWAJ
        </div>

        <p className="text-blue-400 font-semibold text-sm mb-1 flex items-center justify-center gap-1.5">
          <MapPin className="w-4 h-4" /> Near Ribosome Institute, Bhawarkua, Indore (M.P.)
        </p>
        <p className="text-slate-400 text-xs mb-8 flex items-center justify-center gap-1.5">
          <Phone className="w-3.5 h-3.5" /> Direct Helpline: +91 9039020917
        </p>

        <div className="bg-slate-800/80 backdrop-blur-xl p-8 rounded-3xl border border-slate-700/60 shadow-2xl">
          <h2 className="text-lg font-bold text-slate-200 mb-6 uppercase tracking-wider">
            Select Login Option
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* ADMIN LOGIN */}
            <button
              onClick={() => navigate('/admin-login')}
              className="p-6 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-900 hover:from-blue-600 hover:to-indigo-800 border border-blue-500/30 text-white font-bold text-left transition transform hover:-translate-y-1 shadow-lg shadow-blue-900/40 flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center mb-4 text-blue-300 group-hover:scale-110 transition">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-wide">ADMIN LOGIN</div>
                <div className="text-xs text-blue-200/80 font-medium mt-1">
                  Management, admissions, rent collections & hostel control
                </div>
              </div>
            </button>

            {/* USER LOGIN */}
            <button
              onClick={() => navigate('/user-personal-login')}
              className="p-6 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 border border-slate-600/40 text-white font-bold text-left transition transform hover:-translate-y-1 shadow-lg shadow-slate-950/40 flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center mb-4 text-emerald-300 group-hover:scale-110 transition">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-wide text-white">USER LOGIN</div>
                <div className="text-xs text-slate-300 font-medium mt-1">
                  Resident student portal for room, attendance, receipts & notices
                </div>
              </div>
            </button>

            {/* GUARDIAN PORTAL */}
            <button
              onClick={() => navigate('/guardian-login')}
              className="p-6 rounded-2xl bg-gradient-to-br from-amber-700/80 to-slate-800 hover:from-amber-600/80 hover:to-slate-700 border border-amber-500/30 text-white font-bold text-left transition transform hover:-translate-y-1 shadow-lg shadow-slate-950/40 flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center mb-4 text-amber-300 group-hover:scale-110 transition">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-wide text-white">GUARDIAN PORTAL</div>
                <div className="text-xs text-amber-100/80 font-medium mt-1">
                  Parents can check ward attendance, rent status & notices
                </div>
              </div>
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500 mt-6 font-medium">
          Dev Niwas Boys Hostel Management System • Version 2.0 Full-Stack Edition
        </p>
      </div>
    </div>
  );
};
