import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { KeyRound, Lock, ArrowLeft, Phone } from 'lucide-react';

export const UserPersonalLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginUserPersonal } = useAuth();

  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your Mobile Number or Student Code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.post('/auth/student-login', {
        identifier: identifier.trim(),
        password: password.trim()
      });
      loginUserPersonal(response.data.token, response.data.user);
      navigate('/student/dashboard');
    } catch (err: any) {
      if (!err.response) {
        setError('Backend server se connect nahi ho pa raha hai. Kripya check karein ki backend chalu hai.');
      } else if (err.response.status === 404) {
        setError('Backend API route nahi mila (404). Backend server live hona zaroori hai.');
      } else {
        setError(
          err.response?.data?.error ||
          'Student login failed. Please verify your Mobile Number or Student Code.'
        );
      }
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

        <h2 className="text-2xl font-black text-center text-white mb-1">STUDENT LOGIN</h2>
        <p className="text-xs text-center text-slate-400 mb-6">
          Dev Niwas Boys Hostel Resident Portal Access
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-xs font-semibold text-center animate-pulse">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Mobile Number or Student Code
            </label>
            <div className="relative">
              <Phone className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter Mobile No. or Student Code"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500 transition"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Log in with your registered 10-digit mobile number or personal code.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Password (Optional / Personal Code)
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (default: your code/mobile)"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating Resident...' : 'Login to Student Portal'}
          </button>
        </form>
      </div>
    </div>
  );
};
