import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Modal } from '../../components/Modal';
import { Student } from '../../types';
import { ArrowRightLeft } from 'lucide-react';

interface RoomChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
  onSuccess: () => void;
}

export const RoomChangeModal: React.FC<RoomChangeModalProps> = ({
  isOpen,
  onClose,
  student,
  onSuccess
}) => {
  const [campuses, setCampuses] = useState<any[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string>('');
  const [floors, setFloors] = useState<any[]>([]);
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [beds, setBeds] = useState<any[]>([]);
  const [selectedBedId, setSelectedBedId] = useState<string>('');
  const [reason, setReason] = useState<string>('Student Room Change Request');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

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
    if (isOpen) fetchOverview();
  }, [isOpen]);

  useEffect(() => {
    if (selectedCampusId) {
      const camp = campuses.find(c => String(c.id) === selectedCampusId);
      if (camp) {
        setFloors(camp.floors || []);
        if (camp.floors?.length > 0) setSelectedFloorId(String(camp.floors[0].id));
      }
    }
  }, [selectedCampusId, campuses]);

  useEffect(() => {
    if (selectedFloorId) {
      const fl = floors.find(f => String(f.id) === selectedFloorId);
      if (fl) {
        setRooms(fl.rooms || []);
        if (fl.rooms?.length > 0) setSelectedRoomId(String(fl.rooms[0].id));
        else setSelectedRoomId('');
      }
    }
  }, [selectedFloorId, floors]);

  useEffect(() => {
    if (selectedRoomId) {
      const rm = rooms.find(r => String(r.id) === selectedRoomId);
      if (rm) {
        const availBeds = rm.beds?.filter((b: any) => b.is_occupied === 0) || [];
        setBeds(availBeds);
        if (availBeds.length > 0) setSelectedBedId(String(availBeds[0].id));
        else setSelectedBedId('');
      }
    }
  }, [selectedRoomId, rooms]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBedId) {
      setError('Please select an available bed in the target room.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post(`/students/${student.id}/change-room`, {
        newCampusId: parseInt(selectedCampusId),
        newFloorId: parseInt(selectedFloorId),
        newRoomId: parseInt(selectedRoomId),
        newBedId: parseInt(selectedBedId),
        reason
      });

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to change student room.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Change Room: ${student.name}`} maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Current Allocation Box */}
        <div className="p-3 bg-slate-100 rounded-xl border border-slate-200">
          <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">Current Room & Bed</div>
          <div className="font-extrabold text-slate-900 text-sm">
            {student.campus_name || 'Campus 1'} - Room {student.room_number || 'N/A'} ({student.bed_number || 'N/A'})
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-bold">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Select New Campus *</label>
            <select
              value={selectedCampusId}
              onChange={(e) => setSelectedCampusId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold"
            >
              {campuses.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Select New Floor *</label>
            <select
              value={selectedFloorId}
              onChange={(e) => setSelectedFloorId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold"
            >
              {floors.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Select New Room *</label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold"
            >
              {rooms.map(r => (
                <option key={r.id} value={r.id}>
                  Room {r.room_number} ({r.room_type} - {r.available_beds} beds available)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Select Available Bed *</label>
            <select
              value={selectedBedId}
              onChange={(e) => setSelectedBedId(e.target.value)}
              className="w-full p-2.5 bg-blue-50 border border-blue-300 text-blue-950 font-black rounded-xl"
            >
              {beds.length === 0 ? (
                <option value="">No Free Bed Available in Selected Room</option>
              ) : (
                beds.map(b => (
                  <option key={b.id} value={b.id}>{b.bed_number}</option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Reason for Room Change</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Moved to 1st Floor by student request"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !selectedBedId}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md transition flex items-center gap-1.5"
          >
            <ArrowRightLeft className="w-4 h-4" /> Reallocate Room
          </button>
        </div>
      </form>
    </Modal>
  );
};
