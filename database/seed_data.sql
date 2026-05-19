-- ============================================================
-- Seed Data — Smart Car Rental & Ride-Sharing System
-- ============================================================
USE car_rental_db;

-- Branches
INSERT INTO Branches (branch_name, location, contact_number) VALUES
('Downtown Hub',       '12 MG Road, Bengaluru',       '080-11112222'),
('Airport Branch',     'Kempegowda International Airport, BLR', '080-33334444'),
('North City Center',  '45 Hebbal Flyover, Bengaluru',  '080-55556666'),
('Whitefield Express', 'Whitefield Main Rd, Bengaluru', '080-77778888');

-- Customers
INSERT INTO Customers (full_name, phone_number, email, address, license_number, wallet_balance, rating) VALUES
('Aarav Sharma',   '9876543210', 'aarav@example.com',   'BTM Layout, Bengaluru',     'KA01-2020-001234', 500.00,  4.80),
('Priya Nair',     '9812345678', 'priya@example.com',   'Koramangala, Bengaluru',    'KA02-2019-005678', 1200.00, 4.95),
('Rahul Mehta',    '9823456789', 'rahul@example.com',   'Indiranagar, Bengaluru',    'MH01-2021-009012', 300.00,  4.60),
('Sneha Pillai',   '9834567890', 'sneha@example.com',   'Jayanagar, Bengaluru',      'KA03-2022-003456', 750.00,  4.75),
('Vikram Reddy',   '9845678901', 'vikram@example.com',  'Electronic City, Bengaluru','AP01-2018-007890', 150.00,  4.50),
('Deepa Krishnan', '9856789012', 'deepa@example.com',   'HSR Layout, Bengaluru',     'KA04-2020-001122', 2000.00, 4.90),
('Arjun Singh',    '9867890123', 'arjun@example.com',   'Marathahalli, Bengaluru',   'DL01-2021-003344', 80.00,   4.30),
('Kavya Rao',      '9878901234', 'kavya@example.com',   'Yelahanka, Bengaluru',      'KA05-2023-005566', 950.00,  4.85);

-- Drivers
INSERT INTO Drivers (full_name, license_number, experience_years, phone_number, availability_status, rating, branch_id) VALUES
('Ravi Kumar',    'KA-DL-001', 8, '9900112233', 'Available',  4.90, 1),
('Suresh Babu',   'KA-DL-002', 5, '9900223344', 'Available',  4.75, 1),
('Mohan Das',     'KA-DL-003', 3, '9900334455', 'On Ride',    4.60, 2),
('Anil Verma',    'KA-DL-004', 7, '9900445566', 'Available',  4.85, 2),
('Prakash Gowda', 'KA-DL-005', 10,'9900556677', 'Off Duty',   4.95, 3),
('Kiran Naik',    'KA-DL-006', 4, '9900667788', 'Available',  4.70, 3),
('Mahesh Joshi',  'KA-DL-007', 6, '9900778899', 'Available',  4.80, 4),
('Ganesh Patil',  'KA-DL-008', 2, '9900889900', 'On Ride',    4.55, 4);

-- Vehicles
INSERT INTO Vehicles (vehicle_number, model, brand, vehicle_type, fuel_type, seating_capacity, status, branch_id) VALUES
('KA01AB1234', 'Swift',       'Maruti Suzuki', 'Hatchback', 'Petrol',   5, 'Available',  1),
('KA01AB5678', 'i20',         'Hyundai',       'Hatchback', 'Petrol',   5, 'Booked',     1),
('KA02CD1111', 'City',        'Honda',         'Sedan',     'Petrol',   5, 'Available',  1),
('KA02CD2222', 'Verna',       'Hyundai',       'Sedan',     'Diesel',   5, 'Available',  2),
('KA03EF3333', 'Creta',       'Hyundai',       'SUV',       'Diesel',   5, 'Available',  2),
('KA03EF4444', 'Scorpio N',   'Mahindra',      'SUV',       'Diesel',   7, 'Booked',     3),
('KA04GH5555', 'XUV700',      'Mahindra',      'SUV',       'Petrol',   7, 'Available',  3),
('KA04GH6666', 'Mercedes E-Class', 'Mercedes', 'Luxury',   'Petrol',   5, 'Available',  4),
('KA05IJ7777', 'BMW 5 Series','BMW',           'Luxury',    'Petrol',   5, 'Available',  4),
('KA05IJ8888', 'Nexon EV',    'Tata',          'SUV',       'Electric', 5, 'Under Maintenance', 1);

-- Pricing
INSERT INTO Pricing (vehicle_type, base_fare, rate_per_km, peak_charge, demand_level) VALUES
('Hatchback', 50.00,  8.00,  20.00, 'Medium'),
('Sedan',     80.00,  12.00, 30.00, 'Medium'),
('SUV',       120.00, 16.00, 50.00, 'High'),
('Luxury',    250.00, 30.00, 100.00,'High');

-- Bookings
INSERT INTO Bookings (customer_id, driver_id, vehicle_id, pickup_location, drop_location, distance_km, booking_date, ride_status, fare_amount) VALUES
(1, 1, 1,  'BTM Layout',       'Koramangala',        5.2,  '2025-05-01 09:00:00', 'Completed', 131.60),
(2, 2, 3,  'Koramangala',      'MG Road',            3.8,  '2025-05-02 14:30:00', 'Completed', 125.60),
(3, 3, 6,  'Indiranagar',      'Airport',            25.0, '2025-05-03 06:00:00', 'Completed', 570.00),
(4, 4, 5,  'Jayanagar',        'Electronic City',    18.5, '2025-05-04 11:00:00', 'Completed', 476.00),
(5, 5, 8,  'Electronic City',  'UB City',            22.0, '2025-05-05 18:00:00', 'Completed', 1010.00),
(6, 1, 2,  'HSR Layout',       'Whitefield',         20.0, '2025-05-06 08:00:00', 'Completed', 230.00),
(7, 6, 7,  'Marathahalli',     'Hebbal',             15.0, '2025-05-07 17:00:00', 'Cancelled', 0.00),
(8, 7, 9,  'Yelahanka',        'Lavelle Road',       18.0, '2025-05-08 19:30:00', 'Completed', 940.00),
(1, 2, 4,  'BTM Layout',       'MG Road',            8.0,  '2025-05-09 10:00:00', 'Completed', 206.00),
(2, 8, 6,  'Koramangala',      'Airport',            30.0, '2025-05-10 04:00:00', 'Ongoing',   620.00),
(3, 1, 3,  'Indiranagar',      'Brigade Road',       4.5,  '2025-05-11 16:00:00', 'Confirmed', 134.00),
(4, 4, 5,  'Jayanagar',        'Bannerghatta',       12.0, '2025-05-12 09:00:00', 'Pending',   312.00);

-- Payments
INSERT INTO Payments (booking_id, payment_method, amount, payment_status, transaction_date) VALUES
(1,  'Online', 131.60, 'Completed', '2025-05-01 10:15:00'),
(2,  'Wallet', 125.60, 'Completed', '2025-05-02 15:45:00'),
(3,  'Cash',   570.00, 'Completed', '2025-05-03 08:30:00'),
(4,  'Online', 476.00, 'Completed', '2025-05-04 13:00:00'),
(5,  'Online',1010.00, 'Completed', '2025-05-05 20:30:00'),
(6,  'Wallet', 230.00, 'Completed', '2025-05-06 09:00:00'),
(7,  'Online',   0.00, 'Refunded',  '2025-05-07 18:00:00'),
(8,  'Online', 940.00, 'Completed', '2025-05-08 22:00:00'),
(9,  'Cash',   206.00, 'Completed', '2025-05-09 11:30:00'),
(10, 'Online', 620.00, 'Pending',   '2025-05-10 05:00:00');

-- Reviews
INSERT INTO Reviews (booking_id, customer_id, driver_rating, vehicle_rating, comments) VALUES
(1, 1, 4.8, 4.5, 'Great ride, driver was punctual!'),
(2, 2, 4.9, 4.7, 'Excellent service. Very smooth drive.'),
(3, 3, 4.6, 4.0, 'Good driver but vehicle could be cleaner.'),
(4, 4, 4.7, 4.8, 'Wonderful experience. Will book again!'),
(5, 5, 5.0, 5.0, 'Luxury at its best. Loved the Mercedes!'),
(8, 8, 4.8, 4.9, 'BMW ride was spectacular!');
