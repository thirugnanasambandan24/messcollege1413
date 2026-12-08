-- Reference SQL Seed Script (for manual SQL inspection or MySQL/Postgres bootstrap)
-- Note: For full bcrypt-hashed demo accounts, 23 students, 7-day menus, and signed QR tokens,
-- run: python -m app.seed from the backend directory.

INSERT INTO hostels (name, code, gender_type, total_capacity, warden_name, contact_number) VALUES
('Emerald Boys Hostel', 'EMR-B', 'BOYS', 300, 'Dr. Rajesh Kumar', '080-23456701'),
('Sapphire Girls Hostel', 'SAP-G', 'GIRLS', 300, 'Prof. Lakshmi Devi', '080-23456702');

INSERT INTO hostel_blocks (hostel_id, block_name, floors, capacity) VALUES
(1, 'Block A', 3, 150),
(1, 'Block B', 3, 150),
(2, 'Block C', 3, 150),
(2, 'Block D', 3, 150);

INSERT INTO rooms (block_id, room_number, floor, capacity, occupied_count) VALUES
(1, '101', 1, 3, 2),
(1, '102', 1, 3, 2),
(2, '201', 2, 3, 2),
(3, '201', 2, 3, 2),
(4, '301', 3, 3, 2);
