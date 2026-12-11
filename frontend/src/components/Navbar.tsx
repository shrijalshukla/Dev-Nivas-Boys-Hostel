import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Bell, LogOut, User as UserIcon, Shield, Building2, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { NotificationItem } from '../types';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifPopover, setShowNotifPopover] = useState<boolean>(false);

  const fetchNotifs = async () => {
    if (user?.role === 'STUDENT') {
      try {
        const res = await api.get('/notifications');
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      } catch (err) {
        console.error('Failed to load notifications', err);
      }
    }
  };

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo & Hostel Branding */}
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-full bg-white p-0.5 flex items-center justify-center shadow-lg shadow-blue-500/30 border border-amber-400">
            <img src="/dev_niwas_logo.png" alt="Dev Niwas Logo" className="w-full h-full object-contain rounded-full" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-lg tracking-wider text-white">DEV NIWAS</span>
              <span className="bg-amber-500/20 text-amber-300 text-xs px-2 py-0.5 rounded-full font-bold uppercase border border-amber-500/30">
                BY THE BHARADWAJ
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium hidden sm:block">
              Near Ribosome Institute, Bhawarkua, Indore • +91 9039020917
            </p>
          </div>
        </div>

        {/* Right Section: User & Notifications */}
        <div className="flex items-center space-x-4">
          {/* Notifications Popover for Students */}
          {user?.role === 'STUDENT' && (
            <div className="relative">
              <button
                onClick={() => setShowNotifPopover(!showNotifPopover)}
                className="relative p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifPopover && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-slate-200 text-slate-800 z-50 overflow-hidden">
                  <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
                    <span className="font-semibold text-sm flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-blue-400" /> Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 text-sm">No notifications yet.</div>
                    ) : (
                      notifications.map(n => (
                        <div
                          key={n.id}
                          className={`p-3 text-xs transition ${
                            n.is_read ? 'bg-white text-slate-600' : 'bg-blue-50/70 font-semibold text-slate-900'
                          }`}
                        >
                          <div className="font-bold text-slate-900 mb-0.5">{n.title}</div>
                          <div>{n.message}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Logged in User Tag */}
          <div className="flex items-center space-x-3 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold">
              {user?.role === 'ADMIN' ? <Shield className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-bold text-slate-100 flex items-center gap-1">
                {user?.role === 'ADMIN'
                  ? 'System Administrator'
                  : user?.role === 'GUARDIAN'
                  ? `Guardian: ${user?.name || 'Parent'}`
                  : user?.name || user?.username}
              </div>
              <div className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">
                {user?.role === 'ADMIN'
                  ? 'Full Control'
                  : user?.role === 'GUARDIAN'
                  ? `Ward: ${user?.studentName || user?.personalCode}`
                  : `Code: ${user?.personalCode || 'Student'}`}
              </div>
            </div>

            <button
              onClick={logout}
              className="p-1.5 rounded-md hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
