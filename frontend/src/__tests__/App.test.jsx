import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import * as apiModule from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual('../services/api');
  return {
    ...actual,
    authAPI: {
      login: vi.fn(),
      logout: vi.fn(),
      me: vi.fn(),
      updateProfile: vi.fn(),
      changePassword: vi.fn(),
    },
    dashboardAPI: {
      student: vi.fn(),
      admin: vi.fn(),
      staff: vi.fn(),
    },
    bookingAPI: {
      create: vi.fn(),
      my: vi.fn(),
      listAll: vi.fn(),
      get: vi.fn(),
      cancel: vi.fn(),
      downloadQr: vi.fn(),
    },
    verificationAPI: {
      scan: vi.fn(),
      manual: vi.fn(),
      confirm: vi.fn(),
      history: vi.fn(),
    },
    notificationAPI: {
      list: vi.fn().mockResolvedValue({ data: { unread_count: 0, items: [] } }),
      markRead: vi.fn(),
      markAllRead: vi.fn(),
    },
  };
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('CampusMess Frontend Workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    apiModule.notificationAPI.list.mockResolvedValue({ data: { unread_count: 0, items: [] } });
  });

  it('renders login page and signs in a student into dashboard', async () => {
    apiModule.authAPI.login.mockResolvedValue({
      data: {
        access_token: 'jwt-demo-token',
        user: {
          id: 4,
          email: 'aarav.sharma@college.edu',
          role: 'STUDENT',
          is_active: true,
          full_name: 'Aarav Sharma',
          identifier: 'STU2026001',
        },
      },
    });
    apiModule.dashboardAPI.student.mockResolvedValue({
      data: {
        today: '2026-12-08',
        student: {
          id: 1,
          student_id: 'STU2026001',
          full_name: 'Aarav Sharma',
          hostel_name: 'Emerald Boys Hostel',
          hostel_block: 'Block A',
          room_number: '101',
        },
        total_meals_booked_today: 1,
        meals_collected_today: 0,
        pending_collections_today: 1,
        available_meals_today: 2,
        unread_notifications: 0,
        today_menus: [
          {
            id: 10,
            menu_date: '2026-12-08',
            meal_type: 'DINNER',
            food_name: 'Chapati & Chana Masala',
            description: 'Healthy dinner',
            available_quantity: 120,
            booking_start_time: '10:00:00',
            booking_deadline: '21:30:00',
            collection_start_time: '19:00:00',
            collection_end_time: '22:30:00',
            booking_open: true,
            items: [],
          },
        ],
        upcoming_bookings: [],
        recent_history: [],
      },
    });

    renderAt('/login');
    expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Student Demo'));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Aarav Sharma/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Chapati & Chana Masala/i)).toBeInTheDocument();
  });

  it('supports staff manual verification workflow', async () => {
    localStorage.setItem('mess_access_token', 'staff-jwt');
    localStorage.setItem(
      'mess_user',
      JSON.stringify({
        id: 2,
        email: 'staff1@college.edu',
        role: 'STAFF',
        full_name: 'Ramesh Gowda',
        identifier: 'STAFF001',
      })
    );
    apiModule.authAPI.me.mockResolvedValue({
      data: {
        id: 2,
        email: 'staff1@college.edu',
        role: 'STAFF',
        full_name: 'Ramesh Gowda',
        identifier: 'STAFF001',
      },
    });
    apiModule.verificationAPI.manual.mockResolvedValue({
      data: {
        valid: true,
        can_collect: true,
        message: 'Valid booking ready for food collection.',
        booking: {
          id: 55,
          booking_reference: 'MESS-261208-0055',
          booking_date: '2026-12-08',
          meal_type: 'DINNER',
          status: 'CONFIRMED',
          student: {
            full_name: 'Aarav Sharma',
            student_id: 'STU2026001',
            hostel_name: 'Emerald Boys Hostel',
            hostel_block: 'Block A',
            room_number: '101',
          },
          menu: {
            food_name: 'Chapati & Chana Masala',
          },
        },
      },
    });
    apiModule.verificationAPI.confirm.mockResolvedValue({
      data: {
        valid: true,
        can_collect: false,
        message: 'Food collection confirmed for Aarav Sharma.',
        booking: {
          id: 55,
          booking_reference: 'MESS-261208-0055',
          booking_date: '2026-12-08',
          meal_type: 'DINNER',
          status: 'COLLECTED',
          student: {
            full_name: 'Aarav Sharma',
            student_id: 'STU2026001',
            hostel_name: 'Emerald Boys Hostel',
            hostel_block: 'Block A',
            room_number: '101',
          },
          menu: {
            food_name: 'Chapati & Chana Masala',
          },
        },
      },
    });

    renderAt('/staff/manual');
    const input = await screen.findByPlaceholderText(/MESS-261208-0001/i);
    fireEvent.change(input, { target: { value: 'MESS-261208-0055' } });
    fireEvent.click(screen.getByRole('button', { name: /Retrieve Booking Details/i }));

    await waitFor(() => {
      expect(screen.getByText(/Valid booking ready for food collection/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Confirm Food Collection/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Food collection confirmed for Aarav Sharma/i).length).toBeGreaterThan(0);
    });
  });

  it('supports student meal booking flow to confirmation page', async () => {
    localStorage.setItem('mess_access_token', 'student-jwt');
    localStorage.setItem(
      'mess_user',
      JSON.stringify({
        id: 4,
        email: 'aarav.sharma@college.edu',
        role: 'STUDENT',
        full_name: 'Aarav Sharma',
        identifier: 'STU2026001',
      })
    );
    apiModule.authAPI.me.mockResolvedValue({
      data: {
        id: 4,
        email: 'aarav.sharma@college.edu',
        role: 'STUDENT',
        full_name: 'Aarav Sharma',
        identifier: 'STU2026001',
      },
    });
    apiModule.menuAPI = {
      list: vi.fn().mockResolvedValue({
        data: [
          {
            id: 22,
            menu_date: '2026-12-08',
            meal_type: 'DINNER',
            food_name: 'Kadai Paneer & Phulka',
            description: 'Fresh dinner',
            available_quantity: 50,
            booking_start_time: '10:00:00',
            booking_deadline: '21:30:00',
            collection_start_time: '19:00:00',
            collection_end_time: '22:30:00',
            booking_open: true,
            items: [],
          },
        ],
      }),
    };
    apiModule.bookingAPI.create.mockResolvedValue({
      data: {
        id: 88,
        booking_reference: 'MESS-261208-0088',
        booking_date: '2026-12-08',
        meal_type: 'DINNER',
        status: 'CONFIRMED',
        qr_image_data_url: 'data:image/png;base64,iVBORw0KGgo=',
        menu: { food_name: 'Kadai Paneer & Phulka' },
      },
    });

    renderAt('/student/book/22');
    const confirmBtn = await screen.findByRole('button', { name: /Confirm & Generate QR Pass/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByText(/Meal Booking Confirmed!/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/MESS-261208-0088/i)).toBeInTheDocument();
  });

  it('blocks student from accessing admin routes', async () => {
    localStorage.setItem('mess_access_token', 'student-jwt');
    localStorage.setItem(
      'mess_user',
      JSON.stringify({
        id: 4,
        email: 'aarav.sharma@college.edu',
        role: 'STUDENT',
        full_name: 'Aarav Sharma',
        identifier: 'STU2026001',
      })
    );
    apiModule.authAPI.me.mockResolvedValue({
      data: {
        id: 4,
        email: 'aarav.sharma@college.edu',
        role: 'STUDENT',
        full_name: 'Aarav Sharma',
        identifier: 'STU2026001',
      },
    });

    renderAt('/admin/dashboard');
    await waitFor(() => {
      expect(screen.getByText(/Unauthorized Access/i)).toBeInTheDocument();
    });
  });
});
