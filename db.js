const mysql = require('mysql2/promise');
const sqlite3 = require('sqlite3');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const useMysql = process.env.USE_MYSQL === 'true';
let mysqlPool = null;
let sqliteDb = null;

// Standardize response format for queries:
// For SELECT: returns array of rows.
// For INSERT: returns { insertId, affectedRows }
// For UPDATE/DELETE: returns { affectedRows }
async function query(sql, params = []) {
  if (useMysql) {
    if (!mysqlPool) {
      throw new Error("MySQL database not initialized");
    }
    // Convert SQLite syntax parameters (? to ?) if needed (MySQL also uses ?)
    const [rows, fields] = await mysqlPool.execute(sql, params);
    if (sql.trim().toUpperCase().startsWith('INSERT')) {
      return { insertId: rows.insertId, affectedRows: rows.affectedRows };
    }
    if (sql.trim().toUpperCase().startsWith('UPDATE') || sql.trim().toUpperCase().startsWith('DELETE')) {
      return { affectedRows: rows.affectedRows };
    }
    return rows;
  } else {
    if (!sqliteDb) {
      throw new Error("SQLite database not initialized");
    }
    return new Promise((resolve, reject) => {
      const isSelect = sql.trim().toUpperCase().startsWith('SELECT') || sql.trim().toUpperCase().startsWith('PRAGMA');
      if (isSelect) {
        sqliteDb.all(sql, params, (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        });
      } else {
        sqliteDb.run(sql, params, function (err) {
          if (err) reject(err);
          else {
            if (sql.trim().toUpperCase().startsWith('INSERT')) {
              resolve({ insertId: this.lastID, affectedRows: this.changes });
            } else {
              resolve({ affectedRows: this.changes });
            }
          }
        });
      }
    });
  }
}

// Stored Procedure / Complex Transaction call abstraction
async function callProcedure(procedureName, params = []) {
  if (useMysql) {
    // MySQL Stored Procedures
    const placeholders = params.map(() => '?').join(',');
    const sql = `CALL ${procedureName}(${placeholders})`;
    const [result] = await mysqlPool.query(sql, params);
    return result;
  } else {
    // SQLite: Stored Procedures are not natively supported, so we mock them in JavaScript in server.js
    throw new Error(`Procedure ${procedureName} is only natively supported in MySQL. Fall back to JS implementation.`);
  }
}

// SQLite database creation and seeding logic
function initSQLite() {
  return new Promise((resolve, reject) => {
    const dbDir = path.join(__dirname, 'database');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir);
    }
    const dbPath = path.join(dbDir, 'car_rental.db');
    const isNewDb = !fs.existsSync(dbPath);

    console.log(`[Database] Initializing SQLite database at: ${dbPath}`);
    sqliteDb = new sqlite3.Database(dbPath, async (err) => {
      if (err) {
        console.error("[Database] Error opening SQLite database:", err);
        return reject(err);
      }

      if (isNewDb) {
        console.log("[Database] New SQLite database detected. Setting up schemas and seeding data...");
        try {
          // Create Tables in SQLite
          await runSQLiteScript(`
            CREATE TABLE IF NOT EXISTS Branches (
              branch_id       INTEGER PRIMARY KEY AUTOINCREMENT,
              branch_name     TEXT NOT NULL,
              location        TEXT NOT NULL,
              contact_number  TEXT NOT NULL,
              created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS Customers (
              customer_id     INTEGER PRIMARY KEY AUTOINCREMENT,
              full_name       TEXT NOT NULL,
              phone_number    TEXT NOT NULL UNIQUE,
              email           TEXT NOT NULL UNIQUE,
              address         TEXT,
              license_number  TEXT NOT NULL UNIQUE,
              wallet_balance  REAL DEFAULT 0.00,
              rating          REAL DEFAULT 5.00
            );

            CREATE TABLE IF NOT EXISTS Drivers (
              driver_id           INTEGER PRIMARY KEY AUTOINCREMENT,
              full_name           TEXT NOT NULL,
              email               TEXT UNIQUE,
              license_number      TEXT NOT NULL UNIQUE,
              experience_years    INTEGER NOT NULL,
              phone_number        TEXT NOT NULL UNIQUE,
              availability_status TEXT DEFAULT 'Available',
              rating              REAL DEFAULT 5.00,
              branch_id           INTEGER,
              FOREIGN KEY (branch_id) REFERENCES Branches(branch_id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS Vehicles (
              vehicle_id      INTEGER PRIMARY KEY AUTOINCREMENT,
              vehicle_number  TEXT NOT NULL UNIQUE,
              model           TEXT NOT NULL,
              brand           TEXT NOT NULL,
              vehicle_type    TEXT NOT NULL,
              fuel_type       TEXT NOT NULL,
              seating_capacity INTEGER NOT NULL,
              status          TEXT DEFAULT 'Available',
              branch_id       INTEGER,
              FOREIGN KEY (branch_id) REFERENCES Branches(branch_id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS Pricing (
              pricing_id      INTEGER PRIMARY KEY AUTOINCREMENT,
              vehicle_type    TEXT NOT NULL UNIQUE,
              base_fare       REAL NOT NULL,
              rate_per_km     REAL NOT NULL,
              peak_charge     REAL DEFAULT 0.00,
              demand_level    TEXT DEFAULT 'Medium'
            );

            CREATE TABLE IF NOT EXISTS Bookings (
              booking_id      INTEGER PRIMARY KEY AUTOINCREMENT,
              customer_id     INTEGER NOT NULL,
              driver_id       INTEGER,
              vehicle_id      INTEGER NOT NULL,
              pickup_location TEXT NOT NULL,
              drop_location   TEXT NOT NULL,
              distance_km     REAL NOT NULL,
              booking_date    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              ride_status     TEXT DEFAULT 'Pending',
              fare_amount     REAL,
              FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE RESTRICT,
              FOREIGN KEY (driver_id) REFERENCES Drivers(driver_id) ON DELETE SET NULL,
              FOREIGN KEY (vehicle_id) REFERENCES Vehicles(vehicle_id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS Payments (
              payment_id      INTEGER PRIMARY KEY AUTOINCREMENT,
              booking_id      INTEGER NOT NULL UNIQUE,
              payment_method  TEXT NOT NULL,
              amount          REAL NOT NULL,
              payment_status  TEXT DEFAULT 'Pending',
              transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS Reviews (
              review_id       INTEGER PRIMARY KEY AUTOINCREMENT,
              booking_id      INTEGER NOT NULL UNIQUE,
              customer_id     INTEGER NOT NULL,
              driver_rating   REAL,
              vehicle_rating  REAL,
              comments        TEXT,
              review_date     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE,
              FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE CASCADE
            );
          `);

          // Seed default data
          await runSQLiteScript(`
            -- Seed Branches
            INSERT INTO Branches (branch_id, branch_name, location, contact_number) VALUES
            (1, 'Downtown Hub',       '12 MG Road, Bengaluru',       '080-11112222'),
            (2, 'Airport Branch',     'Kempegowda International Airport, BLR', '080-33334444'),
            (3, 'North City Center',  '45 Hebbal Flyover, Bengaluru',  '080-55556666'),
            (4, 'Whitefield Express', 'Whitefield Main Rd, Bengaluru', '080-77778888');

            -- Seed Customers
            INSERT INTO Customers (customer_id, full_name, phone_number, email, address, license_number, wallet_balance, rating) VALUES
            (1, 'Aarav Sharma',   '9876543210', 'aarav@example.com',   'BTM Layout, Bengaluru',     'KA01-2020-001234', 500.00,  4.80),
            (2, 'Priya Nair',     '9812345678', 'priya@example.com',   'Koramangala, Bengaluru',    'KA02-2019-005678', 1200.00, 4.95),
            (3, 'Rahul Mehta',    '9823456789', 'rahul@example.com',   'Indiranagar, Bengaluru',    'MH01-2021-009012', 300.00,  4.60),
            (4, 'Sneha Pillai',   '9834567890', 'sneha@example.com',   'Jayanagar, Bengaluru',      'KA03-2022-003456', 750.00,  4.75),
            (5, 'Vikram Reddy',   '9845678901', 'vikram@example.com',  'Electronic City, Bengaluru','AP01-2018-007890', 150.00,  4.50),
            (6, 'Deepa Krishnan', '9856789012', 'deepa@example.com',   'HSR Layout, Bengaluru',     'KA04-2020-001122', 2000.00, 4.90),
            (7, 'Arjun Singh',    '9867890123', 'arjun@example.com',   'Marathahalli, Bengaluru',   'DL01-2021-003344', 80.00,   4.30),
            (8, 'Kavya Rao',      '9878901234', 'kavya@example.com',   'Yelahanka, Bengaluru',      'KA05-2023-005566', 950.00,  4.85);

            -- Seed Drivers
            INSERT INTO Drivers (driver_id, full_name, email, license_number, experience_years, phone_number, availability_status, rating, branch_id) VALUES
            (1, 'Ravi Kumar',    'ravi@example.com',    'KA-DL-001', 8, '9900112233', 'Available',  4.90, 1),
            (2, 'Suresh Babu',   'suresh@example.com',   'KA-DL-002', 5, '9900223344', 'Available',  4.75, 1),
            (3, 'Mohan Das',     'mohan@example.com',     'KA-DL-003', 3, '9900334455', 'On Ride',    4.60, 2),
            (4, 'Anil Verma',    'anil@example.com',    'KA-DL-004', 7, '9900445566', 'Available',  4.85, 2),
            (5, 'Prakash Gowda', 'prakash@example.com', 'KA-DL-005', 10,'9900556677', 'Off Duty',   4.95, 3),
            (6, 'Kiran Naik',    'kiran@example.com',    'KA-DL-006', 4, '9900667788', 'Available',  4.70, 3),
            (7, 'Mahesh Joshi',  'mahesh@example.com',  'KA-DL-007', 6, '9900778899', 'Available',  4.80, 4),
            (8, 'Ganesh Patil',  'ganesh@example.com',  'KA-DL-008', 2, '9900889900', 'On Ride',    4.55, 4);

            -- Seed Vehicles
            INSERT INTO Vehicles (vehicle_id, vehicle_number, model, brand, vehicle_type, fuel_type, seating_capacity, status, branch_id) VALUES
            (1, 'KA01AB1234', 'Swift',       'Maruti Suzuki', 'Hatchback', 'Petrol',   5, 'Available',  1),
            (2, 'KA01AB5678', 'i20',         'Hyundai',       'Hatchback', 'Petrol',   5, 'Booked',     1),
            (3, 'KA02CD1111', 'City',        'Honda',         'Sedan',     'Petrol',   5, 'Available',  1),
            (4, 'KA02CD2222', 'Verna',       'Hyundai',       'Sedan',     'Diesel',   5, 'Available',  2),
            (5, 'KA03EF3333', 'Creta',       'Hyundai',       'SUV',       'Diesel',   5, 'Available',  2),
            (6, 'KA03EF4444', 'Scorpio N',   'Mahindra',      'SUV',       'Diesel',   7, 'Booked',     3),
            (7, 'KA04GH5555', 'XUV700',      'Mahindra',      'SUV',       'Petrol',   7, 'Available',  3),
            (8, 'KA04GH6666', 'Mercedes E-Class', 'Mercedes', 'Luxury',   'Petrol',   5, 'Available',  4),
            (9, 'KA05IJ7777', 'BMW 5 Series','BMW',           'Luxury',    'Petrol',   5, 'Available',  4),
            (10, 'KA05IJ8888', 'Nexon EV',    'Tata',          'SUV',       'Electric', 5, 'Under Maintenance', 1);

            -- Seed Pricing
            INSERT INTO Pricing (pricing_id, vehicle_type, base_fare, rate_per_km, peak_charge, demand_level) VALUES
            (1, 'Hatchback', 50.00,  8.00,  20.00, 'Medium'),
            (2, 'Sedan',     80.00,  12.00, 30.00, 'Medium'),
            (3, 'SUV',       120.00, 16.00, 50.00, 'High'),
            (4, 'Luxury',    250.00, 30.00, 100.00,'High');

            -- Seed Bookings
            INSERT INTO Bookings (booking_id, customer_id, driver_id, vehicle_id, pickup_location, drop_location, distance_km, booking_date, ride_status, fare_amount) VALUES
            (1, 1, 1, 1,  'BTM Layout',       'Koramangala',        5.2,  '2025-05-01 09:00:00', 'Completed', 131.60),
            (2, 2, 2, 3,  'Koramangala',      'MG Road',            3.8,  '2025-05-02 14:30:00', 'Completed', 125.60),
            (3, 3, 3, 6,  'Indiranagar',      'Airport',            25.0, '2025-05-03 06:00:00', 'Completed', 570.00),
            (4, 4, 4, 5,  'Jayanagar',        'Electronic City',    18.5, '2025-05-04 11:00:00', 'Completed', 476.00),
            (5, 5, 5, 8,  'Electronic City',  'UB City',            22.0, '2025-05-05 18:00:00', 'Completed', 1010.00),
            (6, 6, 1, 2,  'HSR Layout',       'Whitefield',         20.0, '2025-05-06 08:00:00', 'Completed', 230.00),
            (7, 7, 6, 7,  'Marathahalli',     'Hebbal',             15.0, '2025-05-07 17:00:00', 'Cancelled', 0.00),
            (8, 8, 7, 9,  'Yelahanka',        'Lavelle Road',       18.0, '2025-05-08 19:30:00', 'Completed', 940.00),
            (9, 1, 2, 4,  'BTM Layout',       'MG Road',            8.0,  '2025-05-09 10:00:00', 'Completed', 206.00),
            (10, 2, 8, 6,  'Koramangala',      'Airport',            30.0, '2025-05-10 04:00:00', 'Ongoing',   620.00),
            (11, 3, 1, 3,  'Indiranagar',      'Brigade Road',       4.5,  '2025-05-11 16:00:00', 'Confirmed', 134.00),
            (12, 4, 4, 5,  'Jayanagar',        'Bannerghatta',       12.0, '2025-05-12 09:00:00', 'Pending',   312.00);

            -- Seed Payments
            INSERT INTO Payments (payment_id, booking_id, payment_method, amount, payment_status, transaction_date) VALUES
            (1, 1,  'Online', 131.60, 'Completed', '2025-05-01 10:15:00'),
            (2, 2,  'Wallet', 125.60, 'Completed', '2025-05-02 15:45:00'),
            (3, 3,  'Cash',   570.00, 'Completed', '2025-05-03 08:30:00'),
            (4, 4,  'Online', 476.00, 'Completed', '2025-05-04 13:00:00'),
            (5, 5,  'Online', 1010.00, 'Completed', '2025-05-05 20:30:00'),
            (6, 6,  'Wallet', 230.00, 'Completed', '2025-05-06 09:00:00'),
            (7, 7,  'Online',   0.00, 'Refunded',  '2025-05-07 18:00:00'),
            (8, 8,  'Online', 940.00, 'Completed', '2025-05-08 22:00:00'),
            (9, 9,  'Cash',   206.00, 'Completed', '2025-05-09 11:30:00'),
            (10, 10, 'Online', 620.00, 'Pending',   '2025-05-10 05:00:00');

            -- Seed Reviews
            INSERT INTO Reviews (review_id, booking_id, customer_id, driver_rating, vehicle_rating, comments) VALUES
            (1, 1, 1, 4.8, 4.5, 'Great ride, driver was punctual!'),
            (2, 2, 2, 4.9, 4.7, 'Excellent service. Very smooth drive.'),
            (3, 3, 3, 4.6, 4.0, 'Good driver but vehicle could be cleaner.'),
            (4, 4, 4, 4.7, 4.8, 'Wonderful experience. Will book again!'),
            (5, 5, 5, 5.0, 5.0, 'Luxury at its best. Loved the Mercedes!'),
            (6, 8, 8, 4.8, 4.9, 'BMW ride was spectacular!');
          `);
          console.log("[Database] SQLite database seeded successfully!");
        } catch (setupErr) {
          console.error("[Database] Error setting up SQLite schemas or seed data:", setupErr);
          return reject(setupErr);
        }
      }

      // Dynamic schema migrations/verifications for driver trip execution
      try {
        await new Promise((resMig, rejMig) => {
          sqliteDb.all("PRAGMA table_info(Bookings)", (infoErr, columns) => {
            if (infoErr) return rejMig(infoErr);
            const colNames = columns.map(c => c.name);
            
            sqliteDb.serialize(() => {
              if (!colNames.includes('mileage_start')) {
                console.log("[Database] Migration: Adding mileage_start to Bookings table...");
                sqliteDb.run("ALTER TABLE Bookings ADD COLUMN mileage_start INTEGER");
              }
              if (!colNames.includes('mileage_end')) {
                console.log("[Database] Migration: Adding mileage_end to Bookings table...");
                sqliteDb.run("ALTER TABLE Bookings ADD COLUMN mileage_end INTEGER");
              }
              if (!colNames.includes('signature')) {
                console.log("[Database] Migration: Adding signature to Bookings table...");
                sqliteDb.run("ALTER TABLE Bookings ADD COLUMN signature TEXT");
              }
              if (!colNames.includes('notes')) {
                console.log("[Database] Migration: Adding notes to Bookings table...");
                sqliteDb.run("ALTER TABLE Bookings ADD COLUMN notes TEXT");
              }
              
              sqliteDb.run(`
                CREATE TABLE IF NOT EXISTS Inspections (
                  inspection_id   INTEGER PRIMARY KEY AUTOINCREMENT,
                  booking_id      INTEGER NOT NULL,
                  driver_id       INTEGER NOT NULL,
                  type            TEXT NOT NULL,
                  tires           TEXT,
                  lights          TEXT,
                  body            TEXT,
                  brakes          TEXT,
                  fuel_level      INTEGER,
                  mileage         INTEGER,
                  notes           TEXT,
                  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE,
                  FOREIGN KEY (driver_id) REFERENCES Drivers(driver_id) ON DELETE CASCADE
                )
              `, (tblErr) => {
                if (tblErr) rejMig(tblErr);
                else {
                  // Migration check to add email to Drivers table
                  sqliteDb.all("PRAGMA table_info(Drivers)", (drvErr, drvCols) => {
                    if (drvErr) return rejMig(drvErr);
                    const drvColNames = drvCols.map(c => c.name);
                    if (!drvColNames.includes('email')) {
                      console.log("[Database] Migration: Adding email to Drivers table...");
                      sqliteDb.serialize(() => {
                        sqliteDb.run("ALTER TABLE Drivers ADD COLUMN email TEXT", (alterErr) => {
                          if (alterErr) return rejMig(alterErr);
                          sqliteDb.run("UPDATE Drivers SET email = 'ravi@example.com' WHERE driver_id = 1");
                          sqliteDb.run("UPDATE Drivers SET email = 'suresh@example.com' WHERE driver_id = 2");
                          sqliteDb.run("UPDATE Drivers SET email = 'mohan@example.com' WHERE driver_id = 3");
                          sqliteDb.run("UPDATE Drivers SET email = 'anil@example.com' WHERE driver_id = 4");
                          sqliteDb.run("UPDATE Drivers SET email = 'prakash@example.com' WHERE driver_id = 5");
                          sqliteDb.run("UPDATE Drivers SET email = 'kiran@example.com' WHERE driver_id = 6");
                          sqliteDb.run("UPDATE Drivers SET email = 'mahesh@example.com' WHERE driver_id = 7");
                          sqliteDb.run("UPDATE Drivers SET email = 'ganesh@example.com' WHERE driver_id = 8", (updErr) => {
                            if (updErr) return rejMig(updErr);
                            resMig();
                          });
                        });
                      });
                    } else {
                      resMig();
                    }
                  });
                }
              });
            });
          });
        });
        console.log("[Database] SQLite schema migrations and Inspections verification complete.");
      } catch (migErr) {
        console.error("[Database] Error running SQLite migrations:", migErr);
        return reject(migErr);
      }

      resolve();
    });
  });
}

function runSQLiteScript(script) {
  return new Promise((resolve, reject) => {
    // SQLite can only run one statement at a time in standard .run(), so we execute multiple statements by splitting
    const statements = script
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0);

    sqliteDb.serialize(() => {
      let completed = 0;
      if (statements.length === 0) return resolve();
      statements.forEach((stmt) => {
        sqliteDb.run(stmt, (err) => {
          if (err) {
            console.error(`[Database] Error running statement: "${stmt.substring(0, 50)}..."`, err);
            return reject(err);
          }
          completed++;
          if (completed === statements.length) {
            resolve();
          }
        });
      });
    });
  });
}

// Initialization function
async function init() {
  if (useMysql) {
    console.log("[Database] Connecting to MySQL using environment credentials...");
    try {
      mysqlPool = mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '3306'),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'car_rental_db',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
      // Quick test query
      await mysqlPool.query("SELECT 1");
      console.log("[Database] MySQL Connection successful!");
    } catch (mysqlErr) {
      console.warn("[Database] MySQL connection failed. Falling back to local SQLite...");
      console.warn(`Reason: ${mysqlErr.message}`);
      // Toggle backend mode
      process.env.USE_MYSQL = 'false';
      await initSQLite();
    }
  } else {
    await initSQLite();
  }
}

module.exports = {
  init,
  query,
  callProcedure,
  isMysql: () => process.env.USE_MYSQL === 'true'
};
