import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { UserPlus, ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react';

export const AddStudentPage: React.FC = () => {
  const navigate = useNavigate();

  const [name, setName] = useState<string>('');
  const [fatherName, setFatherName] = useState<string>('');
  const [studentMobile, setStudentMobile] = useState<string>('');
  const [fatherMobile, setFatherMobile] = useState<string>('');
  const [dob, setDob] = useState<string>('');
  const [entryDate, setEntryDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [email, setEmail] = useState<string>('');
  const [aadhaar, setAadhaar] = useState<string>('');
  const [monthlyRent, setMonthlyRent] = useState<number>(8000);
  const [securityDeposit, setSecurityDeposit] = useState<number>(5000);
  const [notes, setNotes] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');

  // Dropdowns selection hierarchy
  const [campuses, setCampuses] = useState<any[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string>('');
  const [floors, setFloors] = useState<any[]>([]);
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [beds, setBeds] = useState<any[]>([]);
  const [selectedBedId, setSelectedBedId] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any>(null);

  // Form validity check for all mandatory fields
  const isFormValid =
    name.trim().length > 0 &&
    fatherName.trim().length > 0 &&
    studentMobile.trim().length >= 10 &&
    fatherMobile.trim().length >= 10 &&
    Boolean(dob) &&
    Boolean(entryDate) &&
    Boolean(selectedCampusId) &&
    Boolean(selectedFloorId) &&
    Boolean(selectedRoomId) &&
    Boolean(selectedBedId) &&
    monthlyRent > 0;

  // Prevent form submission via Enter key until all mandatory fields are filled
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      const target = e.target as HTMLElement;
      if (target.tagName !== 'TEXTAREA') {
        if (!isFormValid) {
          e.preventDefault();
          setError('Kripya pehle saari mandatory (*) details bharein. Adhoori information ke sath Enter dabane par student add nahi hoga.');
        }
      }
    }
  };

  // Fetch full room overview to populate dropdowns dynamically
  const fetchOverview = async () => {
    try {
      const res = await api.get('/rooms/overview');
      setCampuses(res.data.campuses || []);
      if (res.data.campuses?.length > 0) {
        setSelectedCampusId(String(res.data.campuses[0].id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  // Update floors when campus changes
  useEffect(() => {
    if (selectedCampusId) {
      const camp = campuses.find(c => String(c.id) === selectedCampusId);
      if (camp) {
        setFloors(camp.floors || []);
        if (camp.floors?.length > 0) {
          setSelectedFloorId(String(camp.floors[0].id));
        }
      }
    }
  }, [selectedCampusId, campuses]);

  // Update rooms when floor changes
  useEffect(() => {
    if (selectedFloorId) {
      const fl = floors.find(f => String(f.id) === selectedFloorId);
      if (fl) {
        setRooms(fl.rooms || []);
        if (fl.rooms?.length > 0) {
          setSelectedRoomId(String(fl.rooms[0].id));
        } else {
          setSelectedRoomId('');
        }
      }
    }
  }, [selectedFloorId, floors]);

  // Update beds when room changes
  useEffect(() => {
    if (selectedRoomId) {
      const rm = rooms.find(r => String(r.id) === selectedRoomId);
      if (rm) {
        setMonthlyRent(rm.rent_amount || 8000);
        const availBeds = rm.beds?.filter((b: any) => b.is_occupied === 0) || [];
        setBeds(availBeds);
        if (availBeds.length > 0) {
          setSelectedBedId(String(availBeds[0].id));
        } else {
          setSelectedBedId('');
        }
      }
    }
  }, [selectedRoomId, rooms]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Strict validation on all mandatory details
    if (!name.trim()) {
      setError('Student Full Name bharna zaroori hai.');
      return;
    }
    if (!fatherName.trim()) {
      setError("Father's Name bharna zaroori hai.");
      return;
    }
    if (!studentMobile.trim() || studentMobile.trim().length < 10) {
      setError('Student ka 10-digit Mobile Number bharna zaroori hai.');
      return;
    }
    if (!fatherMobile.trim() || fatherMobile.trim().length < 10) {
      setError("Father's 10-digit Mobile Number bharna zaroori hai.");
      return;
    }
    if (!dob) {
      setError('Date of Birth (DOB) select karein.');
      return;
    }
    if (!entryDate) {
      setError('Admission Date select karein.');
      return;
    }
    if (!selectedBedId) {
      setError('Room me se Available Bed select karein.');
      return;
    }
    if (!monthlyRent || monthlyRent <= 0) {
      setError('Monthly rent amount darj karein.');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/students', {
        name: name.trim(),
        fatherName: fatherName.trim(),
        studentMobile: studentMobile.trim(),
        fatherMobile: fatherMobile.trim(),
        dob,
        entryDate,
        campusId: parseInt(selectedCampusId),
        floorId: parseInt(selectedFloorId),
        roomId: parseInt(selectedRoomId),
        bedId: parseInt(selectedBedId),
        email: email.trim(),
        aadhaar: aadhaar.trim(),
        monthlyRent,
        securityDeposit: securityDeposit || 0,
        initialPayment: 0, // Rent will be PENDING until money is manually collected
        notes,
        photoUrl
      });

      setSuccessData(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to register student.');
    } finally {
      setLoading(false);
    }
  };

  if (successData) {
    return (
      <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl border border-slate-200/80 shadow-xl text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div>
          <h2 className="text-2xl font-black text-slate-900 mb-1">Admission Completed!</h2>
          <p className="text-sm text-slate-600">
            Student <span className="font-bold text-slate-900">{successData.studentName}</span> has been admitted & allocated to bed.
          </p>
        </div>

        {/* Generated Code Display Box */}
        <div className="p-6 bg-slate-900 text-white rounded-2xl border border-slate-800">
          <div className="text-xs text-blue-400 font-bold uppercase tracking-wider mb-1">
            Generated Personal Login Code
          </div>
          <div className="text-4xl font-mono font-black text-amber-400 tracking-widest my-2">
            {successData.personalCode}
          </div>
          <p className="text-xs text-slate-400">
            Provide this personal code to the student. They will use it to complete Phase 2 of their user login.
          </p>
        </div>

        <div className="flex items-center justify-center space-x-4">
          <button
            onClick={() => navigate('/admin/students')}
            className="px-6 py-2.5 bg-slate-900 text-white font-bold text-sm rounded-xl hover:bg-slate-800 transition"
          >
            Go to Student Directory
          </button>
          <button
            onClick={() => {
              setSuccessData(null);
              setName('');
              setFatherName('');
              setStudentMobile('');
              setFatherMobile('');
              fetchOverview();
            }}
            className="px-6 py-2.5 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-500 transition"
          >
            Admit Another Student
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/admin/students')}
        className="text-slate-500 hover:text-slate-900 flex items-center gap-2 text-xs font-bold transition"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Students List
      </button>

      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center space-x-3 mb-6 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <UserPlus className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">NEW STUDENT ADMISSION FORM</h1>
            <p className="text-xs text-slate-500 font-medium">
              Fill in student personal details, contact, room bed allocation, rent and security deposit
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-6">
          {/* Section 1: Personal Information */}
          <div>
            <h3 className="text-xs font-black text-blue-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-1">
              1. Personal & Contact Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Abhi Sharma"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Father's Name *</label>
                <input
                  type="text"
                  required
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  placeholder="e.g. Rajesh Sharma"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Student Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={studentMobile}
                  onChange={(e) => setStudentMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Father's Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={fatherMobile}
                  onChange={(e) => setFatherMobile(e.target.value)}
                  placeholder="Father's contact number"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Date of Birth (DOB) *</label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Entry / Admission Date *</label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email ID (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Aadhaar Card Number (Optional)</label>
                <input
                  type="text"
                  value={aadhaar}
                  onChange={(e) => setAadhaar(e.target.value)}
                  placeholder="12-digit Aadhaar number"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Room & Bed Allocation */}
          <div>
            <h3 className="text-xs font-black text-blue-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-1">
              2. Room & Bed Allocation (Real-time Live Database Availability)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Campus *</label>
                <select
                  value={selectedCampusId}
                  onChange={(e) => setSelectedCampusId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
                >
                  {campuses.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Floor *</label>
                <select
                  value={selectedFloorId}
                  onChange={(e) => setSelectedFloorId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
                >
                  {floors.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs"
                >
                  {rooms.map(r => (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number} ({r.room_type} - {r.available_beds} beds free)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Available Bed *</label>
                <select
                  value={selectedBedId}
                  onChange={(e) => setSelectedBedId(e.target.value)}
                  className="w-full p-2.5 bg-blue-50 border border-blue-300 rounded-xl text-blue-950 font-black text-xs"
                >
                  {beds.length === 0 ? (
                    <option value="">No Bed Free (Room Full)</option>
                  ) : (
                    beds.map(b => (
                      <option key={b.id} value={b.id}>{b.bed_number}</option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Financial Details */}
          <div>
            <h3 className="text-xs font-black text-blue-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-1">
              3. Monthly Rent & Security Deposit
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Rent (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={monthlyRent || ''}
                  onChange={(e) => setMonthlyRent(parseFloat(e.target.value) || 0)}
                  placeholder="e.g. 8000"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Security Deposit (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={securityDeposit || ''}
                  onChange={(e) => setSecurityDeposit(parseFloat(e.target.value) || 0)}
                  placeholder="e.g. 5000"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Rent & Deposit Status Clarification */}
            <div className="mt-4 p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-3">
              <span className="text-lg leading-none">⚠️</span>
              <div>
                <span className="font-bold">Rent Auto-Paid Nahi Hoga (Strictly PENDING Rahega):</span>
                <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                  Student register hone par pehle mahine ka rent <strong>PENDING (₹0 Paid)</strong> darj hoga. Jab student cash ya online paise dega, tab aap <strong>'Rent & Fees'</strong> desk se payment entry karke official receipt print karenge.
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs">
              {!isFormValid ? (
                <span className="text-amber-600 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 inline-block animate-pulse"></span>
                  Saare mandatory (*) fields bharne ke baad hi Submit button activate hoga aur Enter chalega.
                </span>
              ) : (
                <span className="text-emerald-600 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                  Saari mandatory details poori hain. Ab aap Submit kar sakte hain.
                </span>
              )}
            </div>

            <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => navigate('/admin/students')}
                className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !isFormValid}
                className={`px-6 py-2.5 font-bold text-xs rounded-xl shadow-lg transition flex items-center gap-2 ${
                  !isFormValid || loading
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none border border-slate-300/60'
                    : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30 cursor-pointer'
                }`}
              >
                {loading ? 'Registering & Allocating...' : 'Submit & Generate Code'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
