-- ============================================================
-- NORMALIZATION DOCUMENTATION — Smart Car Rental System
-- ============================================================

/*
==============================================
1NF — First Normal Form
==============================================
Rule: Every column must hold atomic (indivisible) values.
      No repeating groups or multi-valued columns.

BEFORE 1NF (unnormalized Booking table):
┌───────────┬──────────────┬─────────────────────┬─────────────────┐
│ BookingID │ CustomerName │ PhoneNumbers        │ Vehicles        │
├───────────┼──────────────┼─────────────────────┼─────────────────┤
│ 1         │ Aarav Sharma │ 9876543210,98711111 │ Swift, City     │
└───────────┴──────────────┴─────────────────────┴─────────────────┘

VIOLATIONS:
  • PhoneNumbers holds two values → NOT atomic
  • Vehicles holds multiple vehicles → NOT atomic

AFTER 1NF:
  • Customers(customer_id PK, full_name, phone_number [unique], ...)
  • Bookings(booking_id PK, customer_id FK, vehicle_id FK, ...)
  → One phone per customer row, one vehicle per booking row. ✓

==============================================
2NF — Second Normal Form
==============================================
Rule: Must be in 1NF + No PARTIAL DEPENDENCIES on a composite key.
      (Every non-key attribute depends on the WHOLE primary key.)

Hypothetical unnormalized BookingDetails with composite PK:
┌───────────┬───────────┬──────────────┬──────────────┬────────────────┐
│ BookingID │ VehicleID │ CustomerName │ VehicleBrand │ PickupLocation │
├───────────┼───────────┼──────────────┼──────────────┼────────────────┤
│ 1         │ 3         │ Aarav Sharma │ Honda        │ BTM Layout     │
└───────────┴───────────┴──────────────┴──────────────┴────────────────┘
Composite PK: (BookingID, VehicleID)

PARTIAL DEPENDENCIES:
  • CustomerName  → depends only on BookingID  (not VehicleID)
  • VehicleBrand  → depends only on VehicleID  (not BookingID)

AFTER 2NF — Decompose into three tables:
  • Customers(customer_id PK, full_name, ...)
  • Vehicles (vehicle_id PK, brand, model, ...)
  • Bookings (booking_id PK, customer_id FK, vehicle_id FK, pickup_location)
  → All non-key attributes depend on the FULL PK. ✓

==============================================
3NF — Third Normal Form
==============================================
Rule: Must be in 2NF + No TRANSITIVE DEPENDENCIES.
      (Non-key attributes must NOT depend on other non-key attributes.)

BEFORE 3NF — All in Bookings table:
  booking_id → customer_id → customer_email   ← TRANSITIVE!
  booking_id → vehicle_id  → vehicle_type     ← TRANSITIVE!

VIOLATION: customer_email depends on customer_id, not booking_id directly.
           vehicle_type   depends on vehicle_id,  not booking_id directly.

AFTER 3NF:
  • Customers(customer_id PK, full_name, email, phone, ...)
  • Vehicles (vehicle_id PK, brand, model, vehicle_type, ...)
  • Bookings (booking_id PK, customer_id FK, vehicle_id FK, ...)
  • Pricing  (pricing_id PK, vehicle_type [unique], base_fare, rate_per_km, ...)
  → No transitive dependencies remain. ✓

==============================================
BCNF — Boyce-Codd Normal Form
==============================================
Rule: Must be in 3NF + For every non-trivial functional dependency X→Y,
      X must be a SUPERKEY.

Example potential violation (hypothetical):
  If Drivers could work at multiple branches and we stored:
  (driver_id, branch_id) → supervisor_id
  AND supervisor_id → branch_id   ← supervisor determines the branch

  BCNF violation: supervisor_id is NOT a superkey.

HOW OUR SCHEMA SATISFIES BCNF:
  • Drivers(driver_id PK) → branch_id
    driver_id is a superkey → ✓ BCNF
  • Pricing(pricing_id PK) → vehicle_type (unique)
    pricing_id is a superkey → ✓ BCNF
  • Bookings(booking_id PK) → {customer_id, driver_id, vehicle_id, ...}
    booking_id is a superkey → ✓ BCNF

All tables in this schema satisfy BCNF. ✓

==============================================
4NF — Fourth Normal Form
==============================================
Rule: Must be in BCNF + No non-trivial MULTI-VALUED DEPENDENCIES (MVDs).
      A table should not store independent multi-valued facts about an entity.

Hypothetical 4NF violation — DriverSkills table:
  (driver_id, vehicle_type, language_spoken)

  If a driver handles multiple vehicle types AND speaks multiple languages,
  these are INDEPENDENT facts → MVD:
    driver_id →→ vehicle_type
    driver_id →→ language_spoken

  VIOLATION: Storing them together creates redundant combinations.

HOW OUR SCHEMA HANDLES THIS:
  Each driver is stored once in Drivers table.
  Vehicle type assignments come through Bookings (a real relationship).
  No artificial multi-valued fact tables exist → ✓ 4NF

==============================================
FINAL NORMALIZATION STATUS
==============================================
Table         │ 1NF │ 2NF │ 3NF │ BCNF │ 4NF │ Notes
──────────────┼─────┼─────┼─────┼──────┼─────┼────────────────────────────────
Branches      │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ branch_id → all attributes
Customers     │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ customer_id → all attributes
Drivers       │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ driver_id  → all attributes
Vehicles      │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ vehicle_id → all attributes
Pricing       │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ vehicle_type is UNIQUE (FK-safe)
Bookings      │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ booking_id → all attributes
Payments      │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ payment_id → booking_id FK
Reviews       │  ✓  │  ✓  │  ✓  │  ✓   │  ✓  │ review_id  → booking_id FK

All 8 tables satisfy up to 4NF. No redundancy, no anomalies. ✓
*/

-- ============================================================
-- DDL — DATA DEFINITION LANGUAGE
-- ============================================================

-- ALTER: Add coupon support to Bookings
ALTER TABLE Bookings ADD COLUMN coupon_code VARCHAR(20) DEFAULT NULL;

-- ALTER: Add peak flag to Bookings
ALTER TABLE Bookings ADD COLUMN is_peak TINYINT(1) DEFAULT 0;

-- ALTER: Add index on booking_date for faster range queries
ALTER TABLE Bookings ADD INDEX idx_booking_date (booking_date);

-- ALTER: Add composite index on (customer_id, ride_status)
ALTER TABLE Bookings ADD INDEX idx_cust_status (customer_id, ride_status);

-- ALTER: Add index on driver availability
ALTER TABLE Drivers ADD INDEX idx_availability (availability_status);

-- ALTER: Add full-text index on pickup/drop for search
ALTER TABLE Bookings ADD FULLTEXT INDEX ft_locations (pickup_location, drop_location);

-- ALTER: Modify wallet_balance to higher precision
ALTER TABLE Customers MODIFY COLUMN wallet_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00;

-- ALTER: Add CHECK constraint on rating ranges
ALTER TABLE Drivers    ADD CONSTRAINT chk_driver_rating    CHECK (rating BETWEEN 0 AND 5);
ALTER TABLE Customers  ADD CONSTRAINT chk_customer_rating  CHECK (rating BETWEEN 0 AND 5);
ALTER TABLE Vehicles   ADD CONSTRAINT chk_seating          CHECK (seating_capacity BETWEEN 1 AND 20);

-- ALTER: Add unique constraint on vehicle_number
ALTER TABLE Vehicles ADD CONSTRAINT uq_vehicle_number UNIQUE (vehicle_number);

-- DROP EXAMPLES (do NOT run in production without backup):
-- DROP INDEX idx_booking_date ON Bookings;
-- DROP TABLE IF EXISTS Reviews;
-- ALTER TABLE Bookings DROP COLUMN coupon_code;

-- ============================================================
-- DML — DATA MANIPULATION LANGUAGE
-- ============================================================

-- INSERT: New customer
INSERT INTO Customers (full_name, phone_number, email, address, license_number, wallet_balance)
VALUES ('Test User', '9999999999', 'test@example.com', 'Test City', 'TEST-LIC-001', 500.00);

-- INSERT: New vehicle
INSERT INTO Vehicles (vehicle_number, model, brand, vehicle_type, fuel_type, seating_capacity, status, branch_id)
VALUES ('KA06KL9999', 'Innova Crysta', 'Toyota', 'SUV', 'Diesel', 7, 'Available', 2);

-- UPDATE: Mark vehicle under maintenance
UPDATE Vehicles SET status = 'Under Maintenance' WHERE vehicle_number = 'KA05IJ8888';

-- UPDATE: Update driver availability
UPDATE Drivers SET availability_status = 'Available' WHERE driver_id = 3;

-- UPDATE: Top up customer wallet
UPDATE Customers SET wallet_balance = wallet_balance + 500.00 WHERE customer_id = 7;

-- UPDATE: Apply discount to a booking fare
UPDATE Bookings SET fare_amount = fare_amount * 0.90 WHERE booking_id = 12 AND coupon_code = 'SAVE10';

-- DELETE: Remove test data (respects FK constraints)
DELETE FROM Customers WHERE license_number = 'TEST-LIC-001';

-- ============================================================
-- TRANSACTION — Atomic Wallet Payment Flow
-- ============================================================

START TRANSACTION;
    -- Step 1: Deduct fare from customer wallet
    UPDATE Customers
    SET wallet_balance = wallet_balance - 206.00
    WHERE customer_id = 1
      AND wallet_balance >= 206.00;           -- guard against overdraft

    -- Step 2: Record completed payment
    UPDATE Payments
    SET payment_status = 'Completed',
        payment_method = 'Wallet'
    WHERE booking_id = 9 AND payment_status = 'Pending';

    -- Step 3: Close the booking
    UPDATE Bookings
    SET ride_status = 'Completed'
    WHERE booking_id = 9;
COMMIT;

-- ROLLBACK (if any step fails):
-- ROLLBACK;

-- ============================================================
-- CONSTRAINT EXAMPLES
-- ============================================================

-- Foreign Key with ON DELETE behavior
/*
CONSTRAINT fk_booking_customer
    FOREIGN KEY (customer_id) REFERENCES Customers(customer_id)
    ON DELETE RESTRICT      -- prevent deleting a customer who has bookings
    ON UPDATE CASCADE,      -- cascade customer_id changes

CONSTRAINT fk_booking_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES Vehicles(vehicle_id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

CONSTRAINT fk_booking_driver
    FOREIGN KEY (driver_id) REFERENCES Drivers(driver_id)
    ON DELETE SET NULL      -- if driver deleted, keep booking history
    ON UPDATE CASCADE
*/

-- ============================================================
-- DENORMALIZATION NOTE
-- ============================================================
/*
Intentional denormalization decisions for performance:
  1. fare_amount stored in Bookings (derived from Pricing + distance)
     → Avoids JOIN to Pricing on every read; price may change after booking.
  2. rating stored in Drivers/Customers (computed from Reviews avg)
     → Avoids AVG() aggregation on every query; updated via trigger.
  3. demand_level stored in Pricing table
     → Could be a separate DemandHistory table, but single value suffices
        for current scope.
These denormalizations are documented and justified. All base tables
remain in 4NF; only derived/cached values are duplicated intentionally.
*/

/*
==============================================
1NF (First Normal Form)
==============================================
Definition: Every column holds atomic (indivisible) values.
            No repeating groups.

BEFORE 1NF (unnormalized Booking):
| BookingID | CustomerName | PhoneNumbers        | Vehicles       |
|-----------|--------------|---------------------|----------------|
| 1         | Aarav Sharma | 9876543210,987111   | Swift, City    |

PROBLEMS:
- phone_numbers has multiple values in one column (not atomic)
- vehicles column stores multiple vehicles

AFTER 1NF:
- Customers table: one phone number per row (unique constraint)
- Bookings table: one vehicle per booking (vehicle_id FK)
- All columns contain single, atomic values ✓

==============================================
2NF (Second Normal Form)
==============================================
Definition: Must be in 1NF + No partial dependencies
            (non-key attributes must depend on the WHOLE primary key).
            Only applies to composite keys.

BEFORE 2NF — Hypothetical BookingDetails table with composite PK:
| BookingID | VehicleID | CustomerName | VehicleBrand | PickupLocation |
|-----------|-----------|--------------|--------------|----------------|
Composite PK: (BookingID, VehicleID)

PARTIAL DEPENDENCIES:
- CustomerName → depends only on BookingID (not on VehicleID)
- VehicleBrand  → depends only on VehicleID (not on BookingID)

AFTER 2NF — Split into separate tables:
- Customers (customer_id PK, full_name, ...)
- Vehicles  (vehicle_id PK, brand, model, ...)
- Bookings  (booking_id PK, customer_id FK, vehicle_id FK, pickup_location, ...)

All non-key attributes depend on the full primary key ✓

==============================================
3NF (Third Normal Form)
==============================================
Definition: Must be in 2NF + No transitive dependencies
            (non-key attributes must NOT depend on other non-key attributes).

EXAMPLE OF TRANSITIVE DEPENDENCY (before fix):
In a Bookings table:
  booking_id → customer_id → customer_email

"customer_email" depends on "customer_id", not directly on "booking_id".
This is a transitive dependency.

BEFORE 3NF (all in Bookings table):
| BookingID | CustomerID | CustomerName | CustomerEmail | PickupLocation |
This means CustomerName and CustomerEmail repeat for every booking of
the same customer → REDUNDANCY.

AFTER 3NF:
- Customers(customer_id, full_name, email, phone, ...)
- Bookings(booking_id, customer_id FK, pickup_location, ...)

Now customer_email is accessed through the FK relationship, not stored
redundantly in Bookings ✓

==============================================
BCNF / 3NF STATUS OF FINAL SCHEMA
==============================================

Table         | In 3NF? | Notes
--------------|---------|-----------------------------------------------
Branches      |   ✓     | branch_id → {name, location, contact}
Customers     |   ✓     | customer_id → {name, email, phone, ...}
Drivers       |   ✓     | driver_id → {name, license, experience, ...}
Vehicles      |   ✓     | vehicle_id → {number, model, brand, type, ...}
Pricing       |   ✓     | pricing_id → {vehicle_type, fares, ...}
Bookings      |   ✓     | booking_id → {customer_id FK, driver_id FK, ...}
Payments      |   ✓     | payment_id → booking_id FK, method, amount
Reviews       |   ✓     | review_id  → booking_id FK, ratings, comments

All tables satisfy 3NF. No redundancy, no partial or transitive dependencies.
*/

-- ============================================================
-- DDL EXAMPLES
-- ============================================================

-- ALTER: Add a coupon_code column to Bookings
ALTER TABLE Bookings ADD COLUMN coupon_code VARCHAR(20) DEFAULT NULL;

-- ALTER: Add index on booking_date
ALTER TABLE Bookings ADD INDEX idx_booking_date (booking_date);

-- ALTER: Modify wallet_balance precision
ALTER TABLE Customers MODIFY COLUMN wallet_balance DECIMAL(12,2) DEFAULT 0.00;

-- DROP (example — don't run in production):
-- DROP TABLE IF EXISTS Reviews;

-- ============================================================
-- DML EXAMPLES
-- ============================================================

-- INSERT: New customer
INSERT INTO Customers (full_name, phone_number, email, address, license_number)
VALUES ('Test User', '9999999999', 'test@example.com', 'Test City', 'TEST-LIC-001');

-- UPDATE: Mark a vehicle under maintenance
UPDATE Vehicles
SET status = 'Under Maintenance'
WHERE vehicle_number = 'KA05IJ8888';

-- UPDATE: Update driver availability
UPDATE Drivers
SET availability_status = 'Available'
WHERE driver_id = 5;

-- DELETE: Remove test customer (cascade or restrict based on FKs)
DELETE FROM Customers WHERE license_number = 'TEST-LIC-001';

-- ============================================================
-- TRANSACTION EXAMPLE
-- ============================================================

START TRANSACTION;
    -- Deduct from wallet
    UPDATE Customers SET wallet_balance = wallet_balance - 206.00 WHERE customer_id = 3;
    -- Mark payment completed
    UPDATE Payments SET payment_status = 'Completed' WHERE booking_id = 9;
    -- Mark booking completed
    UPDATE Bookings SET ride_status = 'Completed' WHERE booking_id = 9;
COMMIT;

-- ROLLBACK example (if something fails):
-- ROLLBACK;
