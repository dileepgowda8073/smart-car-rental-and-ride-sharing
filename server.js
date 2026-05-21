const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// Serve static frontend files
app.use(express.static(__dirname));

// Mapping helpers from DB schema to frontend mockup format
const mapBranch = (b) => ({
  id: b.branch_id,
  name: b.branch_name,
  location: b.location,
  contact: b.contact_number
});

const mapCustomer = (c) => ({
  id: c.customer_id,
  name: c.full_name,
  phone: c.phone_number,
  email: c.email,
  address: c.address,
  license: c.license_number,
  wallet: Number(c.wallet_balance),
  rating: Number(c.rating)
});

const mapDriver = (d, bookings = []) => ({
  id: d.driver_id,
  name: d.full_name,
  email: d.email || '',
  license: d.license_number,
  exp: d.experience_years,
  phone: d.phone_number,
  status: d.availability_status,
  rating: Number(d.rating),
  branch_id: d.branch_id,
  rides: bookings.filter(b => b.driver_id === d.driver_id && b.ride_status === 'Completed').length
});

const mapVehicle = (v) => ({
  id: v.vehicle_id,
  number: v.vehicle_number,
  model: v.model,
  brand: v.brand,
  type: v.vehicle_type,
  fuel: v.fuel_type,
  seats: v.seating_capacity,
  status: v.status,
  branch_id: v.branch_id
});

const mapPricing = (p) => ({
  id: p.pricing_id,
  type: p.vehicle_type,
  base: Number(p.base_fare),
  rate: Number(p.rate_per_km),
  peak: Number(p.peak_charge),
  demand: p.demand_level
});

const mapBooking = (b) => ({
  id: b.booking_id,
  cid: b.customer_id,
  did: b.driver_id,
  vid: b.vehicle_id,
  pickup: b.pickup_location,
  drop: b.drop_location,
  dist: Number(b.distance_km),
  date: b.booking_date ? new Date(b.booking_date).toISOString().slice(0, 10) : '',
  status: b.ride_status,
  fare: Number(b.fare_amount),
  mileage_start: b.mileage_start ? Number(b.mileage_start) : null,
  mileage_end: b.mileage_end ? Number(b.mileage_end) : null,
  signature: b.signature || null,
  notes: b.notes || null
});

const mapPayment = (p) => ({
  id: p.payment_id,
  bid: p.booking_id,
  method: p.payment_method,
  amount: Number(p.amount),
  status: p.payment_status,
  date: p.transaction_date ? new Date(p.transaction_date).toISOString().slice(0, 10) : ''
});

const mapReview = (r) => ({
  id: r.review_id,
  bid: r.booking_id,
  cid: r.customer_id,
  did: r.driver_id,
  vid: r.vehicle_id,
  driverRating: Number(r.driver_rating),
  vehicleRating: Number(r.vehicle_rating),
  comment: r.comments,
  date: r.review_date ? new Date(r.review_date).toISOString().slice(0, 10) : ''
});

// GET /api/state - Return full current database state mapped into JS mock DB format
app.get('/api/state', async (req, res) => {
  try {
    const branches = await db.query("SELECT * FROM Branches");
    const customers = await db.query("SELECT * FROM Customers");
    const bookingsRaw = await db.query("SELECT * FROM Bookings");
    const drivers = await db.query("SELECT * FROM Drivers");
    const vehicles = await db.query("SELECT * FROM Vehicles");
    const pricing = await db.query("SELECT * FROM Pricing");
    const payments = await db.query("SELECT * FROM Payments");
    const reviews = await db.query(`
      SELECT r.*, b.driver_id, b.vehicle_id 
      FROM Reviews r 
      LEFT JOIN Bookings b ON r.booking_id = b.booking_id
    `);
    const inspections = await db.query("SELECT * FROM Inspections");

    res.json({
      branches: branches.map(mapBranch),
      customers: customers.map(mapCustomer),
      drivers: drivers.map(d => mapDriver(d, bookingsRaw)),
      vehicles: vehicles.map(mapVehicle),
      pricing: pricing.map(mapPricing),
      bookings: bookingsRaw.map(mapBooking),
      payments: payments.map(mapPayment),
      reviews: reviews.map(mapReview),
      inspections: inspections
    });
  } catch (err) {
    console.error("Error loading state:", err);
    res.status(500).json({ error: "Failed to load state", details: err.message });
  }
});

// POST /api/bookings - Create new booking and execute workflows
app.post('/api/bookings', async (req, res) => {
  try {
    const { cid, did, vid, pickup, drop, dist, date, status, fare } = req.body;
    
    // Retrieve vehicle pricing type
    const [vehicle] = await db.query("SELECT * FROM Vehicles WHERE vehicle_id = ?", [vid]);
    if (!vehicle) {
      return res.status(400).json({ error: "Vehicle not found" });
    }
    
    // Calculate fare if not provided
    let calculatedFare = fare;
    if (calculatedFare === undefined || calculatedFare === null) {
      const [pricing] = await db.query("SELECT * FROM Pricing WHERE vehicle_type = ?", [vehicle.vehicle_type]);
      if (pricing) {
        calculatedFare = pricing.base_fare + dist * pricing.rate_per_km;
      } else {
        calculatedFare = 0;
      }
    }

    // Insert Booking
    const result = await db.query(
      `INSERT INTO Bookings (customer_id, driver_id, vehicle_id, pickup_location, drop_location, distance_km, ride_status, fare_amount) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [cid, did || null, vid, pickup, drop, dist, status || 'Pending', calculatedFare]
    );
    const bookingId = result.insertId;

    // Update vehicle to 'Booked'
    if (!status || ['Pending', 'Confirmed', 'Ongoing'].includes(status)) {
      await db.query("UPDATE Vehicles SET status = 'Booked' WHERE vehicle_id = ?", [vid]);
    }

    // Update driver availability status
    if (did) {
      if (status === 'Ongoing') {
        await db.query("UPDATE Drivers SET availability_status = 'On Ride' WHERE driver_id = ?", [did]);
      } else if (!status || status === 'Pending' || status === 'Confirmed') {
        await db.query("UPDATE Drivers SET availability_status = 'Available' WHERE driver_id = ?", [did]);
      }
    }

    // Create corresponding Payment
    await db.query(
      `INSERT INTO Payments (booking_id, payment_method, amount, payment_status) 
       VALUES (?, 'Online', ?, ?)`,
      [bookingId, calculatedFare, status === 'Completed' ? 'Completed' : 'Pending']
    );

    // Retrieve customer details for notifications
    const [customer] = await db.query("SELECT * FROM Customers WHERE customer_id = ?", [cid]);
    const customerName = customer ? customer.full_name : 'Guest';
    const customerEmail = customer ? customer.email : 'guest@example.com';

    const mailBox = `
┌──────────────────────────────────────────────────────────┐
│ 📧 EMAIL DISPATCH SIMULATOR                              │
├──────────────────────────────────────────────────────────┤
│ To:      admin@smartride.com, ${customerEmail}
│ Subject: 🚨 New Booking Registered - Booking #${bookingId}
├──────────────────────────────────────────────────────────┤
│ Hello ${customerName},
│
│ Your ride has been successfully booked!
│
│ Booking Details:
│  • Booking ID: #${bookingId}
│  • Pickup:     ${pickup}
│  • Drop:       ${drop}
│  • Distance:   ${dist} km
│  • Est. Fare:  ₹${calculatedFare}
│
│ The administrator has been notified. We will update you
│ once the ride status changes.
│
│ Safe travels,
│ SmartRide Team
└──────────────────────────────────────────────────────────┘
`;
    console.log('\x1b[36m%s\x1b[0m', mailBox);

    res.status(201).json({ success: true, bookingId, fare: calculatedFare });
  } catch (err) {
    console.error("Error creating booking:", err);
    res.status(500).json({ error: "Failed to create booking", details: err.message });
  }
});

// PUT /api/bookings/:id/status - Update status and perform cancellation/release logic
app.put('/api/bookings/:id/status', async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { status } = req.body;

    const [booking] = await db.query("SELECT * FROM Bookings WHERE booking_id = ?", [bookingId]);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const previousStatus = booking.ride_status;

    // Update Booking status
    await db.query("UPDATE Bookings SET ride_status = ? WHERE booking_id = ?", [status, bookingId]);

    // Handle ride lifecycle workflows (releasing assets & drivers)
    if (['Completed', 'Cancelled'].includes(status)) {
      // Set vehicle back to available
      await db.query("UPDATE Vehicles SET status = 'Available' WHERE vehicle_id = ?", [booking.vehicle_id]);
      
      // Set driver back to available
      if (booking.driver_id) {
        await db.query("UPDATE Drivers SET availability_status = 'Available' WHERE driver_id = ?", [booking.driver_id]);
      }

      // Handle payments & cancellation penalties
      if (status === 'Completed') {
        await db.query("UPDATE Payments SET payment_status = 'Completed' WHERE booking_id = ?", [bookingId]);

        // Retrieve customer details for notifications
        const [customer] = await db.query("SELECT * FROM Customers WHERE customer_id = ?", [booking.customer_id]);
        const customerName = customer ? customer.full_name : 'Guest';
        const customerEmail = customer ? customer.email : 'guest@example.com';

        const mailBox = `
┌──────────────────────────────────────────────────────────┐
│ 📧 EMAIL DISPATCH SIMULATOR                              │
├──────────────────────────────────────────────────────────┤
│ To:      admin@smartride.com, ${customerEmail}
│ Subject: 🏁 Ride Completed & Invoice Ready - Booking #${bookingId}
├──────────────────────────────────────────────────────────┤
│ Hello ${customerName},
│
│ Thank you for riding with SmartRide! Your ride is completed.
│
│ Summary of Ride:
│  • Booking ID: #${bookingId}
│  • Route:      ${booking.pickup_location} ➔ ${booking.drop_location}
│  • Distance:   ${booking.distance_km} km
│  • Paid Amount:₹${booking.fare_amount} (Status: Completed)
│
│ We hope you enjoyed your ride. Please consider leaving a
│ review for your driver.
│
│ Best regards,
│ SmartRide Team
└──────────────────────────────────────────────────────────┘
`;
        console.log('\x1b[32m%s\x1b[0m', mailBox);
      } else if (status === 'Cancelled') {
        const [payment] = await db.query("SELECT * FROM Payments WHERE booking_id = ?", [bookingId]);
        if (payment && payment.payment_status !== 'Refunded') {
          const penalty = previousStatus === 'Ongoing' ? 0.10 : 0.00; // 10% penalty if cancelled mid-ride
          const refund = payment.amount * (1.00 - penalty);
          
          await db.query("UPDATE Payments SET payment_status = 'Refunded', amount = ? WHERE booking_id = ?", [refund, bookingId]);
          
          // Refund the amount to the customer wallet
          await db.query("UPDATE Customers SET wallet_balance = wallet_balance + ? WHERE customer_id = ?", [refund, booking.customer_id]);
        }
      }
    } else if (status === 'Ongoing') {
      if (booking.driver_id) {
        await db.query("UPDATE Drivers SET availability_status = 'On Ride' WHERE driver_id = ?", [booking.driver_id]);
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Error updating booking status:", err);
    res.status(500).json({ error: "Failed to update booking status", details: err.message });
  }
});

// PUT /api/bookings/:id/execution - Update starting/ending mileage, signatures, remarks
app.put('/api/bookings/:id/execution', async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { mileage_start, mileage_end, signature, notes } = req.body;

    const fields = [];
    const params = [];
    if (mileage_start !== undefined && mileage_start !== null) { fields.push("mileage_start = ?"); params.push(mileage_start); }
    if (mileage_end !== undefined && mileage_end !== null) { fields.push("mileage_end = ?"); params.push(mileage_end); }
    if (signature !== undefined && signature !== null) { fields.push("signature = ?"); params.push(signature); }
    if (notes !== undefined && notes !== null) { fields.push("notes = ?"); params.push(notes); }

    if (fields.length === 0) {
      return res.json({ success: true, message: "No execution fields to update" });
    }

    params.push(bookingId);
    await db.query(`UPDATE Bookings SET ${fields.join(', ')} WHERE booking_id = ?`, params);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating booking execution details:", err);
    res.status(500).json({ error: "Failed to update execution details", details: err.message });
  }
});

// POST /api/bookings/:id/inspection - Create dynamic safety checklist reports
app.post('/api/bookings/:id/inspection', async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { driver_id, type, tires, lights, body, brakes, fuel_level, mileage, notes } = req.body;

    await db.query(
      `INSERT INTO Inspections (booking_id, driver_id, type, tires, lights, body, brakes, fuel_level, mileage, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bookingId, driver_id, type, tires, lights, body, brakes, fuel_level, mileage, notes || '']
    );

    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Error logging vehicle inspection:", err);
    res.status(500).json({ error: "Failed to log inspection", details: err.message });
  }
});

// POST /api/customers - Register customer
app.post('/api/customers', async (req, res) => {
  try {
    const { name, phone, email, license, wallet, address } = req.body;
    const result = await db.query(
      `INSERT INTO Customers (full_name, phone_number, email, address, license_number, wallet_balance, rating) 
       VALUES (?, ?, ?, ?, ?, ?, 5.0)`,
      [name, phone, email, address || '', license, wallet || 0]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    console.error("Error registering customer:", err);
    res.status(500).json({ error: "Failed to register customer", details: err.message });
  }
});

// PUT /api/customers/:id/wallet - Update wallet balance
app.put('/api/customers/:id/wallet', async (req, res) => {
  try {
    const customerId = req.params.id;
    const { amount } = req.body; // Wallet balance change delta
    await db.query("UPDATE Customers SET wallet_balance = wallet_balance + ? WHERE customer_id = ?", [amount, customerId]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating customer wallet:", err);
    res.status(500).json({ error: "Failed to update wallet", details: err.message });
  }
});

// POST /api/drivers - Register driver
app.post('/api/drivers', async (req, res) => {
  try {
    const { name, email, license, exp, phone, branch_id } = req.body;
    const result = await db.query(
      `INSERT INTO Drivers (full_name, email, license_number, experience_years, phone_number, availability_status, rating, branch_id) 
       VALUES (?, ?, ?, ?, ?, 'Available', 5.0, ?)`,
      [name, email || '', license, exp, phone, branch_id || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    console.error("Error adding driver:", err);
    res.status(500).json({ error: "Failed to add driver", details: err.message });
  }
});

// PUT /api/drivers/:id/status - Update driver status
app.put('/api/drivers/:id/status', async (req, res) => {
  try {
    const driverId = req.params.id;
    const { status } = req.body;
    await db.query("UPDATE Drivers SET availability_status = ? WHERE driver_id = ?", [status, driverId]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating driver status:", err);
    res.status(500).json({ error: "Failed to update driver status", details: err.message });
  }
});

// POST /api/vehicles - Register vehicle
app.post('/api/vehicles', async (req, res) => {
  try {
    const { number, brand, model, type, fuel, seats, branch_id } = req.body;
    await db.query(
      `INSERT INTO Vehicles (vehicle_number, brand, model, vehicle_type, fuel_type, seating_capacity, status, branch_id) 
       VALUES (?, ?, ?, ?, ?, ?, 'Available', ?)`,
      [number, brand, model, type, fuel, seats, branch_id || null]
    );
    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Error adding vehicle:", err);
    res.status(500).json({ error: "Failed to add vehicle", details: err.message });
  }
});

// PUT /api/vehicles/:id/status - Update vehicle status
app.put('/api/vehicles/:id/status', async (req, res) => {
  try {
    const vehicleId = req.params.id;
    const { status } = req.body;
    await db.query("UPDATE Vehicles SET status = ? WHERE vehicle_id = ?", [status, vehicleId]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating vehicle status:", err);
    res.status(500).json({ error: "Failed to update vehicle status", details: err.message });
  }
});

// PUT /api/payments/:id/status - Update payment status
app.put('/api/payments/:id/status', async (req, res) => {
  try {
    const paymentId = req.params.id;
    const { status } = req.body;
    await db.query("UPDATE Payments SET payment_status = ? WHERE payment_id = ?", [status, paymentId]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating payment status:", err);
    res.status(500).json({ error: "Failed to update payment status", details: err.message });
  }
});

// POST /api/reviews - Add a review
app.post('/api/reviews', async (req, res) => {
  try {
    const { bid, cid, driverRating, vehicleRating, comments } = req.body;
    
    // Retrieve booking details to get did and vid
    const [booking] = await db.query("SELECT * FROM Bookings WHERE booking_id = ?", [bid]);
    if (!booking) {
      return res.status(400).json({ error: "Booking not found" });
    }

    await db.query(
      `INSERT INTO Reviews (booking_id, customer_id, driver_rating, vehicle_rating, comments) 
       VALUES (?, ?, ?, ?, ?)`,
      [bid, cid || booking.customer_id, driverRating, vehicleRating, comments || '']
    );

    // Update driver rating
    if (booking.driver_id && driverRating !== undefined) {
      const reviews = await db.query("SELECT driver_rating FROM Reviews WHERE booking_id IN (SELECT booking_id FROM Bookings WHERE driver_id = ?)", [booking.driver_id]);
      if (reviews.length > 0) {
        const avg = reviews.reduce((sum, r) => sum + Number(r.driver_rating), 0) / reviews.length;
        await db.query("UPDATE Drivers SET rating = ? WHERE driver_id = ?", [Number(avg.toFixed(2)), booking.driver_id]);
      }
    }

    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Error submitting review:", err);
    res.status(500).json({ error: "Failed to submit review", details: err.message });
  }
});

// PUT /api/pricing/:id - Update pricing rule
app.put('/api/pricing/:id', async (req, res) => {
  try {
    const pricingId = req.params.id;
    const { base, rate, peak, demand } = req.body;
    
    const fields = [];
    const params = [];
    if (base !== undefined) { fields.push("base_fare = ?"); params.push(base); }
    if (rate !== undefined) { fields.push("rate_per_km = ?"); params.push(rate); }
    if (peak !== undefined) { fields.push("peak_charge = ?"); params.push(peak); }
    if (demand !== undefined) { fields.push("demand_level = ?"); params.push(demand); }
    
    if (fields.length === 0) {
      return res.json({ success: true, message: "No fields to update" });
    }
    
    params.push(pricingId);
    await db.query(`UPDATE Pricing SET ${fields.join(', ')} WHERE pricing_id = ?`, params);
    res.json({ success: true });
  } catch (err) {
    console.error("Error updating pricing:", err);
    res.status(500).json({ error: "Failed to update pricing", details: err.message });
  }
});

// POST /api/branches - Add a branch
app.post('/api/branches', async (req, res) => {
  try {
    const { name, location, contact } = req.body;
    await db.query(
      `INSERT INTO Branches (branch_name, location, contact_number) VALUES (?, ?, ?)`,
      [name, location, contact]
    );
    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Error adding branch:", err);
    res.status(500).json({ error: "Failed to add branch", details: err.message });
  }
});

// Initialize database connection then bind server
db.init().then(() => {
  app.listen(PORT, () => {
    console.log(`[Server] SmartRide API backend listening on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error("[Server] Database initialization failed:", err);
  process.exit(1);
});
