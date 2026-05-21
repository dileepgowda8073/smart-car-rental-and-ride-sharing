-- ============================================================
-- Smart Car Rental & Ride-Sharing Management System
-- Database Schema (MySQL)
-- ============================================================

CREATE DATABASE IF NOT EXISTS car_rental_db;
USE car_rental_db;

-- ============================================================
-- TABLE: Branches
-- ============================================================
CREATE TABLE Branches (
    branch_id       INT AUTO_INCREMENT PRIMARY KEY,
    branch_name     VARCHAR(100) NOT NULL,
    location        VARCHAR(255) NOT NULL,
    contact_number  VARCHAR(15)  NOT NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: Customers  (3NF — no transitive/partial deps)
-- ============================================================
CREATE TABLE Customers (
    customer_id     INT AUTO_INCREMENT PRIMARY KEY,
    full_name       VARCHAR(100) NOT NULL,
    phone_number    VARCHAR(15)  NOT NULL UNIQUE,
    email           VARCHAR(150) NOT NULL UNIQUE,
    address         VARCHAR(255),
    license_number  VARCHAR(50)  NOT NULL UNIQUE,
    wallet_balance  DECIMAL(10,2) DEFAULT 0.00,
    rating          DECIMAL(3,2)  DEFAULT 5.00 CHECK (rating BETWEEN 1.00 AND 5.00),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: Drivers
-- ============================================================
CREATE TABLE Drivers (
    driver_id           INT AUTO_INCREMENT PRIMARY KEY,
    full_name           VARCHAR(100) NOT NULL,
    license_number      VARCHAR(50)  NOT NULL UNIQUE,
    experience_years    INT          NOT NULL CHECK (experience_years >= 0),
    phone_number        VARCHAR(15)  NOT NULL UNIQUE,
    availability_status ENUM('Available','On Ride','Off Duty') DEFAULT 'Available',
    rating              DECIMAL(3,2) DEFAULT 5.00 CHECK (rating BETWEEN 1.00 AND 5.00),
    branch_id           INT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES Branches(branch_id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: Vehicles
-- ============================================================
CREATE TABLE Vehicles (
    vehicle_id      INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_number  VARCHAR(20)  NOT NULL UNIQUE,
    model           VARCHAR(100) NOT NULL,
    brand           VARCHAR(100) NOT NULL,
    vehicle_type    ENUM('Hatchback','Sedan','SUV','Luxury') NOT NULL,
    fuel_type       ENUM('Petrol','Diesel','Electric','Hybrid') NOT NULL,
    seating_capacity INT         NOT NULL CHECK (seating_capacity > 0),
    status          ENUM('Available','Booked','Under Maintenance') DEFAULT 'Available',
    branch_id       INT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES Branches(branch_id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: Pricing  (Dynamic Pricing Rules)
-- ============================================================
CREATE TABLE Pricing (
    pricing_id      INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_type    ENUM('Hatchback','Sedan','SUV','Luxury') NOT NULL,
    base_fare       DECIMAL(8,2) NOT NULL,
    rate_per_km     DECIMAL(6,2) NOT NULL,
    peak_charge     DECIMAL(8,2) DEFAULT 0.00,
    demand_level    ENUM('Low','Medium','High') DEFAULT 'Medium',
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: Bookings
-- ============================================================
CREATE TABLE Bookings (
    booking_id      INT AUTO_INCREMENT PRIMARY KEY,
    customer_id     INT NOT NULL,
    driver_id       INT,
    vehicle_id      INT NOT NULL,
    pickup_location VARCHAR(255) NOT NULL,
    drop_location   VARCHAR(255) NOT NULL,
    distance_km     DECIMAL(8,2) NOT NULL CHECK (distance_km > 0),
    booking_date    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ride_status     ENUM('Pending','Confirmed','Ongoing','Completed','Cancelled') DEFAULT 'Pending',
    fare_amount     DECIMAL(10,2),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE RESTRICT,
    FOREIGN KEY (driver_id)   REFERENCES Drivers(driver_id)   ON DELETE SET NULL,
    FOREIGN KEY (vehicle_id)  REFERENCES Vehicles(vehicle_id) ON DELETE RESTRICT
);

-- ============================================================
-- TABLE: Payments
-- ============================================================
CREATE TABLE Payments (
    payment_id      INT AUTO_INCREMENT PRIMARY KEY,
    booking_id      INT NOT NULL UNIQUE,
    payment_method  ENUM('Cash','Online','Wallet') NOT NULL,
    amount          DECIMAL(10,2) NOT NULL,
    payment_status  ENUM('Pending','Completed','Failed','Refunded') DEFAULT 'Pending',
    transaction_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE
);

-- ============================================================
-- TABLE: Reviews
-- ============================================================
CREATE TABLE Reviews (
    review_id       INT AUTO_INCREMENT PRIMARY KEY,
    booking_id      INT NOT NULL UNIQUE,
    customer_id     INT NOT NULL,
    driver_rating   DECIMAL(3,2) CHECK (driver_rating BETWEEN 1.00 AND 5.00),
    vehicle_rating  DECIMAL(3,2) CHECK (vehicle_rating BETWEEN 1.00 AND 5.00),
    comments        TEXT,
    review_date     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id)  REFERENCES Bookings(booking_id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE CASCADE
);

-- ============================================================
-- INDEXES for performance
-- ============================================================
CREATE INDEX idx_bookings_customer   ON Bookings(customer_id);
CREATE INDEX idx_bookings_driver     ON Bookings(driver_id);
CREATE INDEX idx_bookings_vehicle    ON Bookings(vehicle_id);
CREATE INDEX idx_bookings_status     ON Bookings(ride_status);
CREATE INDEX idx_vehicles_branch     ON Vehicles(branch_id);
CREATE INDEX idx_drivers_branch      ON Drivers(branch_id);
CREATE INDEX idx_payments_status     ON Payments(payment_status);
