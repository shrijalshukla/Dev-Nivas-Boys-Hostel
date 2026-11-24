import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Campus, Room, Bed } from '../../types';
import { Modal } from '../../components/Modal';
import { Building2, BedDouble, UserCheck, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

export const RoomsAllocationPage: React.FC = () => {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCampusId, setActiveCampusId] = useState<number>(0);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await api.get('/rooms/overview');
      setCampuses(res.data.campuses || []);
      if (res.data.campuses?.length > 0) {
        setActiveCampusId(res.data.campuses[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const currentCampus = campuses.find(c => c.id === activeCampusId) || campuses[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-indigo-600" /> Rooms & Bed Allocations Grid
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            56 Rooms • 140 Beds Total • Live database occupancy tracking across Campus 1 and Campus 2
          </p>
        </div>

        {/* Campus Tabs Switcher */}
        <div className="flex items-center space-x-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
          {campuses.map(c => (
            <button
              key={c.id}
              onClick={() => setActiveCampusId(c.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                activeCampusId === c.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.name} ({c.occupiedBeds}/{c.totalBeds} Beds)
            </button>
          ))}
        </div>
      </div>

      {/* Campus Summary Pill */}
      {currentCampus && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400 font-medium">{currentCampus.name} Capacity</div>
              <div className="text-2xl font-black text-white">{currentCampus.totalBeds} Beds</div>
            </div>
            <BedDouble className="w-8 h-8 text-blue-400 opacity-60" />
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400 font-medium">Occupied Beds</div>
              <div className="text-2xl font-black text-emerald-400">{currentCampus.occupiedBeds} Occupied</div>
            </div>
            <UserCheck className="w-8 h-8 text-emerald-400 opacity-60" />
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400 font-medium">Available Beds Free</div>
              <div className="text-2xl font-black text-amber-400">{currentCampus.availableBeds} Free</div>
            </div>
            <Sparkles className="w-8 h-8 text-amber-400 opacity-60" />
          </div>
        </div>
      )}

      {/* Floor Sections & Room Grid Cards */}
      {loading ? (
        <div className="p-8 text-center text-slate-400">Loading room structure...</div>
      ) : !currentCampus ? (
        <div className="p-8 text-center text-slate-400">No campus configuration found.</div>
      ) : (
        <div className="space-y-8">
          {currentCampus.floors.map(floor => (
            <div key={floor.id} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-blue-600"></span> {floor.name}
                </h3>
                <span className="text-xs font-bold text-slate-400">
                  {floor.rooms.length} Rooms Total
                </span>
              </div>

              {/* Room Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {floor.rooms.map(room => {
                  const statusColors = {
                    EMPTY: 'bg-slate-100 border-slate-200 text-slate-700',
                    'PARTIALLY OCCUPIED': 'bg-amber-50/70 border-amber-300/80 text-amber-900',
                    FULL: 'bg-emerald-50/70 border-emerald-300/80 text-emerald-900'
                  };

                  const badgeColors = {
                    EMPTY: 'bg-slate-200 text-slate-700',
                    'PARTIALLY OCCUPIED': 'bg-amber-200 text-amber-900 font-black',
                    FULL: 'bg-emerald-200 text-emerald-900 font-black'
                  };

                  return (
                    <div
                      key={room.id}
                      onClick={() => setSelectedRoom(room)}
                      className={`p-4 rounded-2xl border-2 transition transform hover:-translate-y-1 hover:shadow-md cursor-pointer relative overflow-hidden ${statusColors[room.status]}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-lg font-black text-slate-900">Room {room.room_number}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold ${badgeColors[room.status]}`}>
                          {room.status}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div>Capacity: <strong className="text-slate-900">{room.capacity} Beds ({room.room_type})</strong></div>
                        <div>Occupancy: <strong className="text-slate-900">{room.occupied_beds} / {room.capacity} Beds</strong></div>
                        <div className="font-bold text-blue-900 pt-1">Rent: ₹{room.rent_amount.toLocaleString()}/mo</div>
                      </div>

                      {/* Bed Indicators */}
                      <div className="mt-3 flex items-center space-x-1.5 pt-2 border-t border-slate-200/60">
                        {room.beds?.map(b => (
                          <div
                            key={b.id}
                            title={b.is_occupied ? `Occupied by ${b.student_name || 'Student'}` : 'Available Bed'}
                            className={`flex-1 h-2 rounded-full ${b.is_occupied ? 'bg-emerald-600' : 'bg-slate-300'}`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Room Details Modal */}
      {selectedRoom && (
        <Modal
          isOpen={!!selectedRoom}
          onClose={() => setSelectedRoom(null)}
          title={`Room ${selectedRoom.room_number} Details (${selectedRoom.room_type})`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-extrabold text-slate-900 text-base">Room {selectedRoom.room_number}</div>
                <div className="text-slate-500 font-medium">Monthly Rent: ₹{selectedRoom.rent_amount.toLocaleString()}</div>
              </div>
              <div className="text-right">
                <span className="px-3 py-1 bg-blue-100 text-blue-900 font-black rounded-full text-xs">
                  {selectedRoom.occupied_beds} / {selectedRoom.capacity} Beds Occupied
                </span>
              </div>
            </div>

            <h4 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-1">Current Bed Occupants</h4>

            <div className="space-y-2">
              {selectedRoom.beds?.map((bed: Bed) => (
                <div
                  key={bed.id}
                  className={`p-3 rounded-xl border flex items-center justify-between ${
                    bed.is_occupied ? 'bg-emerald-50/80 border-emerald-200' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center ${
                      bed.is_occupied ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-600'
                    }`}>
                      <BedDouble className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{bed.bed_number}</div>
                      {bed.is_occupied ? (
                        <div className="text-[11px] text-emerald-800 font-semibold">
                          Occupant: {bed.student_name} ({bed.student_mobile})
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic">Bed Available for Allocation</div>
                      )}
                    </div>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-full font-extrabold text-[10px] ${
                    bed.is_occupied ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {bed.is_occupied ? 'OCCUPIED' : 'FREE'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
