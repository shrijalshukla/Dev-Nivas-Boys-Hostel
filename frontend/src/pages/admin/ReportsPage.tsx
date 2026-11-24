import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { BarChart3, Printer, Download, Filter } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState<string>('students');
  const [campusFilter, setCampusFilter] = useState<string>('');
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/export', {
        params: { type: reportType, campus: campusFilter }
      });
      setReportData(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [reportType, campusFilter]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-600" /> Administrative Management Reports
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Generate printable reports for students, room occupancy, rent collection, expenses and staff
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition"
        >
          <Printer className="w-4 h-4" /> Print Report
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex flex-wrap items-center gap-4 text-xs">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Report Category</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
          >
            <option value="students">Student Master Report</option>
            <option value="occupancy">Room Occupancy & Capacity Report</option>
            <option value="rent">Rent Collections & Dues Report</option>
            <option value="expenses">Operational Expense Breakdown</option>
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Campus Filter</label>
          <select
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
          >
            <option value="">All Campuses</option>
            <option value="Campus 1">Campus 1</option>
            <option value="Campus 2">Campus 2</option>
          </select>
        </div>
      </div>

      {/* Printable Report Data Container */}
      <div id="printable-receipt" className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        <div className="mb-6 border-b border-slate-900 pb-4">
          <h2 className="text-xl font-black text-slate-900 uppercase tracking-wider">DEV NIWAS BOYS HOSTEL - INDORE</h2>
          <p className="text-xs text-slate-600 font-bold">Report Type: {reportType.toUpperCase()} REPORT</p>
          <p className="text-[11px] text-slate-400">Generated on: {new Date().toLocaleString()}</p>
        </div>

        <div className="overflow-x-auto">
          {reportType === 'students' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[10px]">
                  <th className="p-2">Name & Code</th>
                  <th className="p-2">Father Name</th>
                  <th className="p-2">Mobile</th>
                  <th className="p-2">Campus/Room/Bed</th>
                  <th className="p-2">Entry Date</th>
                  <th className="p-2">Rent (₹)</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportData.map(st => (
                  <tr key={st.id}>
                    <td className="p-2 font-bold text-slate-900">{st.name} ({st.personal_code})</td>
                    <td className="p-2">{st.father_name}</td>
                    <td className="p-2">{st.student_mobile}</td>
                    <td className="p-2 font-semibold">{st.campus_name || 'C1'} - {st.room_number} ({st.bed_number})</td>
                    <td className="p-2">{st.entry_date}</td>
                    <td className="p-2 font-bold">₹{st.monthly_rent?.toLocaleString()}</td>
                    <td className="p-2 font-bold uppercase text-[10px]">{st.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'occupancy' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[10px]">
                  <th className="p-2">Campus</th>
                  <th className="p-2">Floor</th>
                  <th className="p-2">Room No.</th>
                  <th className="p-2">Capacity</th>
                  <th className="p-2">Occupied Beds</th>
                  <th className="p-2">Monthly Rent</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportData.map((rm, i) => (
                  <tr key={i}>
                    <td className="p-2 font-bold">{rm.campus_name}</td>
                    <td className="p-2">{rm.floor_name}</td>
                    <td className="p-2 font-bold">{rm.room_number}</td>
                    <td className="p-2">{rm.capacity} Beds</td>
                    <td className="p-2 font-bold text-blue-900">{rm.occupied_beds} Beds</td>
                    <td className="p-2">₹{rm.rent_amount?.toLocaleString()}</td>
                    <td className="p-2 font-bold text-[10px] uppercase">{rm.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'rent' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[10px]">
                  <th className="p-2">Student</th>
                  <th className="p-2">Month</th>
                  <th className="p-2">Rent Charged</th>
                  <th className="p-2">Paid</th>
                  <th className="p-2">Pending</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportData.map(rc => (
                  <tr key={rc.id}>
                    <td className="p-2 font-bold">{rc.student_name} ({rc.personal_code})</td>
                    <td className="p-2 font-mono">{rc.month_year}</td>
                    <td className="p-2 font-bold">₹{rc.rent_charged?.toLocaleString()}</td>
                    <td className="p-2 text-emerald-700 font-bold">₹{rc.paid_amount?.toLocaleString()}</td>
                    <td className="p-2 text-rose-600 font-bold">₹{rc.pending_amount?.toLocaleString()}</td>
                    <td className="p-2 font-bold text-[10px] uppercase">{rc.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'expenses' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[10px]">
                  <th className="p-2">Date</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Description</th>
                  <th className="p-2">Vendor</th>
                  <th className="p-2">Mode</th>
                  <th className="p-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportData.map(exp => (
                  <tr key={exp.id}>
                    <td className="p-2">{exp.date}</td>
                    <td className="p-2 font-bold">{exp.category}</td>
                    <td className="p-2">{exp.description}</td>
                    <td className="p-2">{exp.vendor || 'N/A'}</td>
                    <td className="p-2">{exp.payment_mode}</td>
                    <td className="p-2 font-bold text-rose-600">₹{exp.amount?.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
