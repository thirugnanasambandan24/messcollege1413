import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, UtensilsCrossed } from 'lucide-react';
import { menuAPI } from '../../services/api';
import MealCard from '../../components/MealCard';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function DailyMenuPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [mealFilter, setMealFilter] = useState('');
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (selectedDate) params.menu_date = selectedDate;
        if (mealFilter) params.meal_type = mealFilter;
        const { data } = await menuAPI.list(params);
        setMenus(data);
      } catch {
        showToast('Failed to load food menus', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [selectedDate, mealFilter, showToast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Food Menu</h1>
          <p className="text-sm text-slate-500">Browse active hostel meals and check availability before deadlines.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="input-field pl-9 w-44"
            />
          </div>
          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="input-field w-40"
          >
            <option value="">All Meals</option>
            <option value="BREAKFAST">Breakfast</option>
            <option value="LUNCH">Lunch</option>
            <option value="SNACKS">Snacks</option>
            <option value="DINNER">Dinner</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching menus..." />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No menus available for this date"
          description="Try choosing today or one of the upcoming days in the date selector."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {menus.map((m) => (
            <MealCard key={m.id} menu={m} onBook={(item) => navigate(`/student/book/${item.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
}
