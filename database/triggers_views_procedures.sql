-- ============================================================
-- Triggers, Views & Stored Procedures
-- Smart Car Rental & Ride-Sharing System
-- ============================================================
USE car_rental_db;

-- ============================================================
-- TRIGGERS
-- ============================================================

DELIMITER $$

-- Trigger 1: Auto-update vehicle status to 'Booked' on new booking
CREATE TRIGGER trg_vehicle_on_booking
AFTER INSERT ON Bookings
FOR EACH ROW
BEGIN
    IF NEW.ride_status IN ('Pending','Confirmed','Ongoing') THEN
        UPDATE Vehicles
        SET status = 'Booked'
        WHERE vehicle_id = NEW.vehicle_id;
    END IF;
END$$

-- Trigger 2: Release vehicle & driver when booking is Completed or Cancelled
CREATE TRIGGER trg_release_on_complete
AFTER UPDATE ON Bookings
FOR EACH ROW
BEGIN
    IF NEW.ride_status IN ('Completed','Cancelled') THEN
        -- Free the vehicle
        UPDATE Vehicles
        SET status = 'Available'
        WHERE vehicle_id = NEW.vehicle_id;

        -- Free the driver
        IF NEW.driver_id IS NOT NULL THEN
            UPDATE Drivers
            SET availability_status = 'Available'
            WHERE driver_id = NEW.driver_id;
        END IF;
    END IF;

    -- Mark driver as On Ride when booking goes Ongoing
    IF NEW.ride_status = 'Ongoing' AND OLD.ride_status != 'Ongoing' THEN
        IF NEW.driver_id IS NOT NULL THEN
            UPDATE Drivers
            SET availability_status = 'On Ride'
            WHERE driver_id = NEW.driver_id;
        END IF;
    END IF;
END$$

-- Trigger 3: Prevent double-booking same vehicle
CREATE TRIGGER trg_prevent_double_booking
BEFORE INSERT ON Bookings
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(30);
    SELECT status INTO v_status FROM Vehicles WHERE vehicle_id = NEW.vehicle_id;
    IF v_status != 'Available' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Vehicle is not available for booking.';
    END IF;
END$$

-- Trigger 4: Auto-create a Pending payment record on booking insert
CREATE TRIGGER trg_auto_payment_record
AFTER INSERT ON Bookings
FOR EACH ROW
BEGIN
    INSERT INTO Payments (booking_id, payment_method, amount, payment_status)
    VALUES (NEW.booking_id, 'Online', COALESCE(NEW.fare_amount, 0.00), 'Pending');
END$$

-- Trigger 5: Update customer rating from reviews
CREATE TRIGGER trg_update_customer_rating
AFTER INSERT ON Reviews
FOR EACH ROW
BEGIN
    UPDATE Customers c
    SET rating = (
        SELECT AVG(r.driver_rating)
        FROM Reviews r
        JOIN Bookings bk ON r.booking_id = bk.booking_id
        WHERE bk.customer_id = c.customer_id
    )
    WHERE c.customer_id = NEW.customer_id;
END$$

DELIMITER ;

-- ============================================================
-- VIEWS
-- ============================================================

-- View 1: Active Bookings (Confirmed + Ongoing)
CREATE OR REPLACE VIEW v_active_bookings AS
SELECT bk.booking_id,
       c.full_name    AS customer_name,
       c.phone_number AS customer_phone,
       d.full_name    AS driver_name,
       d.phone_number AS driver_phone,
       v.brand, v.model, v.vehicle_type, v.vehicle_number,
       bk.pickup_location,
       bk.drop_location,
       bk.distance_km,
       bk.fare_amount,
       bk.ride_status,
       bk.booking_date
FROM Bookings bk
JOIN Customers c ON bk.customer_id = c.customer_id
LEFT JOIN Drivers d  ON bk.driver_id  = d.driver_id
JOIN Vehicles v  ON bk.vehicle_id = v.vehicle_id
WHERE bk.ride_status IN ('Confirmed','Ongoing');

-- View 2: Monthly Revenue Report
CREATE OR REPLACE VIEW v_monthly_revenue AS
SELECT DATE_FORMAT(p.transaction_date,'%Y-%m') AS month,
       COUNT(p.payment_id)  AS total_transactions,
       SUM(p.amount)        AS total_revenue,
       AVG(p.amount)        AS avg_fare,
       SUM(p.payment_method = 'Cash')   AS cash_payments,
       SUM(p.payment_method = 'Online') AS online_payments,
       SUM(p.payment_method = 'Wallet') AS wallet_payments
FROM Payments p
WHERE p.payment_status = 'Completed'
GROUP BY month
ORDER BY month DESC;

-- View 3: Available Vehicles with Branch Info
CREATE OR REPLACE VIEW v_available_vehicles AS
SELECT v.vehicle_id, v.vehicle_number, v.brand, v.model,
       v.vehicle_type, v.fuel_type, v.seating_capacity,
       b.branch_name, b.location AS branch_location,
       p.base_fare, p.rate_per_km, p.peak_charge, p.demand_level
FROM Vehicles v
JOIN Branches b ON v.branch_id  = b.branch_id
JOIN Pricing p  ON v.vehicle_type = p.vehicle_type
WHERE v.status = 'Available';

-- View 4: Driver Performance Summary
CREATE OR REPLACE VIEW v_driver_performance AS
SELECT d.driver_id, d.full_name, d.rating,
       d.experience_years, d.availability_status,
       b.branch_name,
       COUNT(bk.booking_id)                                        AS total_rides,
       SUM(bk.ride_status = 'Completed')                          AS completed_rides,
       SUM(bk.ride_status = 'Cancelled')                          AS cancelled_rides,
       COALESCE(SUM(bk.fare_amount),0)                            AS total_revenue_generated,
       COALESCE(AVG(r.driver_rating),0)                           AS avg_review_rating
FROM Drivers d
LEFT JOIN Branches b  ON d.branch_id = b.branch_id
LEFT JOIN Bookings bk ON d.driver_id = bk.driver_id
LEFT JOIN Reviews r   ON bk.booking_id = r.booking_id
GROUP BY d.driver_id;

-- View 5: Customer Lifetime Value
CREATE OR REPLACE VIEW v_customer_ltv AS
SELECT c.customer_id, c.full_name, c.email,
       c.rating     AS customer_rating,
       c.wallet_balance,
       COUNT(bk.booking_id)                         AS total_bookings,
       SUM(bk.ride_status = 'Completed')            AS completed_rides,
       COALESCE(SUM(p.amount),0)                    AS lifetime_spent
FROM Customers c
LEFT JOIN Bookings bk ON c.customer_id = bk.customer_id
LEFT JOIN Payments p  ON bk.booking_id = p.booking_id AND p.payment_status = 'Completed'
GROUP BY c.customer_id
ORDER BY lifetime_spent DESC;

-- ============================================================
-- STORED PROCEDURES
-- ============================================================

DELIMITER $$

-- SP 1: Calculate Fare dynamically
CREATE PROCEDURE sp_calculate_fare(
    IN  p_vehicle_type  VARCHAR(20),
    IN  p_distance_km   DECIMAL(8,2),
    IN  p_is_peak       TINYINT,        -- 1 = peak hours, 0 = normal
    OUT p_fare          DECIMAL(10,2)
)
BEGIN
    DECLARE v_base     DECIMAL(8,2);
    DECLARE v_rate     DECIMAL(6,2);
    DECLARE v_peak     DECIMAL(8,2);

    SELECT base_fare, rate_per_km, peak_charge
    INTO   v_base, v_rate, v_peak
    FROM   Pricing
    WHERE  vehicle_type = p_vehicle_type
    LIMIT  1;

    IF p_is_peak = 1 THEN
        SET p_fare = v_base + (p_distance_km * v_rate) + v_peak;
    ELSE
        SET p_fare = v_base + (p_distance_km * v_rate);
    END IF;
END$$

-- SP 2: Assign nearest available driver (by branch)
CREATE PROCEDURE sp_assign_driver(
    IN  p_booking_id INT,
    IN  p_branch_id  INT,
    OUT p_driver_id  INT,
    OUT p_message    VARCHAR(255)
)
BEGIN
    DECLARE v_vehicle_id INT;
    DECLARE v_driver_id  INT DEFAULT NULL;

    -- Find an available driver at the requested branch
    SELECT driver_id INTO v_driver_id
    FROM   Drivers
    WHERE  branch_id         = p_branch_id
      AND  availability_status = 'Available'
    ORDER BY rating DESC
    LIMIT  1;

    IF v_driver_id IS NULL THEN
        -- Fallback: any available driver
        SELECT driver_id INTO v_driver_id
        FROM   Drivers
        WHERE  availability_status = 'Available'
        ORDER BY rating DESC
        LIMIT  1;
    END IF;

    IF v_driver_id IS NULL THEN
        SET p_driver_id = NULL;
        SET p_message   = 'No available driver found.';
    ELSE
        -- Assign the driver
        UPDATE Bookings
        SET driver_id  = v_driver_id,
            ride_status = 'Confirmed'
        WHERE booking_id = p_booking_id;

        UPDATE Drivers
        SET availability_status = 'On Ride'
        WHERE driver_id = v_driver_id;

        SET p_driver_id = v_driver_id;
        SET p_message   = 'Driver assigned successfully.';
    END IF;
END$$

-- SP 3: Create a full booking (calculate fare + insert + assign driver)
CREATE PROCEDURE sp_create_booking(
    IN  p_customer_id      INT,
    IN  p_vehicle_id       INT,
    IN  p_pickup           VARCHAR(255),
    IN  p_drop             VARCHAR(255),
    IN  p_distance_km      DECIMAL(8,2),
    IN  p_is_peak          TINYINT,
    IN  p_payment_method   VARCHAR(20),
    OUT p_booking_id       INT,
    OUT p_fare             DECIMAL(10,2),
    OUT p_status_msg       VARCHAR(255)
)
BEGIN
    DECLARE v_vehicle_type  VARCHAR(20);
    DECLARE v_branch_id     INT;
    DECLARE v_driver_id     INT;
    DECLARE v_assign_msg    VARCHAR(255);

    -- Get vehicle info
    SELECT vehicle_type, branch_id
    INTO   v_vehicle_type, v_branch_id
    FROM   Vehicles
    WHERE  vehicle_id = p_vehicle_id AND status = 'Available';

    IF v_vehicle_type IS NULL THEN
        SET p_booking_id  = NULL;
        SET p_fare        = 0;
        SET p_status_msg  = 'ERROR: Vehicle not available.';
    ELSE
        -- Calculate fare
        CALL sp_calculate_fare(v_vehicle_type, p_distance_km, p_is_peak, p_fare);

        -- Insert booking
        INSERT INTO Bookings(customer_id, vehicle_id, pickup_location, drop_location,
                             distance_km, fare_amount, ride_status)
        VALUES (p_customer_id, p_vehicle_id, p_pickup, p_drop,
                p_distance_km, p_fare, 'Pending');

        SET p_booking_id = LAST_INSERT_ID();

        -- Assign driver
        CALL sp_assign_driver(p_booking_id, v_branch_id, v_driver_id, v_assign_msg);

        -- Update payment method
        UPDATE Payments
        SET payment_method = p_payment_method
        WHERE booking_id   = p_booking_id;

        SET p_status_msg = CONCAT('Booking created. ', v_assign_msg);
    END IF;
END$$

-- SP 4: Cancel a booking with refund logic
CREATE PROCEDURE sp_cancel_booking(
    IN  p_booking_id INT,
    OUT p_message    VARCHAR(255)
)
BEGIN
    DECLARE v_status     VARCHAR(20);
    DECLARE v_amount     DECIMAL(10,2);
    DECLARE v_refund     DECIMAL(10,2);
    DECLARE v_customer   INT;

    SELECT bk.ride_status, p.amount, bk.customer_id
    INTO   v_status, v_amount, v_customer
    FROM   Bookings bk
    LEFT JOIN Payments p ON bk.booking_id = p.booking_id
    WHERE  bk.booking_id = p_booking_id;

    IF v_status = 'Completed' THEN
        SET p_message = 'Cannot cancel a completed ride.';
    ELSEIF v_status = 'Cancelled' THEN
        SET p_message = 'Booking already cancelled.';
    ELSE
        -- 10% penalty if Ongoing, full refund if Pending/Confirmed
        IF v_status = 'Ongoing' THEN
            SET v_refund = v_amount * 0.90;
        ELSE
            SET v_refund = v_amount;
        END IF;

        -- Update booking
        UPDATE Bookings SET ride_status = 'Cancelled' WHERE booking_id = p_booking_id;
        UPDATE Payments SET payment_status = 'Refunded', amount = v_refund WHERE booking_id = p_booking_id;

        -- Add refund to wallet
        UPDATE Customers SET wallet_balance = wallet_balance + v_refund WHERE customer_id = v_customer;

        SET p_message = CONCAT('Cancelled. Refund of ₹', v_refund, ' added to wallet.');
    END IF;
END$$

DELIMITER ;

-- ============================================================
-- CALLING EXAMPLES (for demo)
-- ============================================================

-- Calculate fare example
-- CALL sp_calculate_fare('SUV', 15.5, 1, @fare);
-- SELECT @fare AS calculated_fare;

-- Create booking example
-- CALL sp_create_booking(3, 3, 'Indiranagar', 'Airport', 20.0, 1, 'Online', @bid, @fare, @msg);
-- SELECT @bid, @fare, @msg;

-- Cancel booking
-- CALL sp_cancel_booking(11, @msg);
-- SELECT @msg;

-- Query views
SELECT * FROM v_active_bookings;
SELECT * FROM v_monthly_revenue;
SELECT * FROM v_driver_performance ORDER BY avg_review_rating DESC;
SELECT * FROM v_customer_ltv LIMIT 10;
SELECT * FROM v_available_vehicles;
