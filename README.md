# 🚗 SmartRide — Smart Car Rental & Ride-Sharing System

A **full-stack management dashboard** for a car rental and ride-sharing platform, featuring a normalized MySQL database schema and a responsive, dark-mode frontend admin panel.

---

## 📋 Project Overview

SmartRide is a comprehensive car rental management system covering:
- **Multi-branch fleet management** across 4 city locations
- **Real-time booking lifecycle** (Pending → Confirmed → Ongoing → Completed)
- **Dynamic fare calculation** based on vehicle type, distance, and peak hours
- **Driver & customer management** with ratings and wallet support
- **Review system** with star ratings for drivers and vehicles
- **Analytics dashboard** with revenue charts, leaderboards, and CSV exports
- **Printable invoices** for completed bookings

---

## 🗂️ Project Structure

```
car rental system/
├── index.html           # Login portal (role-based access)
├── dashboard.html       # KPI overview + charts + activity feed
├── bookings.html        # Booking management + invoice print
├── vehicles.html        # Fleet management (card + table views)
├── drivers.html         # Driver profiles + availability controls
├── customers.html       # Customer profiles + wallet top-up
├── payments.html        # Transaction monitoring + refund actions
├── branches.html        # Branch performance comparison
├── reviews.html         # Customer review management + star ratings
├── reports.html         # Analytics + CSV export
├── pricing.html         # Dynamic pricing engine + fare calculator
├── 404.html             # Error page
│
├── css/
│   └── style.css        # Global design system (dark theme)
│
├── js/
│   ├── data.js          # Mock database + helper methods
│   └── shared.js        # Sidebar injection, toast, modal utilities
│
└── database/
    ├── schema.sql                   # Full DDL — all 8 tables
    ├── seed_data.sql                # Sample data (8 customers, 8 drivers, 10 vehicles, 12 bookings)
    ├── queries.sql                  # 20+ SQL queries (basic, JOINs, aggregates, subqueries, window functions, CTEs)
    ├── triggers_views_procedures.sql # 5 triggers, 5 views, 4 stored procedures
    └── normalization_and_ddl.sql    # 1NF → 4NF documentation + DDL/DML/Transaction examples
```

---

## 🗄️ Database Schema (MySQL)

### Tables (8 total — all in 4NF)

| Table      | Primary Key  | Description                                  |
|------------|-------------|----------------------------------------------|
| Branches   | branch_id   | Office locations with contact info           |
| Customers  | customer_id | Registered users with wallet & license       |
| Drivers    | driver_id   | Verified drivers with ratings & availability |
| Vehicles   | vehicle_id  | Fleet inventory by type and branch           |
| Pricing    | pricing_id  | Dynamic fare rules per vehicle type          |
| Bookings   | booking_id  | Ride records linking all entities            |
| Payments   | payment_id  | Transaction records per booking              |
| Reviews    | review_id   | Post-ride ratings for drivers and vehicles   |

### Normalization Status

All 8 tables satisfy **1NF → 4NF**. No redundancy, no partial or transitive dependencies.  
Intentional denormalizations (fare caching, rating caching) are documented in `normalization_and_ddl.sql`.

---

## 🚀 How to Run

### Option 1 — VS Code Live Server (Recommended)
1. Open the project folder in VS Code
2. Install the **Live Server** extension
3. Right-click `index.html` → **Open with Live Server**
4. Default URL: `http://localhost:5500`

### Option 2 — Any HTTP server
```bash
# Python
python -m http.server 5500

# Node.js (npx)
npx serve .
```

### Option 3 — Open directly
Double-click `index.html` (some JS features may be limited without a server)

---

## 🔐 Demo Login

| Role          | Username | Password |
|---------------|----------|----------|
| Administrator | admin    | admin123 |
| Manager       | manager  | mgr123   |
| Staff         | staff    | staff123 |

Click any demo account pill on the login page to auto-fill credentials.

---

## 🗃️ Database Setup (MySQL)

Run the SQL files in this order:

```sql
-- 1. Create schema and tables
SOURCE database/schema.sql;

-- 2. Insert sample data
SOURCE database/seed_data.sql;

-- 3. Create triggers, views, and stored procedures
SOURCE database/triggers_views_procedures.sql;

-- 4. Run example queries
SOURCE database/queries.sql;
```

---

## ✨ Key Features

### Frontend
- 🌙 **Dark mode** design with glassmorphism cards
- 📊 **Live KPI dashboards** with animated stat cards
- 🔍 **Search + filter** on every data table
- 🧾 **Printable invoices** for completed bookings
- ⬇️ **CSV export** for bookings and payments
- ⭐ **Interactive star rating** picker in reviews
- 💰 **Live fare calculator** with distance slider
- 📡 **Demand level controls** for dynamic pricing

### Database
- 🔄 **5 Triggers**: auto vehicle status, double-booking prevention, auto payment record, driver status sync, customer rating update
- 👁️ **5 Views**: active bookings, monthly revenue, available vehicles, driver performance, customer LTV
- ⚙️ **4 Stored Procedures**: fare calculation, driver assignment, full booking creation, cancel + refund
- 🪟 **Window Functions**: RANK, DENSE_RANK, LAG, LEAD, PERCENT_RANK, NTILE, running totals
- 📝 **CTEs**: multi-level customer analysis, VIP detection, revenue gap analysis

---

## 🛠️ Tech Stack

| Layer    | Technology                        |
|----------|-----------------------------------|
| Frontend | HTML5, CSS3, Vanilla JavaScript   |
| Fonts    | Google Fonts — Outfit             |
| Database | MySQL 8.0+                        |
| Server   | VS Code Live Server / any HTTP server |

---

## 📈 Sample Data Summary

- **4** branches across Bengaluru
- **8** customers with varied wallet balances (₹80 – ₹2,000)
- **8** drivers across all branches (2–10 years experience)
- **10** vehicles (Hatchback, Sedan, SUV, Luxury, Electric)
- **12** bookings (May 2025) covering all status types
- **12** payment records (Online / Cash / Wallet)
- **6** reviews with ratings

---

## 👨‍💻 Author

Built as a comprehensive database management system project demonstrating:
- Relational database design & normalization (1NF–4NF)
- Advanced SQL (window functions, CTEs, stored procedures, triggers)
- Modern frontend development with a production-quality UI

---

*SmartRide — Smart Car Rental & Ride-Sharing Management System*
