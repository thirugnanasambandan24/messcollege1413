import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { menuAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AddMenuPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    menu_date: new Date().toISOString().slice(0, 10),
    meal_type: 'LUNCH',
    food_name: '',
    description: '',
    image_url: '',
    max_quantity: 250,
    booking_start_time: '06:00',
    booking_deadline: '11:30',
    collection_start_time: '12:15',
    collection_end_time: '14:30',
    is_active: true,
  });
  const [items, setItems] = useState([
    { item_name: '', category: 'MAIN', dietary_tag: 'VEG', calories: 350, is_available: true },
  ]);

  const addItemRow = () =>
    setItems([...items, { item_name: '', category: 'SIDE', dietary_tag: 'VEG', calories: 150, is_available: true }]);

  const removeItemRow = (idx) => setItems(items.filter((_, i) => i !== idx));

  const updateItem = (idx, key, val) => {
    const next = [...items];
    next[idx] = { ...next[idx], [key]: val };
    setItems(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanItems = items
        .filter((it) => it.item_name.trim())
        .map((it) => ({ ...it, calories: it.calories ? Number(it.calories) : null }));
      await menuAPI.create({
        ...form,
        max_quantity: form.max_quantity ? Number(form.max_quantity) : null,
        available_quantity: form.max_quantity ? Number(form.max_quantity) : null,
        image_url: form.image_url.trim() || null,
        items: cleanItems,
      });
      showToast('Food menu created successfully');
      navigate('/admin/menus');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to create menu', 'error');
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="max-w-3xl space-y-6">
      <button onClick={() => navigate('/admin/menus')} className="btn-secondary px-3 py-1.5 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Menus
      </button>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Create Daily Food Menu</h1>
        <p className="text-sm text-slate-500">Define meal timings, quantity cap, and included food items.</p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Menu Date *</label>
            <input type="date" required value={form.menu_date} onChange={set('menu_date')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Meal Type *</label>
            <select value={form.meal_type} onChange={set('meal_type')} className="input-field">
              <option value="BREAKFAST">BREAKFAST</option>
              <option value="LUNCH">LUNCH</option>
              <option value="SNACKS">SNACKS</option>
              <option value="DINNER">DINNER</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Food Name *</label>
            <input
              required
              value={form.food_name}
              onChange={set('food_name')}
              placeholder="e.g., South Indian Full Meals"
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={set('description')}
              className="input-field"
              placeholder="Brief overview of the meal..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Image URL (Optional)</label>
            <input value={form.image_url} onChange={set('image_url')} placeholder="https://..." className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Max Quantity (Leave blank for unlimited)</label>
            <input type="number" min="1" value={form.max_quantity} onChange={set('max_quantity')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Booking Start Time *</label>
            <input type="time" required value={form.booking_start_time} onChange={set('booking_start_time')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Booking Deadline *</label>
            <input type="time" required value={form.booking_deadline} onChange={set('booking_deadline')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Collection Start *</label>
            <input type="time" required value={form.collection_start_time} onChange={set('collection_start_time')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Collection End *</label>
            <input type="time" required value={form.collection_end_time} onChange={set('collection_end_time')} className="input-field" />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Menu Items</h2>
            <button type="button" onClick={addItemRow} className="btn-secondary px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </button>
          </div>
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input
                value={it.item_name}
                onChange={(e) => updateItem(idx, 'item_name', e.target.value)}
                placeholder="Item name (e.g., Paneer Curry)"
                className="input-field sm:col-span-5"
              />
              <select
                value={it.category}
                onChange={(e) => updateItem(idx, 'category', e.target.value)}
                className="input-field sm:col-span-3"
              >
                <option value="MAIN">MAIN</option>
                <option value="SIDE">SIDE</option>
                <option value="BEVERAGE">BEVERAGE</option>
                <option value="DESSERT">DESSERT</option>
              </select>
              <select
                value={it.dietary_tag}
                onChange={(e) => updateItem(idx, 'dietary_tag', e.target.value)}
                className="input-field sm:col-span-3"
              >
                <option value="VEG">VEG</option>
                <option value="VEGAN">VEGAN</option>
                <option value="EGG">EGG</option>
                <option value="NON_VEG">NON_VEG</option>
              </select>
              <button
                type="button"
                onClick={() => removeItemRow(idx)}
                className="sm:col-span-1 rounded-xl border border-rose-200 p-2.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4 mx-auto" />
              </button>
            </div>
          ))}
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <UtensilsCrossed className="h-4 w-4" />
          {saving ? 'Publishing Menu...' : 'Publish Food Menu'}
        </button>
      </form>
    </div>
  );
}
