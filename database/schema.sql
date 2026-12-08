-- College Hostel Mess Food Booking & Verification System
-- Standard SQL Schema (PostgreSQL / MySQL compatible reference)

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'STUDENT', 'STAFF')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE hostels (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    code VARCHAR(30) NOT NULL UNIQUE,
    gender_type VARCHAR(20) NOT NULL DEFAULT 'CO_ED',
    total_capacity INTEGER NOT NULL DEFAULT 0,
    warden_name VARCHAR(120) NULL,
    contact_number VARCHAR(20) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE hostel_blocks (
    id SERIAL PRIMARY KEY,
    hostel_id INTEGER NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
    block_name VARCHAR(50) NOT NULL,
    floors INTEGER NOT NULL DEFAULT 3,
    capacity INTEGER NOT NULL DEFAULT 100,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_hostel_block_name UNIQUE (hostel_id, block_name)
);

CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    block_id INTEGER NOT NULL REFERENCES hostel_blocks(id) ON DELETE CASCADE,
    room_number VARCHAR(30) NOT NULL,
    floor INTEGER NOT NULL DEFAULT 1,
    capacity INTEGER NOT NULL DEFAULT 2,
    occupied_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_block_room_number UNIQUE (block_id, room_number)
);

CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    student_id VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    register_number VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    mobile_number VARCHAR(20) NOT NULL,
    department VARCHAR(100) NOT NULL,
    year_of_study INTEGER NOT NULL,
    hostel_id INTEGER NULL REFERENCES hostels(id) ON DELETE SET NULL,
    block_id INTEGER NULL REFERENCES hostel_blocks(id) ON DELETE SET NULL,
    room_id INTEGER NULL REFERENCES rooms(id) ON DELETE SET NULL,
    hostel_name VARCHAR(120) NOT NULL,
    hostel_block VARCHAR(50) NOT NULL,
    room_number VARCHAR(30) NOT NULL,
    gender VARCHAR(20) NULL,
    account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE admins (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    admin_code VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    mobile_number VARCHAR(20) NULL,
    designation VARCHAR(100) NOT NULL DEFAULT 'Chief Mess Administrator',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE mess_staff (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    staff_id VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    mobile_number VARCHAR(20) NOT NULL,
    shift VARCHAR(50) NOT NULL DEFAULT 'FULL_DAY',
    counter_name VARCHAR(80) NOT NULL DEFAULT 'Main Mess Counter',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE meal_menus (
    id SERIAL PRIMARY KEY,
    menu_date DATE NOT NULL,
    meal_type VARCHAR(20) NOT NULL,
    food_name VARCHAR(180) NOT NULL,
    description TEXT NULL,
    image_url VARCHAR(500) NULL,
    max_quantity INTEGER NULL,
    available_quantity INTEGER NULL,
    booking_start_time TIME NOT NULL,
    booking_deadline TIME NOT NULL,
    collection_start_time TIME NOT NULL,
    collection_end_time TIME NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_menu_date_meal_type UNIQUE (menu_date, meal_type)
);

CREATE TABLE menu_items (
    id SERIAL PRIMARY KEY,
    menu_id INTEGER NOT NULL REFERENCES meal_menus(id) ON DELETE CASCADE,
    item_name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'MAIN',
    dietary_tag VARCHAR(30) NOT NULL DEFAULT 'VEG',
    calories INTEGER NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    booking_reference VARCHAR(40) NOT NULL UNIQUE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    menu_id INTEGER NOT NULL REFERENCES meal_menus(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    meal_type VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    active_slot_key VARCHAR(80) NULL UNIQUE,
    booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cancelled_at TIMESTAMP NULL,
    collected_at TIMESTAMP NULL,
    cancellation_reason VARCHAR(255) NULL,
    notes TEXT NULL
);

CREATE TABLE booking_qr_tokens (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL UNIQUE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE food_verifications (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NULL REFERENCES bookings(id) ON DELETE CASCADE,
    staff_id INTEGER NULL REFERENCES mess_staff(id) ON DELETE SET NULL,
    verification_method VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    success_lock_key VARCHAR(60) NULL UNIQUE,
    verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    rejection_reason VARCHAR(255) NULL,
    remarks TEXT NULL
);

CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    related_booking_id INTEGER NULL REFERENCES bookings(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    actor_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(20) NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(60) NULL,
    details TEXT NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_bookings_date_meal_status ON bookings(booking_date, meal_type, status);
CREATE INDEX ix_bookings_student_date ON bookings(student_id, booking_date);
CREATE INDEX ix_students_hostel_block_room ON students(hostel_name, hostel_block, room_number);
CREATE INDEX ix_notifications_user_read ON notifications(user_id, is_read);
