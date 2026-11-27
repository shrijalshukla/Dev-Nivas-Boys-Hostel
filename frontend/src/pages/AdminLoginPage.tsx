import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Shield, Lock, User as UserIcon, ArrowLeft } from 'lucide-react';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();

  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await api.post('/auth/admin-login', { username, password });
      loginAdmin(response.data.token, response.data.user);
      navigate('/admin/dashboard');
    } catch (err: any) {
      if (!err.response) {
        setError('Backend server se connect nahi ho pa raha hai (Network/Connection Error). Kripya check karein ki backend chalu hai.');
      } else if (err.response.status === 404) {
        setError('Backend API route nahi mila (404). Agar aap Vercel par hain, to Backend ko Render/Railway par deploy karke VITE_API_URL set karein.');
      } else {
        setError(err.response?.data?.error || 'Invalid admin username or password.');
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

        <h2 className="text-2xl font-black text-center text-white mb-1">ADMIN LOGIN</h2>
        <p className="text-xs text-center text-slate-400 mb-6">
          Dev Niwas Boys Hostel Administrative Access
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-xs font-semibold text-center animate-pulse">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Admin Username
            </label>
            <div className="relative">
              <UserIcon className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
              Admin Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating Admin...' : 'Login to Admin Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
