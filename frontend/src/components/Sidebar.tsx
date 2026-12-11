import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Building2,
  Receipt,
  Wallet,
  ShieldAlert,
  FileCheck,
  Megaphone,
  MessageSquareWarning,
  UserCheck,
  DollarSign,
  BarChart3,
  Settings,
  User,
  BedDouble,
  BookOpen,
  Vote,
  Contact2,
  Sparkles,
  MapPin,
  ShieldCheck
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuth();

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/students', label: 'Students', icon: Users },
    { to: '/admin/rooms', label: 'Rooms & Allocation', icon: Building2 },
    { to: '/admin/rent-fees', label: 'Rent / Fees', icon: Receipt },
    { to: '/admin/expenses', label: 'Expenses', icon: Wallet },
    { to: '/admin/ai-expense', label: 'AI Expense Intelligence', icon: Sparkles },
    { to: '/admin/attendance', label: 'Smart Attendance', icon: MapPin },
    { to: '/admin/security-deposits', label: 'Security Deposits', icon: ShieldAlert },
    { to: '/admin/receipts', label: 'Receipts', icon: FileCheck },
    { to: '/admin/notices-polls', label: 'Notices & Polls', icon: Megaphone },
    { to: '/admin/complaints', label: 'Complaints', icon: MessageSquareWarning },
    { to: '/admin/employees', label: 'Employees', icon: UserCheck },
    { to: '/admin/fines', label: 'Fines', icon: DollarSign },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  const studentLinks = [
    { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/profile', label: 'My Profile', icon: User },
    { to: '/student/room', label: 'My Room', icon: BedDouble },
    { to: '/student/attendance', label: 'Night Attendance', icon: MapPin },
    { to: '/student/fees-receipts', label: 'My Fees & Receipts', icon: Receipt },
    { to: '/student/notices', label: 'Notices', icon: Megaphone },
    { to: '/student/polls', label: 'Polls', icon: Vote },
    { to: '/student/complaints', label: 'Complaints', icon: MessageSquareWarning },
    { to: '/student/directory', label: 'Hostel Directory', icon: Contact2 },
  ];

  const guardianLinks = [
    { to: '/guardian/portal', label: 'Ward Portal', icon: ShieldCheck },
  ];

  const links =
    user?.role === 'ADMIN'
      ? adminLinks
      : user?.role === 'GUARDIAN'
      ? guardianLinks
      : studentLinks;

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 text-slate-300 min-h-[calc(100vh-4rem)] flex flex-col shrink-0">
      <div className="p-4 border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500">
        {user?.role === 'ADMIN'
          ? 'Admin Management Portal'
          : user?.role === 'GUARDIAN'
          ? 'Parent / Guardian Portal'
          : 'Student Resident Portal'}
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2.5 rounded-lg font-medium text-sm transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Dev Niwas Quick Info */}
      <div className="p-4 m-3 bg-slate-800/60 rounded-xl border border-slate-700/50 text-xs text-slate-400">
        <div className="font-bold text-slate-200 mb-1">DEV NIWAS</div>
        <p>Bhawarkua, Indore</p>
        <p className="mt-1 text-[11px] text-blue-400 font-medium">Helpline: +91 9039020917</p>
      </div>
    </aside>
  );
};
