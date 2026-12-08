# System Architecture & Security Overview

## 1. Database Schema (14 Normalized Tables)
- `users`: Central authentication table (`ADMIN`, `STUDENT`, `STAFF`) with bcrypt hashes.
- `students`, `admins`, `mess_staff`: Role-specific profiles linked 1-to-1 with `users`.
- `hostels`, `hostel_blocks`, `rooms`: Campus hostel hierarchy with capacity & occupancy tracking.
- `meal_menus`, `menu_items`: Date + meal-type menus (`BREAKFAST`, `LUNCH`, `SNACKS`, `DINNER`), booking windows, collection windows, and portion caps.
- `bookings`: Meal reservations with `CONFIRMED`, `PENDING`, `COLLECTED`, `CANCELLED`, `EXPIRED` statuses and `active_slot_key` unique constraint (`student_id:date:meal_type`) preventing concurrent duplicate bookings.
- `booking_qr_tokens`: Single-use opaque tokens with SHA-256 `token_hash` and expiry timestamp.
- `food_verifications`: Counter verification records with `success_lock_key` unique constraint (`COLLECTED:<booking_id>`) guaranteeing a booking can never be collected twice.
- `notifications`, `audit_logs`: In-app alerts and security/operational audit trail.

## 2. Security Controls
- **Zero Self-Registration**: Only admins create student and staff accounts. Inactive/suspended accounts are rejected at login and on every authenticated request.
- **QR Privacy**: QR payloads store `CMQR.<urlsafe_nonce>.<hmac_sha256_sig>` — no student name, ID, room, or email is embedded in the QR code.
- **Atomic Concurrency Safety**:
  - Meal quota decrements use conditional `UPDATE meal_menus SET available_quantity = available_quantity - 1 WHERE id = :id AND available_quantity > 0`.
  - Collection confirmation uses conditional `UPDATE bookings SET status = 'COLLECTED' WHERE id = :id AND status = 'CONFIRMED'` and `UPDATE booking_qr_tokens SET is_used = TRUE WHERE booking_id = :id AND is_used = FALSE`.
- **Rate Limiting**: Sliding-window per-IP/staff rate limiting protects `/api/auth/login` and `/api/verification/*`.
