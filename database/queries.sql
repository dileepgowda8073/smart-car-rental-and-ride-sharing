-- ============================================================
-- SQL Queries — Smart Car Rental & Ride-Sharing System
-- ============================================================
USE car_rental_db;

-- ============================================================
-- SECTION 1: BASIC QUERIES
-- ============================================================

-- 1.1 List all available vehicles
SELECT v.vehicle_id, v.vehicle_number, v.brand, v.model,
       v.vehicle_type, v.fuel_type, v.seating_capacity,
       b.branch_name, b.location
FROM Vehicles v
JOIN Branches b ON v.branch_id = b.branch_id
WHERE v.status = 'Available'
ORDER BY v.vehicle_type;

-- 1.2 Customer booking history
SELECT c.full_name, c.email,
       bk.booking_id, bk.pickup_location, bk.drop_location,
       bk.distance_km, bk.fare_amount, bk.ride_status, bk.booking_date
FROM Customers c
JOIN Bookings bk ON c.customer_id = bk.customer_id
WHERE c.customer_id = 1
ORDER BY bk.booking_date DESC;

-- 1.3 Driver ride count (total rides per driver)
SELECT d.full_name, d.rating, d.availability_status,
       COUNT(bk.booking_id) AS total_rides
FROM Drivers d
LEFT JOIN Bookings bk ON d.driver_id = bk.driver_id
GROUP BY d.driver_id
ORDER BY total_rides DESC;

-- ============================================================
-- SECTION 2: JOIN QUERIES
-- ============================================================

-- 2.1 Customer + Full Booking Details
SELECT c.full_name AS customer_name,
       c.phone_number,
       bk.booking_id,
       bk.pickup_location,
       bk.drop_location,
       bk.distance_km,
       bk.fare_amount,
       bk.ride_status,
       d.full_name   AS driver_name,
       v.brand, v.model, v.vehicle_type,
       p.payment_method, p.payment_status
FROM Customers c
JOIN Bookings bk  ON c.customer_id  = bk.customer_id
JOIN Drivers d    ON bk.driver_id   = d.driver_id
JOIN Vehicles v   ON bk.vehicle_id  = v.vehicle_id
LEFT JOIN Payments p ON bk.booking_id = p.booking_id
ORDER BY bk.booking_date DESC;

-- 2.2 Driver + Vehicle Assignments (active rides)
SELECT d.full_name  AS driver_name,
       d.phone_number,
       d.rating     AS driver_rating,
       v.brand, v.model, v.vehicle_type,
       bk.pickup_location,
       bk.drop_location,
       bk.ride_status
FROM Drivers d
JOIN Bookings bk ON d.driver_id  = bk.driver_id
JOIN Vehicles v  ON bk.vehicle_id = v.vehicle_id
WHERE bk.ride_status IN ('Confirmed','Ongoing');

-- 2.3 Branch + Vehicle inventory summary
SELECT b.branch_name, b.location,
       COUNT(v.vehicle_id)                                   AS total_vehicles,
       SUM(v.status = 'Available')                           AS available,
       SUM(v.status = 'Booked')                             AS booked,
       SUM(v.status = 'Under Maintenance')                  AS maintenance
FROM Branches b
LEFT JOIN Vehicles v ON b.branch_id = v.branch_id
GROUP BY b.branch_id
ORDER BY b.branch_name;

-- ============================================================
-- SECTION 3: AGGREGATE QUERIES
-- ============================================================

-- 3.1 Total revenue (from completed payments)
SELECT SUM(amount) AS total_revenue,
       COUNT(*)    AS total_transactions
FROM Payments
WHERE payment_status = 'Completed';

-- 3.2 Most booked vehicle type
SELECT v.vehicle_type,
       COUNT(bk.booking_id) AS bookings,
       SUM(bk.fare_amount)  AS revenue
FROM Vehicles v
JOIN Bookings bk ON v.vehicle_id = bk.vehicle_id
GROUP BY v.vehicle_type
ORDER BY bookings DESC;

-- 3.3 Highest rated drivers
SELECT d.full_name, d.rating, d.experience_years,
       COUNT(bk.booking_id) AS rides_completed,
       b.branch_name
FROM Drivers d
LEFT JOIN Bookings bk ON d.driver_id = bk.driver_id AND bk.ride_status = 'Completed'
LEFT JOIN Branches b  ON d.branch_id = b.branch_id
GROUP BY d.driver_id
ORDER BY d.rating DESC
LIMIT 5;

-- 3.4 Monthly revenue report
SELECT DATE_FORMAT(p.transaction_date, '%Y-%m') AS month,
       COUNT(p.payment_id)  AS transactions,
       SUM(p.amount)        AS total_revenue,
       AVG(p.amount)        AS avg_fare
FROM Payments p
WHERE p.payment_status = 'Completed'
GROUP BY month
ORDER BY month DESC;

-- 3.5 Revenue by payment method
SELECT payment_method,
       COUNT(*)    AS count,
       SUM(amount) AS total
FROM Payments
WHERE payment_status = 'Completed'
GROUP BY payment_method;

-- ============================================================
-- SECTION 4: NESTED (SUBQUERY) QUERIES
-- ============================================================

-- 4.1 Customers with more than 2 completed rides
SELECT customer_id, full_name, email, phone_number, rating
FROM Customers
WHERE customer_id IN (
    SELECT customer_id
    FROM Bookings
    WHERE ride_status = 'Completed'
    GROUP BY customer_id
    HAVING COUNT(*) > 2
);

-- 4.2 Drivers assigned to Luxury vehicles
SELECT DISTINCT d.full_name, d.phone_number, d.rating, d.experience_years
FROM Drivers d
WHERE d.driver_id IN (
    SELECT bk.driver_id
    FROM Bookings bk
    JOIN Vehicles v ON bk.vehicle_id = v.vehicle_id
    WHERE v.vehicle_type = 'Luxury'
    AND bk.driver_id IS NOT NULL
);

-- 4.3 Vehicles never booked
SELECT vehicle_id, vehicle_number, brand, model, vehicle_type
FROM Vehicles
WHERE vehicle_id NOT IN (
    SELECT DISTINCT vehicle_id FROM Bookings
);

-- 4.4 Customers whose total spending > average
SELECT c.full_name, c.email, SUM(p.amount) AS total_spent
FROM Customers c
JOIN Bookings bk ON c.customer_id = bk.customer_id
JOIN Payments p  ON bk.booking_id = p.booking_id
WHERE p.payment_status = 'Completed'
GROUP BY c.customer_id
HAVING total_spent > (
    SELECT AVG(sub.total)
    FROM (
        SELECT SUM(p2.amount) AS total
        FROM Payments p2
        WHERE p2.payment_status = 'Completed'
        GROUP BY p2.booking_id
    ) sub
);

-- ============================================================
-- SECTION 5: WINDOW FUNCTIONS (Advanced Analytics)
-- ============================================================

-- 5.1 Rank drivers by rating within each branch
SELECT d.full_name,
       d.rating,
       d.experience_years,
       b.branch_name,
       RANK()       OVER (PARTITION BY d.branch_id ORDER BY d.rating DESC)       AS rank_in_branch,
       DENSE_RANK() OVER (ORDER BY d.rating DESC)                                AS overall_rank,
       ROW_NUMBER() OVER (PARTITION BY d.branch_id ORDER BY d.experience_years DESC) AS exp_rank
FROM Drivers d
LEFT JOIN Branches b ON d.branch_id = b.branch_id;

-- 5.2 Running total revenue per booking (chronological)
SELECT bk.booking_id,
       bk.booking_date,
       c.full_name            AS customer_name,
       bk.fare_amount,
       SUM(bk.fare_amount) OVER (
           ORDER BY bk.booking_date
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       )                      AS running_revenue
FROM Bookings bk
JOIN Customers c ON bk.customer_id = c.customer_id
WHERE bk.ride_status = 'Completed'
ORDER BY bk.booking_date;

-- 5.3 Compare each booking fare to the customer's own average fare (LAG / LEAD)
SELECT bk.booking_id,
       c.full_name,
       bk.booking_date,
       bk.fare_amount,
       LAG(bk.fare_amount)  OVER (PARTITION BY bk.customer_id ORDER BY bk.booking_date) AS prev_fare,
       LEAD(bk.fare_amount) OVER (PARTITION BY bk.customer_id ORDER BY bk.booking_date) AS next_fare,
       AVG(bk.fare_amount)  OVER (PARTITION BY bk.customer_id)                          AS customer_avg_fare,
       bk.fare_amount - AVG(bk.fare_amount) OVER (PARTITION BY bk.customer_id)          AS diff_from_avg
FROM Bookings bk
JOIN Customers c ON bk.customer_id = c.customer_id
WHERE bk.ride_status = 'Completed'
ORDER BY bk.customer_id, bk.booking_date;

-- 5.4 Percentile rank of each vehicle's revenue contribution
SELECT v.brand, v.model, v.vehicle_type,
       COUNT(bk.booking_id)               AS total_bookings,
       COALESCE(SUM(bk.fare_amount), 0)   AS total_revenue,
       PERCENT_RANK() OVER (ORDER BY COALESCE(SUM(bk.fare_amount), 0)) AS revenue_percentile,
       NTILE(4)       OVER (ORDER BY COALESCE(SUM(bk.fare_amount), 0)) AS revenue_quartile
FROM Vehicles v
LEFT JOIN Bookings bk ON v.vehicle_id = bk.vehicle_id AND bk.ride_status = 'Completed'
GROUP BY v.vehicle_id
ORDER BY total_revenue DESC;

-- 5.5 Moving 3-booking average fare per driver
SELECT bk.booking_id,
       d.full_name    AS driver_name,
       bk.fare_amount,
       bk.booking_date,
       AVG(bk.fare_amount) OVER (
           PARTITION BY bk.driver_id
           ORDER BY bk.booking_date
           ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS moving_avg_3
FROM Bookings bk
JOIN Drivers d ON bk.driver_id = d.driver_id
WHERE bk.ride_status = 'Completed'
ORDER BY bk.driver_id, bk.booking_date;

-- ============================================================
-- SECTION 6: COMMON TABLE EXPRESSIONS (CTEs)
-- ============================================================

-- 6.1 CTE: Top 3 customers by booking count + their total spend
WITH customer_stats AS (
    SELECT c.customer_id,
           c.full_name,
           c.email,
           COUNT(bk.booking_id)         AS booking_count,
           COALESCE(SUM(p.amount), 0)   AS total_spent
    FROM Customers c
    LEFT JOIN Bookings bk ON c.customer_id = bk.customer_id
    LEFT JOIN Payments p  ON bk.booking_id = p.booking_id AND p.payment_status = 'Completed'
    GROUP BY c.customer_id
),
ranked_customers AS (
    SELECT *,
           RANK() OVER (ORDER BY booking_count DESC, total_spent DESC) AS rnk
    FROM customer_stats
)
SELECT full_name, email, booking_count, total_spent, rnk
FROM ranked_customers
WHERE rnk <= 3
ORDER BY rnk;

-- 6.2 CTE: Fleet availability snapshot per branch
WITH branch_fleet AS (
    SELECT b.branch_id,
           b.branch_name,
           COUNT(v.vehicle_id)                         AS total_vehicles,
           SUM(v.status = 'Available')                AS available,
           SUM(v.status = 'Booked')                   AS booked,
           SUM(v.status = 'Under Maintenance')        AS under_maintenance
    FROM Branches b
    LEFT JOIN Vehicles v ON b.branch_id = v.branch_id
    GROUP BY b.branch_id
)
SELECT branch_name,
       total_vehicles,
       available,
       booked,
       under_maintenance,
       ROUND(available / NULLIF(total_vehicles, 0) * 100, 1) AS availability_pct
FROM branch_fleet
ORDER BY availability_pct DESC;

-- 6.3 Recursive CTE: Driver experience tiers (illustrative hierarchy)
WITH RECURSIVE exp_tiers AS (
    -- Seed: minimum tier
    SELECT 0 AS min_years, 2 AS max_years, 'Junior'   AS tier
    UNION ALL SELECT 3, 5, 'Mid-Level'
    UNION ALL SELECT 6, 9, 'Senior'
    UNION ALL SELECT 10, 99, 'Expert'
)
SELECT d.full_name, d.experience_years,
       et.tier,
       d.rating,
       b.branch_name
FROM Drivers d
JOIN exp_tiers et ON d.experience_years BETWEEN et.min_years AND et.max_years
LEFT JOIN Branches b ON d.branch_id = b.branch_id
ORDER BY d.experience_years DESC;

-- 6.4 CTE: Identify "VIP" customers (3+ rides AND avg fare > ₹300)
WITH ride_summary AS (
    SELECT bk.customer_id,
           COUNT(*)          AS ride_count,
           AVG(bk.fare_amount) AS avg_fare,
           MAX(bk.fare_amount) AS max_fare,
           SUM(bk.fare_amount) AS total_spent
    FROM Bookings bk
    WHERE bk.ride_status = 'Completed'
    GROUP BY bk.customer_id
),
vip_customers AS (
    SELECT rs.*, c.full_name, c.email, c.wallet_balance, c.rating
    FROM ride_summary rs
    JOIN Customers c ON rs.customer_id = c.customer_id
    WHERE rs.ride_count >= 2
      AND rs.avg_fare > 200
)
SELECT full_name, email, ride_count, avg_fare,
       total_spent, wallet_balance, rating,
       'VIP' AS customer_tier
FROM vip_customers
ORDER BY total_spent DESC;

-- 6.5 Multi-CTE: Revenue gap analysis (actual vs potential)
WITH vehicle_revenue AS (
    SELECT v.vehicle_id, v.brand, v.model, v.vehicle_type,
           COUNT(bk.booking_id)         AS bookings_made,
           COALESCE(SUM(bk.fare_amount),0) AS actual_revenue
    FROM Vehicles v
    LEFT JOIN Bookings bk ON v.vehicle_id = bk.vehicle_id AND bk.ride_status = 'Completed'
    GROUP BY v.vehicle_id
),
pricing_ref AS (
    SELECT vehicle_type,
           base_fare + 15 * rate_per_km AS sample_15km_fare   -- 15 km baseline
    FROM Pricing
),
revenue_analysis AS (
    SELECT vr.*,
           pr.sample_15km_fare,
           vr.bookings_made * pr.sample_15km_fare             AS potential_revenue,
           (vr.bookings_made * pr.sample_15km_fare) - vr.actual_revenue AS revenue_gap
    FROM vehicle_revenue vr
    JOIN pricing_ref pr ON vr.vehicle_type = pr.vehicle_type
)
SELECT brand, model, vehicle_type, bookings_made,
       actual_revenue, potential_revenue, revenue_gap,
       ROUND(actual_revenue / NULLIF(potential_revenue,0) * 100, 1) AS efficiency_pct
FROM revenue_analysis
ORDER BY revenue_gap DESC;

-- ============================================================
-- SECTION 7: EXECUTIVE SUMMARY QUERY
-- ============================================================

-- 7.1 One-shot KPI dashboard query
SELECT
    (SELECT COUNT(*) FROM Customers)                                           AS total_customers,
    (SELECT COUNT(*) FROM Drivers WHERE availability_status = 'Available')    AS available_drivers,
    (SELECT COUNT(*) FROM Vehicles WHERE status = 'Available')                AS available_vehicles,
    (SELECT COUNT(*) FROM Bookings WHERE ride_status = 'Ongoing')             AS active_rides,
    (SELECT COUNT(*) FROM Bookings WHERE ride_status = 'Pending')             AS pending_bookings,
    (SELECT COALESCE(SUM(amount),0) FROM Payments WHERE payment_status='Completed') AS total_revenue,
    (SELECT AVG(rating) FROM Drivers)                                          AS avg_driver_rating,
    (SELECT AVG(rating) FROM Customers)                                        AS avg_customer_rating,
    (SELECT COUNT(*) FROM Reviews)                                             AS total_reviews,
    (SELECT ROUND(
        COUNT(CASE WHEN ride_status='Cancelled' THEN 1 END) * 100.0 / COUNT(*), 2
     ) FROM Bookings)                                                          AS cancellation_rate_pct;

