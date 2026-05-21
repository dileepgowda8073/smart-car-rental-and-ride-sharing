// ============================================================
// Database Bridge — Smart Car Rental System
// Intercepts state changes and syncs with Node/Express API
// ============================================================

const API_BASE = 'http://localhost:5000/api';
let isSyncingFromBackend = false;

// Synchronous fetch helper
function syncRequest(method, urlPath, data = null) {
  try {
    const xhr = new XMLHttpRequest();
    const url = urlPath.startsWith('http') ? urlPath : `${API_BASE}${urlPath}`;
    xhr.open(method, url, false); // SYNCHRONOUS
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(data ? JSON.stringify(data) : null);
    if (xhr.status >= 200 && xhr.status < 300) {
      return JSON.parse(xhr.responseText);
    }
  } catch (e) {
    console.error(`[Bridge] Failed sync request [${method} ${urlPath}]:`, e);
  }
  return null;
}

// Synchronously load the full DB state on script load
let backendState = null;
try {
  backendState = syncRequest('GET', '/state');
  if (backendState) {
    console.log('[Bridge] Successfully loaded state from Express API!');
  }
} catch (e) {
  console.warn('[Bridge] Express API not available. Using browser mock fallback.');
}

// Fallback mock data matching seed_data.sql
const MOCK_FALLBACK = {
  branches: [
    { id:1, name:'Downtown Hub',       location:'12 MG Road, Bengaluru',             contact:'080-11112222' },
    { id:2, name:'Airport Branch',     location:'Kempegowda International Airport',  contact:'080-33334444' },
    { id:3, name:'North City Center',  location:'45 Hebbal Flyover, Bengaluru',       contact:'080-55556666' },
    { id:4, name:'Whitefield Express', location:'Whitefield Main Rd, Bengaluru',      contact:'080-77778888' },
  ],
  customers: [
    { id:1, name:'Aarav Sharma',   phone:'9876543210', email:'aarav@example.com',   address:'BTM Layout, Bengaluru',      license:'KA01-2020-001234', wallet:500,  rating:4.80 },
    { id:2, name:'Priya Nair',     phone:'9812345678', email:'priya@example.com',   address:'Koramangala, Bengaluru',     license:'KA02-2019-005678', wallet:1200, rating:4.95 },
    { id:3, name:'Rahul Mehta',    phone:'9823456789', email:'rahul@example.com',   address:'Indiranagar, Bengaluru',     license:'MH01-2021-009012', wallet:300,  rating:4.60 },
    { id:4, name:'Sneha Pillai',   phone:'9834567890', email:'sneha@example.com',   address:'Jayanagar, Bengaluru',       license:'KA03-2022-003456', wallet:750,  rating:4.75 },
    { id:5, name:'Vikram Reddy',   phone:'9845678901', email:'vikram@example.com',  address:'Electronic City, Bengaluru', license:'AP01-2018-007890', wallet:150,  rating:4.50 },
    { id:6, name:'Deepa Krishnan', phone:'9856789012', email:'deepa@example.com',   address:'HSR Layout, Bengaluru',      license:'KA04-2020-001122', wallet:2000, rating:4.90 },
    { id:7, name:'Arjun Singh',    phone:'9867890123', email:'arjun@example.com',   address:'Marathahalli, Bengaluru',    license:'DL01-2021-003344', wallet:80,   rating:4.30 },
    { id:8, name:'Kavya Rao',      phone:'9878901234', email:'kavya@example.com',   address:'Yelahanka, Bengaluru',       license:'KA05-2023-005566', wallet:950,  rating:4.85 },
  ],
  drivers: [
    { id:1, name:'Ravi Kumar',    email:'ravi@example.com',    license:'KA-DL-001', exp:8,  phone:'9900112233', status:'Available', rating:4.90, branch_id:1, rides:3 },
    { id:2, name:'Suresh Babu',   email:'suresh@example.com',   license:'KA-DL-002', exp:5,  phone:'9900223344', status:'Available', rating:4.75, branch_id:1, rides:2 },
    { id:3, name:'Mohan Das',     email:'mohan@example.com',     license:'KA-DL-003', exp:3,  phone:'9900334455', status:'On Ride',   rating:4.60, branch_id:2, rides:1 },
    { id:4, name:'Anil Verma',    email:'anil@example.com',    license:'KA-DL-004', exp:7,  phone:'9900445566', status:'Available', rating:4.85, branch_id:2, rides:2 },
    { id:5, name:'Prakash Gowda', email:'prakash@example.com', license:'KA-DL-005', exp:10, phone:'9900556677', status:'Off Duty',  rating:4.95, branch_id:3, rides:1 },
    { id:6, name:'Kiran Naik',    email:'kiran@example.com',    license:'KA-DL-006', exp:4,  phone:'9900667788', status:'Available', rating:4.70, branch_id:3, rides:1 },
    { id:7, name:'Mahesh Joshi',  email:'mahesh@example.com',  license:'KA-DL-007', exp:6,  phone:'9900778899', status:'Available', rating:4.80, branch_id:4, rides:1 },
    { id:8, name:'Ganesh Patil',  email:'ganesh@example.com',  license:'KA-DL-008', exp:2,  phone:'9900889900', status:'On Ride',   rating:4.55, branch_id:4, rides:1 },
  ],
  vehicles: [
    { id:1,  number:'KA01AB1234', model:'Swift',            brand:'Maruti Suzuki', type:'Hatchback', fuel:'Petrol',   seats:5, status:'Available',         branch_id:1 },
    { id:2,  number:'KA01AB5678', model:'i20',              brand:'Hyundai',       type:'Hatchback', fuel:'Petrol',   seats:5, status:'Booked',             branch_id:1 },
    { id:3,  number:'KA02CD1111', model:'City',             brand:'Honda',         type:'Sedan',     fuel:'Petrol',   seats:5, status:'Available',         branch_id:1 },
    { id:4,  number:'KA02CD2222', model:'Verna',            brand:'Hyundai',       type:'Sedan',     fuel:'Diesel',   seats:5, status:'Available',         branch_id:2 },
    { id:5,  number:'KA03EF3333', model:'Creta',            brand:'Hyundai',       type:'SUV',       fuel:'Diesel',   seats:5, status:'Available',         branch_id:2 },
    { id:6,  number:'KA03EF4444', model:'Scorpio N',        brand:'Mahindra',      type:'SUV',       fuel:'Diesel',   seats:7, status:'Booked',             branch_id:3 },
    { id:7,  number:'KA04GH5555', model:'XUV700',           brand:'Mahindra',      type:'SUV',       fuel:'Petrol',   seats:7, status:'Available',         branch_id:3 },
    { id:8,  number:'KA04GH6666', model:'Mercedes E-Class', brand:'Mercedes',      type:'Luxury',    fuel:'Petrol',   seats:5, status:'Available',         branch_id:4 },
    { id:9,  number:'KA05IJ7777', model:'BMW 5 Series',     brand:'BMW',           type:'Luxury',    fuel:'Petrol',   seats:5, status:'Available',         branch_id:4 },
    { id:10, number:'KA05IJ8888', model:'Nexon EV',         brand:'Tata',          type:'SUV',       fuel:'Electric', seats:5, status:'Under Maintenance',  branch_id:1 },
  ],
  pricing: [
    { id:1, type:'Hatchback', base:50,  rate:8,  peak:20,  demand:'Medium' },
    { id:2, type:'Sedan',     base:80,  rate:12, peak:30,  demand:'Medium' },
    { id:3, type:'SUV',       base:120, rate:16, peak:50,  demand:'High'   },
    { id:4, type:'Luxury',    base:250, rate:30, peak:100, demand:'High'   },
  ],
  bookings: [
    { id:1,  cid:1, did:1, vid:1, pickup:'BTM Layout',      drop:'Koramangala',    dist:5.2,  date:'2025-05-01', status:'Completed', fare:131.60  },
    { id:2,  cid:2, did:2, vid:3, pickup:'Koramangala',     drop:'MG Road',        dist:3.8,  date:'2025-05-02', status:'Completed', fare:125.60  },
    { id:3,  cid:3, did:3, vid:6, pickup:'Indiranagar',     drop:'Airport',        dist:25.0, date:'2025-05-03', status:'Completed', fare:570.00  },
    { id:4,  cid:4, did:4, vid:5, pickup:'Jayanagar',       drop:'Electronic City',dist:18.5, date:'2025-05-04', status:'Completed', fare:476.00  },
    { id:5,  cid:5, did:5, vid:8, pickup:'Electronic City', drop:'UB City',        dist:22.0, date:'2025-05-05', status:'Completed', fare:1010.00 },
    { id:6,  cid:6, did:1, vid:2, pickup:'HSR Layout',      drop:'Whitefield',     dist:20.0, date:'2025-05-06', status:'Completed', fare:230.00  },
    { id:7,  cid:7, did:6, vid:7, pickup:'Marathahalli',    drop:'Hebbal',         dist:15.0, date:'2025-05-07', status:'Cancelled', fare:0       },
    { id:8,  cid:8, did:7, vid:9, pickup:'Yelahanka',       drop:'Lavelle Road',   dist:18.0, date:'2025-05-08', status:'Completed', fare:940.00  },
    { id:9,  cid:1, did:2, vid:4, pickup:'BTM Layout',      drop:'MG Road',        dist:8.0,  date:'2025-05-09', status:'Completed', fare:206.00  },
    { id:10, cid:2, did:8, vid:6, pickup:'Koramangala',     drop:'Airport',        dist:30.0, date:'2025-05-10', status:'Ongoing',   fare:620.00  },
    { id:11, cid:3, did:1, vid:3, pickup:'Indiranagar',     drop:'Brigade Road',   dist:4.5,  date:'2025-05-11', status:'Confirmed', fare:134.00  },
    { id:12, cid:4, did:4, vid:5, pickup:'Jayanagar',       drop:'Bannerghatta',   dist:12.0, date:'2025-05-12', status:'Pending',   fare:312.00  },
  ],
  payments: [
    { id:1,  bid:1,  method:'Online', amount:131.60,  status:'Completed', date:'2025-05-01' },
    { id:2,  bid:2,  method:'Wallet', amount:125.60,  status:'Completed', date:'2025-05-02' },
    { id:3,  bid:3,  method:'Cash',   amount:570.00,  status:'Completed', date:'2025-05-03' },
    { id:4,  bid:4,  method:'Online', amount:476.00,  status:'Completed', date:'2025-05-04' },
    { id:5,  bid:5,  method:'Online', amount:1010.00, status:'Completed', date:'2025-05-05' },
    { id:6,  bid:6,  method:'Wallet', amount:230.00,  status:'Completed', date:'2025-05-06' },
    { id:7,  bid:7,  method:'Online', amount:0,       status:'Refunded',  date:'2025-05-07' },
    { id:8,  bid:8,  method:'Online', amount:940.00,  status:'Completed', date:'2025-05-08' },
    { id:9,  bid:9,  method:'Cash',   amount:206.00,  status:'Completed', date:'2025-05-09' },
    { id:10, bid:10, method:'Online', amount:620.00,  status:'Pending',   date:'2025-05-10' },
    { id:11, bid:11, method:'Online', amount:134.00,  status:'Pending',   date:'2025-05-11' },
    { id:12, bid:12, method:'Cash',   amount:312.00,  status:'Pending',   date:'2025-05-12' },
  ],
  reviews: [
    { id:1, bid:1, cid:1, did:1, vid:1, driverRating:4.8, vehicleRating:4.5, comment:'Great ride, driver was punctual!',        date:'2025-05-01' },
    { id:2, bid:2, cid:2, did:2, vid:3, driverRating:4.9, vehicleRating:4.7, comment:'Excellent service. Very smooth drive.',    date:'2025-05-02' },
    { id:3, bid:3, cid:3, did:3, vid:6, driverRating:4.6, vehicleRating:4.0, comment:'Good driver but vehicle could be cleaner.',date:'2025-05-03' },
    { id:4, bid:4, cid:4, did:4, vid:5, driverRating:4.7, vehicleRating:4.8, comment:'Wonderful experience. Will book again!',  date:'2025-05-04' },
    { id:5, bid:5, cid:5, did:5, vid:8, driverRating:5.0, vehicleRating:5.0, comment:'Luxury at its best. Loved the Mercedes!', date:'2025-05-05' },
    { id:6, bid:8, cid:8, did:7, vid:9, driverRating:4.8, vehicleRating:4.9, comment:'BMW ride was spectacular!',               date:'2025-05-08' },
  ]
};

// API Sync Dispatchers
function handleArrayPush(arrayName, item) {
  if (isSyncingFromBackend) return;
  if (!backendState) return; // API offline
  
  let res = null;
  if (arrayName === 'bookings') {
    res = syncRequest('POST', '/bookings', item);
  } else if (arrayName === 'customers') {
    res = syncRequest('POST', '/customers', item);
  } else if (arrayName === 'drivers') {
    res = syncRequest('POST', '/drivers', item);
  } else if (arrayName === 'vehicles') {
    res = syncRequest('POST', '/vehicles', item);
  } else if (arrayName === 'branches') {
    res = syncRequest('POST', '/branches', item);
  }

  if (res && res.id) {
    item.id = res.id;
  }
}

function handlePropertySet(arrayName, target, prop, value, oldValue) {
  if (isSyncingFromBackend) return;
  if (!backendState) return; // API offline
  const id = target.id;
  if (!id) return;

  if (arrayName === 'bookings') {
    if (prop === 'status') {
      syncRequest('PUT', `/bookings/${id}/status`, { status: value });
    } else if (['mileage_start', 'mileage_end', 'signature', 'notes'].includes(prop)) {
      const payload = {};
      payload[prop] = value;
      syncRequest('PUT', `/bookings/${id}/execution`, payload);
    }
  } else if (arrayName === 'customers' && prop === 'wallet') {
    const delta = value - oldValue;
    syncRequest('PUT', `/customers/${id}/wallet`, { amount: delta });
  } else if (arrayName === 'drivers' && prop === 'status') {
    syncRequest('PUT', `/drivers/${id}/status`, { status: value });
  } else if (arrayName === 'vehicles' && prop === 'status') {
    syncRequest('PUT', `/vehicles/${id}/status`, { status: value });
  } else if (arrayName === 'payments' && prop === 'status') {
    syncRequest('PUT', `/payments/${id}/status`, { status: value });
  } else if (arrayName === 'pricing') {
    const payload = {};
    payload[prop] = value;
    syncRequest('PUT', `/pricing/${id}`, payload);
  }
}

// Proxy constructor for array items (objects)
function makeProxiedItem(arrayName, item) {
  if (item === null || typeof item !== 'object') return item;
  if (item.__isProxy) return item;

  const handler = {
    get(target, prop, receiver) {
      if (prop === '__isProxy') return true;
      return Reflect.get(target, prop, receiver);
    },
    set(target, prop, value, receiver) {
      const oldValue = target[prop];
      if (oldValue === value) return true;

      const success = Reflect.set(target, prop, value, receiver);
      if (success) {
        handlePropertySet(arrayName, target, prop, value, oldValue);
      }
      return success;
    }
  };
  return new Proxy(item, handler);
}

// Proxy constructor for arrays
function makeProxiedArray(arrayName, items) {
  const handler = {
    get(target, prop, receiver) {
      if (prop === 'push') {
        return function(...args) {
          const proxiedArgs = args.map(item => {
            if (!item.id) {
              item.id = Math.max(...target.map(x => x.id), 0) + 1;
            }
            return makeProxiedItem(arrayName, item);
          });
          const result = Array.prototype.push.apply(target, proxiedArgs);
          proxiedArgs.forEach(item => {
            handleArrayPush(arrayName, item);
          });
          return result;
        };
      }
      return Reflect.get(target, prop, receiver);
    }
  };

  const proxiedItems = items.map(item => makeProxiedItem(arrayName, item));
  return new Proxy(proxiedItems, handler);
}

// Build the global DB proxy state
const stateSource = backendState || MOCK_FALLBACK;

const DB = {
  branches:  makeProxiedArray('branches',  stateSource.branches),
  customers: makeProxiedArray('customers', stateSource.customers),
  drivers:   makeProxiedArray('drivers',   stateSource.drivers),
  vehicles:  makeProxiedArray('vehicles',  stateSource.vehicles),
  pricing:   makeProxiedArray('pricing',   stateSource.pricing),
  bookings:  makeProxiedArray('bookings',  stateSource.bookings),
  payments:  makeProxiedArray('payments',  stateSource.payments),
  reviews:   makeProxiedArray('reviews',   stateSource.reviews),

  // ---- Helper Methods ----
  getCustomerName(id)  { return this.customers.find(c => c.id === id)?.name  || '—'; },
  getDriverName(id)    { return this.drivers.find(d  => d.id === id)?.name   || '—'; },
  getVehicleLabel(id)  {
    const v = this.vehicles.find(v => v.id === id);
    return v ? `${v.brand} ${v.model}` : '—';
  },
  getVehicleType(id)   { return this.vehicles.find(v => v.id === id)?.type   || '—'; },
  getVehicleNumber(id) { return this.vehicles.find(v => v.id === id)?.number || '—'; },
  getBranchName(id)    { return this.branches.find(b => b.id === id)?.name   || '—'; },
  getPricing(type)     { return this.pricing.find(p  => p.type === type); },

  calculateFare(vehicleType, distKm, isPeak = false) {
    const p = this.getPricing(vehicleType);
    if (!p) return 0;
    return +(p.base + distKm * p.rate + (isPeak ? p.peak : 0)).toFixed(2);
  },

  totalRevenue() {
    return this.payments
      .filter(p => p.status === 'Completed')
      .reduce((s, p) => s + p.amount, 0);
  },

  getCustomerBookings(cid) {
    return this.bookings.filter(b => b.cid === cid);
  },

  getDriverBookings(did) {
    return this.bookings.filter(b => b.did === did && b.status === 'Completed');
  },

  getBranchVehicles(bid) {
    return this.vehicles.filter(v => v.branch_id === bid);
  },
};

// Intercept local reviews array in reviews.html
window.addEventListener('DOMContentLoaded', () => {
  if (typeof reviews !== 'undefined' && DB.reviews) {
    console.log('[Bridge] Intercepted reviews array in reviews.html. Injecting backend state...');
    reviews.length = 0;
    reviews.push(...DB.reviews);

    // Override local array push to sync new reviews to backend
    reviews.push = function(...args) {
      const result = Array.prototype.push.apply(this, args);
      args.forEach(item => {
        syncRequest('POST', '/reviews', item);
      });
      return result;
    };

    // Trigger re-render to draw persisted reviews
    if (typeof buildKpis === 'function') buildKpis();
    if (typeof buildDistribution === 'function') buildDistribution();
    if (typeof buildTopDrivers === 'function') buildTopDrivers();
    if (typeof renderReviews === 'function') renderReviews();
  }
});

// Helper to sync arrays without losing reference
function syncArray(local, remote) {
  if (!local || !remote) return;
  local.length = 0;
  local.push(...remote);
}

// Function to update admin pending bookings badges
function updateAdminBadges() {
  if (typeof DB !== 'undefined') {
    const pending = DB.bookings.filter(b => b.status === 'Pending').length;
    
    // Sidebar badge
    const pendingBadge = document.getElementById('nbBookings');
    if (pendingBadge) pendingBadge.textContent = pending;
    
    // Topbar bell
    const bellEl = document.getElementById('topbarBell');
    if (bellEl) {
      const badge = document.getElementById('topbarBellBadge');
      if (badge) badge.remove();
      
      if (pending > 0) {
        bellEl.classList.add('pulse');
        bellEl.insertAdjacentHTML('beforeend', `<span class="bell-badge" id="topbarBellBadge">${pending}</span>`);
      } else {
        bellEl.classList.remove('pulse');
      }
      bellEl.title = `${pending} Pending Bookings`;
    }
  }
}

// Main state sync and notification dispatcher
function syncAndNotify(newState) {
  if (!newState) return;
  
  const isDriver = sessionStorage.getItem('portal_did') !== null;
  const isCustomer = sessionStorage.getItem('portal_cid') !== null;
  const isAdmin = typeof showToast === 'function';
  
  let currentKey = 'smartride_bookings_state_admin';
  let myDid = null;
  let myCid = null;
  
  if (isDriver) {
    myDid = Number(sessionStorage.getItem('portal_did'));
    currentKey = 'smartride_bookings_state_driver_' + myDid;
  } else if (isCustomer) {
    myCid = Number(sessionStorage.getItem('portal_cid'));
    currentKey = 'smartride_bookings_state_customer_' + myCid;
  }
  
  let cachedState = {};
  try {
    const saved = localStorage.getItem(currentKey);
    if (saved) cachedState = JSON.parse(saved);
  } catch (e) {
    console.warn('[Bridge] Failed to parse cached bookings state:', e);
  }
  
  const nextCacheState = {};
  let anyChange = false;
  
  newState.bookings.forEach(b => {
    nextCacheState[b.id] = b.status;
    const oldStatus = cachedState[b.id];
    
    if (oldStatus === undefined) {
      anyChange = true;
      if (isAdmin) {
        const custName = newState.customers.find(c => c.id === b.cid)?.name || 'Guest';
        showToast(`New Booking Alert: Booking #${b.id} created by ${custName}!`, 'warning');
      } else if (isDriver && b.did === myDid && b.status === 'Pending') {
        if (typeof toast === 'function') {
          toast(`🔔 New Ride Request Assigned! Booking #${b.id}`, 'warning');
        }
      }
    } else if (oldStatus !== b.status) {
      anyChange = true;
      if (isAdmin) {
        const custName = newState.customers.find(c => c.id === b.cid)?.name || 'Guest';
        if (b.status === 'Completed') {
          showToast(`Ride Completed: Booking #${b.id} for ${custName} is Completed!`, 'success');
        } else if (b.status === 'Cancelled') {
          showToast(`Ride Cancelled: Booking #${b.id} was Cancelled.`, 'error');
        } else if (b.status === 'Confirmed') {
          showToast(`Ride Confirmed: Booking #${b.id} accepted by driver.`, 'success');
        } else if (b.status === 'Ongoing') {
          showToast(`Ride Started: Booking #${b.id} is now Ongoing.`, 'success');
        }
      } else if (isCustomer && b.cid === myCid) {
        if (typeof toast === 'function') {
          const drvName = newState.drivers.find(d => d.id === b.did)?.name || 'Driver';
          if (b.status === 'Confirmed') {
            toast(`🚕 Your ride #${b.id} has been accepted by driver ${drvName}!`, 'success');
          } else if (b.status === 'Cancelled') {
            toast(`❌ Your ride #${b.id} has been cancelled.`, 'error');
          } else if (b.status === 'Ongoing') {
            toast(`🏁 Your ride #${b.id} has started. Drive safe!`, 'success');
          } else if (b.status === 'Completed') {
            toast(`🎉 Your ride #${b.id} has been completed! Invoice generated.`, 'success');
          }
        }
      } else if (isDriver && b.did === myDid) {
        if (typeof toast === 'function') {
          if (b.status === 'Cancelled') {
            toast(`❌ Booking #${b.id} has been cancelled.`, 'error');
          } else if (b.status === 'Ongoing' && oldStatus !== 'Ongoing') {
            toast(`🏁 Ride #${b.id} started.`, 'success');
          } else if (b.status === 'Completed' && oldStatus !== 'Completed') {
            toast(`🎉 Ride #${b.id} completed.`, 'success');
          }
        }
      }
    }
  });

  localStorage.setItem(currentKey, JSON.stringify(nextCacheState));
  
  isSyncingFromBackend = true;
  syncArray(DB.branches, newState.branches);
  syncArray(DB.customers, newState.customers);
  syncArray(DB.drivers, newState.drivers);
  syncArray(DB.vehicles, newState.vehicles);
  syncArray(DB.pricing, newState.pricing);
  syncArray(DB.bookings, newState.bookings);
  syncArray(DB.payments, newState.payments);
  syncArray(DB.reviews, newState.reviews);
  isSyncingFromBackend = false;
  
  if (anyChange) {
    if (isAdmin && window.location.pathname.includes('dashboard.html')) {
      window.location.reload();
      return;
    }
    
    for (let key in window) {
      if (key.startsWith('render') || key.startsWith('build')) {
        if (typeof window[key] === 'function') {
          try {
            window[key]();
          } catch (e) {
            console.warn(`[Bridge] Failed to auto-call ${key}:`, e);
          }
        }
      }
    }
    
    if (isAdmin) {
      updateAdminBadges();
    }
  } else {
    if (isAdmin) {
      updateAdminBadges();
    }
  }
}

// Background poller
function pollBackendState() {
  if (!backendState) return;
  const xhr = new XMLHttpRequest();
  xhr.open('GET', `${API_BASE}/state`, true);
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.onreadystatechange = function() {
    if (xhr.readyState === 4 && xhr.status === 200) {
      try {
        const newState = JSON.parse(xhr.responseText);
        syncAndNotify(newState);
      } catch (e) {
        console.error('[Bridge] Failed to parse backend state during poll:', e);
      }
    }
  };
  xhr.send();
}

window.addEventListener('DOMContentLoaded', () => {
  // If backend was active, perform initial check-in and start interval polling
  if (backendState) {
    syncAndNotify(backendState);
    setInterval(pollBackendState, 3000);
  }
});
