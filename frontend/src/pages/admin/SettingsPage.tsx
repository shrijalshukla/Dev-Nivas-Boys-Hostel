import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Settings, Save, CheckCircle2 } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [hostelName, setHostelName] = useState<string>('Dev Niwas Boys Hostel');
  const [address, setAddress] = useState<string>('Near Ribosome Institute, Mangal Nagar, Bhawarkua, Indore, Madhya Pradesh');
  const [mobile, setMobile] = useState<string>('9039020917');
  const [email, setEmail] = useState<string>('contact@devniwashostel.com');
  const [defaultRent, setDefaultRent] = useState<number>(8000);
  const [userCommonPassword, setUserCommonPassword] = useState<string>('User@123');

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [success, setSuccess] = useState<boolean>(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      const st = res.data.settings || {};
      if (st.hostel_name) setHostelName(st.hostel_name);
      if (st.address) setAddress(st.address);
      if (st.mobile) setMobile(st.mobile);
      if (st.email) setEmail(st.email);
      if (st.default_rent) setDefaultRent(parseFloat(st.default_rent));
      if (st.user_common_password) setUserCommonPassword(st.user_common_password);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);

    try {
      await api.put('/settings', {
        hostel_name: hostelName,
        address,
        mobile,
        email,
        default_rent: defaultRent,
        user_common_password: userCommonPassword
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-slate-800" /> System Branding & Configuration
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Update hostel details, contact info, default rent rates and user login common password
        </p>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm max-w-2xl">
        {success && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Hostel settings updated successfully!</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Hostel Name *</label>
            <input
              type="text"
              required
              value={hostelName}
              onChange={(e) => setHostelName(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Full Address *</label>
            <textarea
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Primary Mobile / Helpline *</label>
              <input
                type="text"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default 2-Seater Rent (₹)</label>
              <input
                type="number"
                value={defaultRent}
                onChange={(e) => setDefaultRent(parseFloat(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">User Common Password *</label>
              <input
                type="text"
                required
                value={userCommonPassword}
                onChange={(e) => setUserCommonPassword(e.target.value)}
                className="w-full p-2.5 bg-blue-50 border border-blue-300 font-mono font-bold text-blue-950 rounded-xl"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 transition"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving Settings...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
