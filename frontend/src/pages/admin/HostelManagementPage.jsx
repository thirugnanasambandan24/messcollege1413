import React, { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { hostelAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function HostelManagementPage() {
  const { showToast } = useToast();
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hostelForm, setHostelForm] = useState({ name: '', code: '', gender_type: 'CO_ED', total_capacity: 200, warden_name: '' });
  const [blockForm, setBlockForm] = useState({ hostel_id: '', block_name: '', floors: 3, capacity: 100 });
  const [roomForm, setRoomForm] = useState({ block_id: '', room_number: '', floor: 1, capacity: 3 });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await hostelAPI.listHostels();
      setHostels(data);
      if (data.length > 0 && !blockForm.hostel_id) {
        setBlockForm((b) => ({ ...b, hostel_id: data[0].id }));
      }
    } catch {
      showToast('Failed to load hostels', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addHostel = async (e) => {
    e.preventDefault();
    try {
      await hostelAPI.createHostel({ ...hostelForm, total_capacity: Number(hostelForm.total_capacity) });
      showToast('Hostel added');
      setHostelForm({ name: '', code: '', gender_type: 'CO_ED', total_capacity: 200, warden_name: '' });
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to add hostel', 'error');
    }
  };

  const addBlock = async (e) => {
    e.preventDefault();
    try {
      await hostelAPI.createBlock({
        ...blockForm,
        hostel_id: Number(blockForm.hostel_id),
        floors: Number(blockForm.floors),
        capacity: Number(blockForm.capacity),
      });
      showToast('Block added');
      setBlockForm((b) => ({ ...b, block_name: '' }));
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to add block', 'error');
    }
  };

  const addRoom = async (e) => {
    e.preventDefault();
    try {
      await hostelAPI.createRoom({
        ...roomForm,
        block_id: Number(roomForm.block_id),
        floor: Number(roomForm.floor),
        capacity: Number(roomForm.capacity),
      });
      showToast('Room added');
      setRoomForm((r) => ({ ...r, room_number: '' }));
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to add room', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading hostels & blocks..." />;

  const allBlocks = hostels.flatMap((h) => h.blocks.map((b) => ({ ...b, hostelName: h.name })));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hostel, Block &amp; Room Management</h1>
        <p className="text-sm text-slate-500">Manage residential buildings, wings, and student room capacities.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={addHostel} className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Add Hostel</h2>
          <input required placeholder="Hostel Name" value={hostelForm.name} onChange={(e) => setHostelForm({ ...hostelForm, name: e.target.value })} className="input-field" />
          <input required placeholder="Code (e.g. RUBY-B)" value={hostelForm.code} onChange={(e) => setHostelForm({ ...hostelForm, code: e.target.value })} className="input-field" />
          <select value={hostelForm.gender_type} onChange={(e) => setHostelForm({ ...hostelForm, gender_type: e.target.value })} className="input-field">
            <option value="BOYS">BOYS</option>
            <option value="GIRLS">GIRLS</option>
            <option value="CO_ED">CO_ED</option>
          </select>
          <input placeholder="Warden Name" value={hostelForm.warden_name} onChange={(e) => setHostelForm({ ...hostelForm, warden_name: e.target.value })} className="input-field" />
          <button type="submit" className="btn-primary w-full text-xs">
            <Plus className="h-4 w-4" /> Create Hostel
          </button>
        </form>

        <form onSubmit={addBlock} className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Add Block</h2>
          <select required value={blockForm.hostel_id} onChange={(e) => setBlockForm({ ...blockForm, hostel_id: e.target.value })} className="input-field">
            <option value="">Select Hostel</option>
            {hostels.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
          <input required placeholder="Block Name (e.g. Block E)" value={blockForm.block_name} onChange={(e) => setBlockForm({ ...blockForm, block_name: e.target.value })} className="input-field" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="1" placeholder="Floors" value={blockForm.floors} onChange={(e) => setBlockForm({ ...blockForm, floors: e.target.value })} className="input-field" />
            <input type="number" min="1" placeholder="Capacity" value={blockForm.capacity} onChange={(e) => setBlockForm({ ...blockForm, capacity: e.target.value })} className="input-field" />
          </div>
          <button type="submit" className="btn-navy w-full text-xs">
            <Plus className="h-4 w-4" /> Add Block
          </button>
        </form>

        <form onSubmit={addRoom} className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Add Room</h2>
          <select required value={roomForm.block_id} onChange={(e) => setRoomForm({ ...roomForm, block_id: e.target.value })} className="input-field">
            <option value="">Select Block</option>
            {allBlocks.map((b) => (
              <option key={b.id} value={b.id}>{b.hostelName} — {b.block_name}</option>
            ))}
          </select>
          <input required placeholder="Room Number (e.g. 105)" value={roomForm.room_number} onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })} className="input-field" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" placeholder="Floor" value={roomForm.floor} onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })} className="input-field" />
            <input type="number" min="1" placeholder="Capacity" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} className="input-field" />
          </div>
          <button type="submit" className="btn-primary w-full text-xs">
            <Plus className="h-4 w-4" /> Add Room
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {hostels.map((h) => (
          <div key={h.id} className="card-surface p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-slate-900 p-2.5 text-white">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{h.name}</h3>
                  <p className="text-xs text-slate-500">
                    Code: {h.code} • {h.gender_type} • Warden: {h.warden_name || 'Assigned'}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                Cap: {h.total_capacity}
              </span>
            </div>

            <div className="space-y-2.5">
              {h.blocks.map((b) => (
                <div key={b.id} className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/70">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>{b.block_name} ({b.floors} floors)</span>
                    <span>{b.rooms.length} rooms</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {b.rooms.map((r) => (
                      <span
                        key={r.id}
                        className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        Rm {r.room_number} ({r.occupied_count}/{r.capacity})
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
