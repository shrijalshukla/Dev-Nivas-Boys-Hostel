import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Modal } from '../../components/Modal';
import {
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings,
  Bell,
  ShieldCheck,
  History,
  Send,
  Edit2,
} from 'lucide-react';

export const AttendanceAdminPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'config' | 'guardians'>('dashboard');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [campusId, setCampusId] = useState<string>('all');
  const [roomFilter, setRoomFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Geofence & Window Config state
  const [config, setConfig] = useState<any>({
    hostel_latitude: 22.6915,
    hostel_longitude: 75.8676,
    geofence_radius_m: 100,
    window_start_ist: '21:30',
    window_end_ist: '22:30',
    auto_absent_sms_enabled: 1,
    sms_test_mode: 1,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Manual override modal
  const [overrideStudent, setOverrideStudent] = useState<any>(null);
  const [overrideStatus, setOverrideStatus] = useState<'PRESENT' | 'ABSENT' | 'UNVERIFIED'>('PRESENT');
  const [overrideReason, setOverrideReason] = useState('');

  // Individual student history modal
  const [historyData, setHistoryData] = useState<any>(null);

  // Guardians & Notification Logs
  const [contacts, setContacts] = useState<any[]>([]);
  const [notifLogs, setNotifLogs] = useState<any[]>([]);
  const [editingGuardian, setEditingGuardian] = useState<any>(null);
  const [gName, setGName] = useState('');
  const [gMobile, setGMobile] = useState('');
  const [gRelation, setGRelation] = useState('Father');
  const [gVerified, setGVerified] = useState(false);
  const [gConsent, setGConsent] = useState(false);

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/admin/dashboard', {
        params: { date, campusId, room: roomFilter, status: statusFilter },
      });
      setDashboard(res.data);
      if (res.data.config) setConfig(res.data.config);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGuardians = async () => {
    try {
      const [cRes, lRes] = await Promise.all([
        api.get('/guardian/admin/contacts'),
        api.get('/guardian/admin/notification-logs'),
      ]);
      setContacts(cRes.data.contacts || []);
      setNotifLogs(lRes.data.logs || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [date, campusId, roomFilter, statusFilter]);

  useEffect(() => {
    if (activeTab === 'guardians') {
      fetchGuardians();
    }
  }, [activeTab]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await api.put('/attendance/admin/config', {
        hostelLatitude: Number(config.hostel_latitude),
        hostelLongitude: Number(config.hostel_longitude),
        geofenceRadiusM: Number(config.geofence_radius_m),
        windowStartIst: config.window_start_ist,
        windowEndIst: config.window_end_ist,
        autoAbsentSmsEnabled: Boolean(config.auto_absent_sms_enabled),
        smsTestMode: Boolean(config.sms_test_mode),
      });
      alert('Attendance & geofence configuration saved.');
      fetchAttendance();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save config');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleManualOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideStudent || !overrideReason.trim()) return;
    try {
      await api.post('/attendance/admin/override', {
        studentId: overrideStudent.student_id,
        attendanceDate: date,
        status: overrideStatus,
        reason: overrideReason.trim(),
      });
      setOverrideStudent(null);
      setOverrideReason('');
      fetchAttendance();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Override failed');
    }
  };

  const handleViewStudentHistory = async (studentId: number) => {
    try {
      const res = await api.get(`/attendance/admin/student/${studentId}`);
      setHistoryData(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCloseWindowTest = async () => {
    try {
      const res = await api.post('/attendance/admin/close-window', {
        dateStr: date,
        forceTestMode: true,
        ignoreTimeCheck: true,
      });
      alert(
        `Window close check done for ${date}. Absent count: ${res.data.absentCount ?? 0}. SMS alerts logged: ${
          res.data.smsResults?.length ?? 0
        } (Safe Test Mode).`
      );
      fetchAttendance();
      fetchGuardians();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to run close-window check');
    }
  };

  const openEditGuardian = (c: any) => {
    setEditingGuardian(c);
    setGName(c.father_name || '');
    setGMobile(c.father_mobile || '');
    setGRelation(c.guardian_relation || 'Father');
    setGVerified(Boolean(c.guardian_verified));
    setGConsent(Boolean(c.guardian_consent));
  };

  const handleSaveGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGuardian) return;
    try {
      await api.put(`/guardian/admin/contacts/${editingGuardian.id}`, {
        fatherName: gName,
        fatherMobile: gMobile,
        guardianRelation: gRelation,
        guardianVerified: gVerified,
        guardianConsent: gConsent,
      });
      setEditingGuardian(null);
      fetchGuardians();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update guardian contact');
    }
  };

  const handleSendTestSms = async (studentId: number) => {
    try {
      const res = await api.post('/guardian/admin/send-test-sms', { studentId });
      alert(`Result: ${res.data.result.status} — ${res.data.result.detail}`);
      fetchGuardians();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Test SMS failed');
    }
  };

  const kpis = dashboard?.kpis || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <MapPin className="w-6 h-6 text-blue-600" /> Smart Night Attendance & Parental Control
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            IST Geofenced Night Attendance ({config.window_start_ist} – {config.window_end_ist} IST, Radius: {config.geofence_radius_m}m) & Guardian SMS Alerts
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            onClick={handleCloseWindowTest}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl flex items-center gap-1.5"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" /> Run Absent Check (Safe Test Mode)
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: 'dashboard', label: 'Night Attendance Dashboard', icon: Users },
          { id: 'config', label: 'Geofence & Window Settings', icon: Settings },
          { id: 'guardians', label: 'Parental Control & SMS Logs', icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-xs font-bold text-slate-500 uppercase">Total Active Students</div>
              <div className="text-3xl font-black text-slate-900 mt-1">{kpis.totalStudents || 0}</div>
              <div className="text-[11px] text-slate-400 mt-1">IST Date: {dashboard?.date}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-xs font-bold text-slate-500 uppercase">Present (Verified)</div>
              <div className="text-3xl font-black text-emerald-600 mt-1">{kpis.presentStudents || 0}</div>
              <div className="text-[11px] text-emerald-700 font-bold mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Inside Hostel Geofence
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-xs font-bold text-slate-500 uppercase">Absent / Pending</div>
              <div className="text-3xl font-black text-rose-600 mt-1">{kpis.absentStudents || 0}</div>
              <div className="text-[11px] text-rose-700 font-bold mt-1 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> No verified check-in
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-xs font-bold text-slate-500 uppercase">Unverified Attempts</div>
              <div className="text-3xl font-black text-amber-600 mt-1">{kpis.unverifiedStudents || 0}</div>
              <div className="text-[11px] text-amber-700 font-bold mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Outside zone / GPS denied
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap gap-3 text-xs items-end">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Date (IST)</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Campus</label>
              <select
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                <option value="all">All Campuses</option>
                <option value="1">Campus 1</option>
                <option value="2">Campus 2</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Room No.</label>
              <input
                type="text"
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                placeholder="e.g. 101"
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold w-28"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                <option value="ALL">All Statuses</option>
                <option value="PRESENT">PRESENT</option>
                <option value="ABSENT">ABSENT</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
              </select>
            </div>
          </div>

          {/* Student Attendance Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase text-[10px]">
                    <th className="p-3">Student</th>
                    <th className="p-3">Campus & Room</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Verification</th>
                    <th className="p-3">Submitted At</th>
                    <th className="p-3">Distance</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        Loading attendance records...
                      </td>
                    </tr>
                  ) : (dashboard?.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        No students match filters.
                      </td>
                    </tr>
                  ) : (
                    dashboard.rows.map((row: any) => (
                      <tr key={row.student_id} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{row.name}</div>
                          <div className="text-[10px] font-mono text-slate-500">{row.personal_code}</div>
                        </td>
                        <td className="p-3">
                          {row.campus_name || 'N/A'} — Room {row.room_number || 'N/A'}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded font-black text-[10px] ${
                              row.status === 'PRESENT'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.status === 'UNVERIFIED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] font-semibold text-slate-600">
                          {row.verificationStatus}
                          {row.manualOverrideReason && (
                            <div className="text-[10px] text-indigo-700">Note: {row.manualOverrideReason}</div>
                          )}
                        </td>
                        <td className="p-3 text-slate-600">{row.submittedAt || '-'}</td>
                        <td className="p-3 font-bold">
                          {row.distanceMeters !== null && row.distanceMeters !== undefined
                            ? `${row.distanceMeters} m`
                            : '-'}
                        </td>
                        <td className="p-3 text-right space-x-1">
                          <button
                            onClick={() => {
                              setOverrideStudent(row);
                              setOverrideStatus(row.status === 'PRESENT' ? 'ABSENT' : 'PRESENT');
                            }}
                            className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-lg font-bold"
                          >
                            Override
                          </button>
                          <button
                            onClick={() => handleViewStudentHistory(row.student_id)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                          >
                            <History className="w-3 h-3" /> History
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Weekly & Monthly Reports + Audit Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <h3 className="text-sm font-black text-slate-900">Weekly (7-Day) & Monthly Summary</h3>
              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex justify-between font-bold">
                <span>Month ({dashboard?.monthlySummary?.month}):</span>
                <span>
                  Present: {dashboard?.monthlySummary?.presentCount || 0} • Absent:{' '}
                  {dashboard?.monthlySummary?.absentCount || 0} • Unverified:{' '}
                  {dashboard?.monthlySummary?.unverifiedCount || 0}
                </span>
              </div>
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-100 text-[10px] uppercase">
                    <th className="p-2">Date</th>
                    <th className="p-2">Present</th>
                    <th className="p-2">Absent</th>
                    <th className="p-2">Unverified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(dashboard?.weeklyReport || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-400">No weekly logs yet.</td>
                    </tr>
                  ) : (
                    dashboard.weeklyReport.map((w: any) => (
                      <tr key={w.attendance_date}>
                        <td className="p-2 font-bold">{w.attendance_date}</td>
                        <td className="p-2 text-emerald-700 font-bold">{w.present_cnt}</td>
                        <td className="p-2 text-rose-600 font-bold">{w.absent_cnt}</td>
                        <td className="p-2 text-amber-600 font-bold">{w.unverified_cnt}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <h3 className="text-sm font-black text-slate-900">Manual Attendance Correction Audit Log</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(dashboard?.auditLogs || []).length === 0 ? (
                  <p className="text-slate-400 text-center py-4">No manual overrides recorded.</p>
                ) : (
                  dashboard.auditLogs.map((log: any) => (
                    <div key={log.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="font-bold text-slate-900">
                        {log.student_name} ({log.attendance_date}): {log.old_status || 'NONE'} → {log.new_status}
                      </div>
                      <div className="text-slate-600">Reason: {log.reason} • By: {log.changed_by}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GEOFENCE & WINDOW SETTINGS */}
      {activeTab === 'config' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm max-w-2xl">
          <h2 className="text-base font-black text-slate-900 mb-4">Geofence & IST Attendance Window Settings</h2>
          <form onSubmit={handleSaveConfig} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={config.hostel_latitude}
                  onChange={(e) => setConfig({ ...config, hostel_latitude: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel Longitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={config.hostel_longitude}
                  onChange={(e) => setConfig({ ...config, hostel_longitude: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Geofence Radius (metres)</label>
                <input
                  type="number"
                  min={10}
                  required
                  value={config.geofence_radius_m}
                  onChange={(e) => setConfig({ ...config, geofence_radius_m: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Window Start (IST HH:MM)</label>
                <input
                  type="time"
                  required
                  value={config.window_start_ist}
                  onChange={(e) => setConfig({ ...config, window_start_ist: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Window End (IST HH:MM)</label>
                <input
                  type="time"
                  required
                  value={config.window_end_ist}
                  onChange={(e) => setConfig({ ...config, window_end_ist: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config.auto_absent_sms_enabled)}
                  onChange={(e) => setConfig({ ...config, auto_absent_sms_enabled: e.target.checked ? 1 : 0 })}
                />
                Enable automatic absent alerts to consented guardians after window closes
              </label>

              <label className="flex items-center gap-2 font-bold text-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config.sms_test_mode)}
                  onChange={(e) => setConfig({ ...config, sms_test_mode: e.target.checked ? 1 : 0 })}
                />
                SMS Safe Test Mode (Simulate SMS in logs without incurring gateway charges)
              </label>
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow"
            >
              {savingConfig ? 'Saving...' : 'Save Attendance Settings'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PARENTAL CONTROL & SMS LOGS */}
      {activeTab === 'guardians' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-100 font-black text-sm text-slate-900">
              Guardian Contacts, Verification & SMS Opt-In Consent
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase text-[10px]">
                    <th className="p-3">Student</th>
                    <th className="p-3">Guardian</th>
                    <th className="p-3">Guardian Mobile</th>
                    <th className="p-3">Verified</th>
                    <th className="p-3">SMS Consent</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contacts.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {c.personal_code} • Room {c.room_number || 'N/A'}
                        </div>
                      </td>
                      <td className="p-3 font-semibold">
                        {c.father_name} ({c.guardian_relation || 'Father'})
                      </td>
                      <td className="p-3 font-mono">{c.father_mobile}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            c.guardian_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.guardian_verified ? 'VERIFIED' : 'UNVERIFIED'}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            c.guardian_consent ? 'bg-blue-100 text-blue-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {c.guardian_consent ? 'OPTED IN' : 'NO CONSENT'}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1">
                        <button
                          onClick={() => openEditGuardian(c)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold inline-flex items-center gap-1"
                        >
                          <Edit2 className="w-3 h-3" /> Edit / Verify
                        </button>
                        <button
                          onClick={() => handleSendTestSms(c.id)}
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-lg font-bold inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3" /> Test SMS
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-100 font-black text-sm text-slate-900">
              Guardian Notification Delivery Logs
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                    <th className="p-3">Date</th>
                    <th className="p-3">Student</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Recipient</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Provider Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {notifLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400">
                        No SMS notifications logged yet.
                      </td>
                    </tr>
                  ) : (
                    notifLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-3">{l.event_date}</td>
                        <td className="p-3 font-bold">{l.student_name}</td>
                        <td className="p-3 font-bold">{l.notification_type}</td>
                        <td className="p-3 font-mono">{l.recipient_mobile}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">
                            {l.delivery_status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600">{l.provider_response}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Override Modal */}
      {overrideStudent && (
        <Modal
          isOpen={!!overrideStudent}
          onClose={() => setOverrideStudent(null)}
          title={`Manual Attendance Override: ${overrideStudent.name}`}
          maxWidth="md"
        >
          <form onSubmit={handleManualOverride} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold mb-1">Attendance Status</label>
              <select
                value={overrideStatus}
                onChange={(e) => setOverrideStatus(e.target.value as any)}
                className="w-full p-2.5 border rounded-xl font-bold"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="ABSENT">ABSENT</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Mandatory Reason (Logged in Audit Trail) *</label>
              <textarea
                required
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Verified in-person at hostel gate; phone battery died."
                className="w-full p-2.5 border rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOverrideStudent(null)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold">
                Save Override
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Student History Modal */}
      {historyData && (
        <Modal
          isOpen={!!historyData}
          onClose={() => setHistoryData(null)}
          title={`Attendance History: ${historyData.student?.name}`}
          maxWidth="lg"
        >
          <div className="max-h-96 overflow-y-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-100 uppercase text-[10px]">
                  <th className="p-2">Date</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Verification</th>
                  <th className="p-2">Distance</th>
                  <th className="p-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(historyData.history || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-slate-400">No records.</td>
                  </tr>
                ) : (
                  historyData.history.map((h: any) => (
                    <tr key={h.id}>
                      <td className="p-2 font-bold">{h.attendance_date}</td>
                      <td className="p-2 font-bold">{h.status}</td>
                      <td className="p-2">{h.verification_status}</td>
                      <td className="p-2">{h.distance_m !== null ? `${h.distance_m} m` : '-'}</td>
                      <td className="p-2">{h.submitted_at || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {/* Edit Guardian Modal */}
      {editingGuardian && (
        <Modal
          isOpen={!!editingGuardian}
          onClose={() => setEditingGuardian(null)}
          title={`Guardian Contact & Consent: ${editingGuardian.name}`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveGuardian} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Guardian Name</label>
              <input type="text" required value={gName} onChange={(e) => setGName(e.target.value)} className="w-full p-2.5 border rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Guardian Mobile</label>
                <input type="text" required value={gMobile} onChange={(e) => setGMobile(e.target.value)} className="w-full p-2.5 border rounded-xl font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Relation</label>
                <input type="text" value={gRelation} onChange={(e) => setGRelation(e.target.value)} className="w-full p-2.5 border rounded-xl" />
              </div>
            </div>
            <label className="flex items-center gap-2 font-bold text-emerald-800 pt-1 cursor-pointer">
              <input type="checkbox" checked={gVerified} onChange={(e) => setGVerified(e.target.checked)} />
              Guardian contact number verified by admin
            </label>
            <label className="flex items-center gap-2 font-bold text-blue-800 cursor-pointer">
              <input type="checkbox" checked={gConsent} onChange={(e) => setGConsent(e.target.checked)} />
              Guardian consented (opted-in) to receive attendance & rent SMS alerts
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingGuardian(null)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
