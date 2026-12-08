import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('mess_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('mess_access_token');
      localStorage.removeItem('mess_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.post('/auth/change-password', data),
};

export const studentAPI = {
  list: (params) => api.get('/students', { params }),
  get: (id) => api.get(`/students/${id}`),
  create: (data) => api.post('/students', data),
  update: (id, data) => api.put(`/students/${id}`, data),
  remove: (id, permanent = false) => api.delete(`/students/${id}`, { params: { permanent } }),
  importFile: (formData) =>
    api.post('/students/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadTemplate: () => api.get('/students/import-template', { responseType: 'blob' }),
};

export const hostelAPI = {
  listHostels: () => api.get('/hostels'),
  createHostel: (data) => api.post('/hostels', data),
  deleteHostel: (id) => api.delete(`/hostels/${id}`),
  createBlock: (data) => api.post('/hostels/blocks', data),
  deleteBlock: (id) => api.delete(`/hostels/blocks/${id}`),
  createRoom: (data) => api.post('/hostels/rooms', data),
  deleteRoom: (id) => api.delete(`/hostels/rooms/${id}`),
  listStaff: () => api.get('/staff'),
  createStaff: (data) => api.post('/staff', data),
  updateStaff: (id, data) => api.put(`/staff/${id}`, data),
  deleteStaff: (id) => api.delete(`/staff/${id}`),
};

export const menuAPI = {
  list: (params) => api.get('/menus', { params }),
  today: () => api.get('/menus/today'),
  create: (data) => api.post('/menus', data),
  update: (id, data) => api.put(`/menus/${id}`, data),
  remove: (id) => api.delete(`/menus/${id}`),
};

export const bookingAPI = {
  create: (data) => api.post('/bookings', data),
  my: (params) => api.get('/bookings/my', { params }),
  listAll: (params) => api.get('/bookings', { params }),
  get: (id) => api.get(`/bookings/${id}`),
  cancel: (id, reason = '') => api.post(`/bookings/${id}/cancel`, { reason }),
  downloadQr: (id) => api.get(`/bookings/${id}/qr-download`, { responseType: 'blob' }),
};

export const verificationAPI = {
  scan: (data) => api.post('/verification/scan', data),
  manual: (data) => api.post('/verification/manual', data),
  confirm: (bookingId, data) => api.post(`/verification/${bookingId}/confirm`, data),
  history: (params) => api.get('/verification/history', { params }),
};

export const dashboardAPI = {
  student: () => api.get('/dashboard/student'),
  admin: (params) => api.get('/dashboard/admin', { params }),
  staff: () => api.get('/dashboard/staff'),
};

export const notificationAPI = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
  auditLogs: (params) => api.get('/audit-logs', { params }),
};

export const reportAPI = {
  daily: (params) => api.get('/reports/daily', { params, responseType: params?.format && params.format !== 'json' ? 'blob' : 'json' }),
  weekly: (params) => api.get('/reports/weekly', { params, responseType: params?.format && params.format !== 'json' ? 'blob' : 'json' }),
  monthly: (params) => api.get('/reports/monthly', { params, responseType: params?.format && params.format !== 'json' ? 'blob' : 'json' }),
  mealSummary: (params) => api.get('/reports/meal-summary', { params, responseType: params?.format && params.format !== 'json' ? 'blob' : 'json' }),
};

export default api;
