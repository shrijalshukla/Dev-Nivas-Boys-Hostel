import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { ShieldCheck, Phone, KeyRound, ArrowLeft } from 'lucide-react';

export const GuardianLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginUserPersonal } = useAuth();

  const [guardianMobile, setGuardianMobile] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/guardian/login', {
        guardianMobile: guardianMobile.trim(),
        studentCode: studentCode.trim(),
      });
      loginUserPersonal(res.data.token, res.data.user);
      navigate('/guardian/portal');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Guardian authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 relative">
      <button
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 text-slate-400 hover:text-white flex items-center gap-2 text-sm font-semibold transition bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Selection
      </button>

      <div className="max-w-md w-full bg-slate-800/90 backdrop-blur-xl p-8 rounded-3xl border border-slate-700 shadow-2xl">
        <div className="w-20 h-20 rounded-full bg-white p-1 flex items-center justify-center mx-auto mb-3 shadow-xl border-2 border-amber-400">
          <img src="/dev_niwas_logo.png" alt="Dev Niwas Logo" className="w-full h-full object-contain rounded-full" />
        </div>

        <h2 className="text-2xl font-black text-center text-white mb-1 flex items-center justify-center gap-2">
          <ShieldCheck className="w-6 h-6 text-amber-400" /> GUARDIAN PORTAL
        </h2>
        <p className="text-xs text-center text-slate-400 mb-6">
          Secure Parent Access — View only your ward's attendance, rent status & hostel notices
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Registered Father / Guardian Mobile
            </label>
            <div className="relative">
              <Phone className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={guardianMobile}
                onChange={(e) => setGuardianMobile(e.target.value)}
                placeholder="10-digit guardian mobile"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Ward's Personal Code
            </label>
            <div className="relative">
              <KeyRound className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="e.g. SHR2007"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm uppercase focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-sm transition shadow-lg"
          >
            {loading ? 'Verifying Guardian Access...' : 'View Ward Portal'}
          </button>
        </form>
      </div>
    </div>
  );
};
