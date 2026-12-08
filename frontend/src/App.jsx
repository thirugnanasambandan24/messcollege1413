import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './routes/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import UnauthorizedPage from './pages/UnauthorizedPage';
import NotFoundPage from './pages/NotFoundPage';

import StudentDashboard from './pages/student/StudentDashboard';
import StudentProfilePage from './pages/student/StudentProfilePage';
import DailyMenuPage from './pages/student/DailyMenuPage';
import MealBookingPage from './pages/student/MealBookingPage';
import BookingConfirmationPage from './pages/student/BookingConfirmationPage';
import MyBookingsPage from './pages/student/MyBookingsPage';
import BookingQRCodePage from './pages/student/BookingQRCodePage';

import AdminDashboard from './pages/admin/AdminDashboard';
import StudentManagementPage from './pages/admin/StudentManagementPage';
import AddStudentPage from './pages/admin/AddStudentPage';
import EditStudentPage from './pages/admin/EditStudentPage';
import MenuManagementPage from './pages/admin/MenuManagementPage';
import AddMenuPage from './pages/admin/AddMenuPage';
import BookingManagementPage from './pages/admin/BookingManagementPage';
import StaffManagementPage from './pages/admin/StaffManagementPage';
import HostelManagementPage from './pages/admin/HostelManagementPage';
import ReportsPage from './pages/admin/ReportsPage';

import StaffDashboard from './pages/staff/StaffDashboard';
import QRScannerPage from './pages/staff/QRScannerPage';
import ManualVerificationPage from './pages/staff/ManualVerificationPage';
import VerificationHistoryPage from './pages/staff/VerificationHistoryPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'STAFF') return <Navigate to="/staff/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Shared Authenticated Routes */}
      <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN', 'STAFF']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Student Routes */}
      <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/student/dashboard" element={<StudentDashboard />} />
          <Route path="/student/profile" element={<StudentProfilePage />} />
          <Route path="/student/menu" element={<DailyMenuPage />} />
          <Route path="/student/book" element={<MealBookingPage />} />
          <Route path="/student/book/:menuId" element={<MealBookingPage />} />
          <Route path="/student/bookings" element={<MyBookingsPage />} />
          <Route path="/student/bookings/:bookingId/confirmed" element={<BookingConfirmationPage />} />
          <Route path="/student/bookings/:bookingId/qr" element={<BookingQRCodePage />} />
        </Route>
      </Route>

      {/* Admin Routes */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/students" element={<StudentManagementPage />} />
          <Route path="/admin/students/new" element={<AddStudentPage />} />
          <Route path="/admin/students/:studentId/edit" element={<EditStudentPage />} />
          <Route path="/admin/menus" element={<MenuManagementPage />} />
          <Route path="/admin/menus/new" element={<AddMenuPage />} />
          <Route path="/admin/bookings" element={<BookingManagementPage />} />
          <Route path="/admin/staff" element={<StaffManagementPage />} />
          <Route path="/admin/hostels" element={<HostelManagementPage />} />
          <Route path="/admin/reports" element={<ReportsPage />} />
        </Route>
      </Route>

      {/* Mess Staff Routes */}
      <Route element={<ProtectedRoute allowedRoles={['STAFF']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/staff/dashboard" element={<StaffDashboard />} />
          <Route path="/staff/scanner" element={<QRScannerPage />} />
          <Route path="/staff/manual" element={<ManualVerificationPage />} />
          <Route path="/staff/history" element={<VerificationHistoryPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
