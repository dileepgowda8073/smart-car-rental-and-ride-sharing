// ============================================================
// Shared helpers — SmartRide Car Rental System
// ============================================================

const SIDEBAR_HTML = `
<aside class="sidebar" id="sidebar">
  <div class="sidebar-logo">
    <div class="logo-icon">🚗</div>
    <h2>SmartRide</h2>
    <p>Car Rental System</p>
  </div>
  <nav class="sidebar-nav">
    <div class="nav-section-label">Main</div>
    <a href="dashboard.html"  class="nav-item" data-page="dashboard">
      <span class="nav-icon">📊</span> Dashboard
    </a>
    <a href="bookings.html"   class="nav-item" data-page="bookings">
      <span class="nav-icon">📋</span> Bookings
      <span class="nav-badge" id="nbBookings">3</span>
    </a>
    <a href="vehicles.html"   class="nav-item" data-page="vehicles">
      <span class="nav-icon">🚗</span> Vehicles
    </a>
    <a href="drivers.html"    class="nav-item" data-page="drivers">
      <span class="nav-icon">👨‍✈️</span> Drivers
    </a>
    <div class="nav-section-label">Management</div>
    <a href="customers.html"  class="nav-item" data-page="customers">
      <span class="nav-icon">👥</span> Customers
    </a>
    <a href="payments.html"   class="nav-item" data-page="payments">
      <span class="nav-icon">💳</span> Payments
    </a>
    <a href="branches.html"   class="nav-item" data-page="branches">
      <span class="nav-icon">🏢</span> Branches
    </a>
    <a href="reviews.html"    class="nav-item" data-page="reviews">
      <span class="nav-icon">⭐</span> Reviews
      <span class="nav-badge" id="nbReviews" style="background:var(--gold);color:#000">6</span>
    </a>
    <div class="nav-section-label">Reports</div>
    <a href="reports.html"    class="nav-item" data-page="reports">
      <span class="nav-icon">📈</span> Analytics
    </a>
    <a href="pricing.html"    class="nav-item" data-page="pricing">
      <span class="nav-icon">💰</span> Pricing
    </a>
  </nav>
  <div class="sidebar-footer">
    <div class="sidebar-user">
      <div class="user-avatar">A</div>
      <div>
        <div class="user-name">Admin User</div>
        <div class="user-role">Administrator</div>
      </div>
    </div>
    <a href="index.html"
       style="display:flex;align-items:center;gap:10px;padding:10px 12px;color:var(--text-muted);
              font-size:0.85rem;border-radius:8px;margin-top:4px;transition:all 0.25s;"
       onmouseover="this.style.background='var(--bg-card2)'"
       onmouseout="this.style.background='transparent'">
      <span>🚪</span> Logout
    </a>
  </div>
</aside>`;

// CSS Inject for Notification Bell
const bellStyle = document.createElement('style');
bellStyle.textContent = `
  .topbar-bell-btn {
    position: relative;
    cursor: pointer;
    font-size: 1.2rem;
    padding: 6px 10px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--border);
    transition: all 0.25s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text);
  }
  .topbar-bell-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: var(--primary);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(108, 99, 255, 0.25);
  }
  .topbar-bell-btn .bell-badge {
    position: absolute;
    top: -5px;
    right: -5px;
    background: linear-gradient(135deg, #FF6584, #FF8FA3);
    color: white;
    font-size: 0.7rem;
    font-weight: 700;
    min-width: 16px;
    height: 16px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 3px;
    box-shadow: 0 0 8px rgba(255, 101, 132, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
  @keyframes pulse-bell {
    0% { transform: scale(1); }
    50% { transform: scale(1.1); }
    100% { transform: scale(1); }
  }
  .topbar-bell-btn.pulse {
    animation: pulse-bell 0.8s ease-in-out infinite alternate;
  }
`;
document.head.appendChild(bellStyle);

function injectSidebar(activePage) {
  const layout = document.querySelector('.layout');
  if (!layout) return;
  layout.insertAdjacentHTML('afterbegin', SIDEBAR_HTML);
  document.querySelectorAll('.nav-item').forEach(el => {
    if (el.dataset.page === activePage) el.classList.add('active');
  });
  // Live badge counts
  if (typeof DB !== 'undefined') {
    const pending = DB.bookings.filter(b => b.status === 'Pending').length;
    const pendingBadge = document.getElementById('nbBookings');
    if (pendingBadge) pendingBadge.textContent = pending;

    // Reviews count (total)
    const revBadge = document.getElementById('nbReviews');
    if (revBadge) revBadge.textContent = 6; // static — reviews live in reviews.html

    // Inject notification bell in topbar-actions
    const topbarActions = document.querySelector('.topbar-actions');
    if (topbarActions) {
      const badgeHtml = pending > 0 ? `<span class="bell-badge" id="topbarBellBadge">${pending}</span>` : '';
      const pulseClass = pending > 0 ? ' pulse' : '';
      const bellHtml = `
        <div class="topbar-bell-btn${pulseClass}" id="topbarBell" title="${pending} Pending Bookings" style="margin-right: 8px;">
          🔔${badgeHtml}
        </div>
      `;
      topbarActions.insertAdjacentHTML('afterbegin', bellHtml);
      
      const bellEl = document.getElementById('topbarBell');
      if (bellEl) {
        bellEl.addEventListener('click', () => {
          window.location.href = 'bookings.html';
        });
      }
    }
  }
}

// ---- Toast ----
function showToast(msg, type = 'info') {
  let c = document.getElementById('toastContainer');
  if (!c) {
    c = document.createElement('div');
    c.id = 'toastContainer';
    c.className = 'toast-container';
    document.body.appendChild(c);
  }
  const t    = document.createElement('div');
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

// ---- Modal helpers ----
function openModal(id)  { const el = document.getElementById(id); if (el) el.classList.add('open'); }
function closeModal(id) { const el = document.getElementById(id); if (el) el.classList.remove('open'); }

// Close modal on backdrop click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

// Close modal on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(el => el.classList.remove('open'));
  }
});

// ---- Tab helpers ----
function switchTab(groupId, tabId) {
  document.querySelectorAll(`[data-tabgroup="${groupId}"]`).forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tabId);
  });
  document.querySelectorAll(`[data-tabcontent="${groupId}"]`).forEach(el => {
    el.classList.toggle('active', el.id === tabId);
  });
}

// ---- Star rating renderer ----
function renderStars(rating) {
  const full = Math.floor(rating);
  const half = (rating % 1) >= 0.5;
  let s = '';
  for (let i = 0; i < full; i++) s += '★';
  if (half) s += '☆';
  return `<span class="stars">${s}</span> <small style="color:var(--text-muted)">${rating.toFixed(1)}</small>`;
}

// ---- Status badge ----
function statusBadge(status) {
  const map = {
    'Pending':          'badge-pending',
    'Confirmed':        'badge-confirmed',
    'Ongoing':          'badge-ongoing',
    'Completed':        'badge-completed',
    'Cancelled':        'badge-cancelled',
    'Available':        'badge-available',
    'Booked':           'badge-booked',
    'Under Maintenance':'badge-maintenance',
    'On Ride':          'badge-confirmed',
    'Off Duty':         'badge-cancelled',
  };
  return `<span class="badge ${map[status] || ''}">${status}</span>`;
}

// ---- Format currency (INR) ----
function formatINR(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}
