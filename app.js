/* ==========================================================================
   Veerupakshi Kirana Mart & Book Stall — Application Controller
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'vk_store_state_v1';

  // View metadata for topbar header
  const VIEW_META = {
    dashboard: { title: 'Admin Dashboard', subtitle: 'Store overview, stock alerts and recent transactions' },
    'customer-dashboard': { title: 'Customer Dashboard', subtitle: 'Personal purchase history, invoices and live store stock lookup' },
    pos: { title: 'Billing / POS Counter', subtitle: 'Fast barcode lookup, stock validation, payment & invoice generation' },
    'sales-history': { title: 'Sales & Invoices', subtitle: 'View completed bills, reprint invoices or process authorized returns' },
    products: { title: 'Product Catalogue', subtitle: 'Grocery, Books (ISBN/Author) & Stationery master records' },
    categories: { title: 'Category Management', subtitle: 'Organize store departments and category rules' },
    inventory: { title: 'Inventory & Stock Ledger', subtitle: 'Live stock levels, reorder alerts, expiry tracking & movement ledger' },
    purchases: { title: 'Purchases & Goods Receipt', subtitle: 'Record supplier invoices and replenish stock balances' },
    suppliers: { title: 'Supplier Directory', subtitle: 'Vendor contacts, GSTIN details and purchase history' },
    customers: { title: 'Customer Directory', subtitle: 'Registered shoppers and purchase history' },
    reports: { title: 'Reports & Export', subtitle: 'Sales, purchase, stock, low-stock and expiry analytics' },
    users: { title: 'Users & Access Control', subtitle: 'Staff accounts, role permissions (RBAC) and active status' },
    settings: { title: 'Store Settings & Audit Log', subtitle: 'Store profile, GST/invoice rules and administrative audit trail' }
  };

  // Application State
  let state = loadState();
  let currentUser = null;
  let activeView = 'dashboard';
  let viewHistory = [];
  let posState = {
    category: 'all',
    search: '',
    cart: [],
    discount: 0,
    customerId: '',
    payMethod: 'Cash'
  };

  // ========================================================================
  // State Persistence & Helpers
  // ========================================================================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Ensure seed Customer demo accounts exist even with older cached localStorage
        if (parsed && Array.isArray(parsed.users) && window.VK_SEED_DATA) {
          window.VK_SEED_DATA.users.forEach(seedUser => {
            if (!parsed.users.some(u => u.username.toLowerCase() === seedUser.username.toLowerCase())) {
              parsed.users.push(seedUser);
            }
          });
        }
        return parsed;
      }
    } catch (_) {
      // Fallback to seed data
    }
    return JSON.parse(JSON.stringify(window.VK_SEED_DATA));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota issues
    }
  }

  function money(val) {
    const n = Number(val || 0);
    return '₹' + n.toFixed(2);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getCategory(catId) {
    return state.categories.find(c => c.category_id === Number(catId)) || { category_name: 'Uncategorized', group: 'Grocery' };
  }

  function getDeptBadgeClass(group) {
    if (group === 'Books') return 'badge-books';
    if (group === 'Stationery') return 'badge-stationery';
    return 'badge-grocery';
  }

  function getExpiryStatus(expiryDate) {
    if (!expiryDate) return null;
    const today = new Date('2026-12-12T00:00:00');
    const exp = new Date(expiryDate + 'T00:00:00');
    const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: 'Expired', cls: 'badge-danger', days: diffDays };
    if (diffDays <= 30) return { label: `Exp in ${diffDays}d`, cls: 'badge-warning', days: diffDays };
    return { label: expiryDate, cls: 'badge-neutral', days: diffDays };
  }

  function getAlertItems() {
    const alerts = [];
    state.products.filter(p => p.status === 'Active').forEach(p => {
      if (p.stock_qty <= p.reorder_level) {
        alerts.push({
          type: 'low_stock',
          severity: p.stock_qty === 0 ? 'critical' : 'warning',
          product: p,
          message: p.stock_qty === 0 ? 'Out of stock' : `Low stock (${p.stock_qty} ≤ reorder ${p.reorder_level})`
        });
      }
      if (p.attributes && p.attributes.expiry_date) {
        const exp = getExpiryStatus(p.attributes.expiry_date);
        if (exp && exp.days <= 30) {
          alerts.push({
            type: 'expiry',
            severity: exp.days < 0 ? 'critical' : 'warning',
            product: p,
            message: exp.days < 0 ? `Expired (${p.attributes.expiry_date})` : `Expiring in ${exp.days} days (${p.attributes.expiry_date})`
          });
        }
      }
    });
    return alerts;
  }

  function addAuditLog(action, details) {
    const nextId = state.audit_logs.reduce((m, a) => Math.max(m, a.audit_id), 0) + 1;
    state.audit_logs.unshift({
      audit_id: nextId,
      user: currentUser ? currentUser.full_name : 'System',
      action,
      details,
      created_at: new Date().toISOString()
    });
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function canEditCatalog() {
    return currentUser && (currentUser.role === 'Administrator' || currentUser.role === 'Owner/Manager');
  }

  function isAdmin() {
    return currentUser && currentUser.role === 'Administrator';
  }

  function isCustomer() {
    return currentUser && currentUser.role === 'Customer';
  }

  // ========================================================================
  // Authentication & Navigation
  // ========================================================================
  function initAuth() {
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');

    document.querySelectorAll('[data-demo-user]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById('login-username').value = btn.dataset.demoUser;
        document.getElementById('login-password').value = btn.dataset.demoPass;
        loginForm.dispatchEvent(new Event('submit'));
      });
    });

    loginForm.addEventListener('submit', e => {
      e.preventDefault();
      const identifier = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      const selectedRole = document.getElementById('login-role-select').value || 'Customer';

      if (!identifier || !password.trim()) {
        loginError.textContent = 'Please enter both Email ID (or Username) and Password.';
        loginError.classList.remove('hidden');
        return;
      }

      const idLower = identifier.toLowerCase();
      const isEmail = identifier.includes('@');
      if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        loginError.textContent = 'Please enter a valid Email ID (e.g. name@example.com).';
        loginError.classList.remove('hidden');
        return;
      }

      let user = state.users.find(u =>
        u.username.toLowerCase() === idLower || (u.email && u.email.toLowerCase() === idLower)
      );

      if (user) {
        if (user.status !== 'Active') {
          loginError.textContent = 'This account has been deactivated.';
          loginError.classList.remove('hidden');
          return;
        }
        // For non-email staff usernames, keep demo password verification; for email logins accept any password
        if (!isEmail && user.password_demo !== password) {
          loginError.textContent = 'Invalid username or password, or account is deactivated.';
          loginError.classList.remove('hidden');
          return;
        }
        if (user.isAutoEmail) {
          user.role = selectedRole;
          user.password_demo = password;
          if (selectedRole === 'Customer' && !user.customer_id) {
            const custMatch = state.customers.find(c => c.email && c.email.toLowerCase() === idLower);
            if (custMatch) {
              user.customer_id = custMatch.customer_id;
            } else {
              const nextCustId = state.customers.reduce((m, c) => Math.max(m, c.customer_id), 0) + 1;
              state.customers.push({ customer_id: nextCustId, customer_name: user.full_name, phone: '—', email: identifier, address: '—' });
              user.customer_id = nextCustId;
            }
          }
          saveState();
        }
      } else if (isEmail) {
        // Any valid email + password signs in & creates a user session automatically
        const rawName = identifier.split('@')[0].replace(/[._-]+/g, ' ').trim();
        let displayName = rawName
          ? rawName.replace(/\b\w/g, ch => ch.toUpperCase())
          : 'Store User';

        let customerId = null;
        if (selectedRole === 'Customer') {
          const existingCust = state.customers.find(c => c.email && c.email.toLowerCase() === idLower);
          if (existingCust) {
            customerId = existingCust.customer_id;
            displayName = existingCust.customer_name;
          } else {
            customerId = state.customers.reduce((m, c) => Math.max(m, c.customer_id), 0) + 1;
            state.customers.push({
              customer_id: customerId,
              customer_name: displayName,
              phone: '—',
              email: identifier,
              address: '—'
            });
          }
        }

        const nextUserId = state.users.reduce((m, u) => Math.max(m, u.user_id), 0) + 1;
        user = {
          user_id: nextUserId,
          username: identifier,
          email: identifier,
          password_demo: password,
          full_name: displayName,
          role: selectedRole,
          customer_id: customerId,
          status: 'Active',
          isAutoEmail: true,
          created_at: new Date().toISOString().slice(0, 10)
        };
        state.users.push(user);
        saveState();
      } else {
        loginError.textContent = 'Enter a valid Email ID (e.g. name@example.com) or a demo username (admin, customer, manager, cashier).';
        loginError.classList.remove('hidden');
        return;
      }

      loginError.classList.add('hidden');
      currentUser = user;
      enterApp();
      showToast(`Signed in as ${user.full_name} (${user.role}).`, 'success');
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      currentUser = null;
      viewHistory = [];
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('login-view').classList.remove('hidden');
      document.getElementById('login-password').value = '';
      try {
        history.replaceState(null, '', '#login');
      } catch (_) {}
      showToast('Signed out securely.', 'success');
    });
  }

  function getDefaultHomeView() {
    if (!currentUser) return 'dashboard';
    return isCustomer()
      ? 'customer-dashboard'
      : currentUser.role === 'Cashier/Employee'
        ? 'pos'
        : 'dashboard';
  }

  function updateBackButtonVisibility() {
    const backBtn = document.getElementById('topbar-back-btn');
    if (!backBtn) return;
    const home = getDefaultHomeView();
    const canGoBack = viewHistory.length > 1 || activeView !== home;
    backBtn.classList.toggle('hidden', !canGoBack);
  }

  function enterApp() {
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    // Update user pill & role badge
    document.getElementById('sidebar-avatar').textContent = currentUser.full_name.charAt(0).toUpperCase();
    document.getElementById('sidebar-user-name').textContent = currentUser.full_name;
    document.getElementById('sidebar-user-role').textContent = currentUser.role;
    document.getElementById('topbar-role-label').textContent = currentUser.role;

    // Enforce RBAC visibility on nav & buttons
    document.querySelectorAll('[data-roles]').forEach(el => {
      const allowed = el.dataset.roles.split(',').map(s => s.trim());
      if (allowed.includes(currentUser.role)) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });

    // Customize shared labels for Customer vs Store Staff
    document.getElementById('nav-sales-label').textContent = isCustomer() ? 'My Invoices' : 'Sales & Invoices';
    document.getElementById('nav-products-label').textContent = isCustomer() ? 'Store Catalogue' : 'Product Catalogue';

    const defaultView = getDefaultHomeView();
    viewHistory = [defaultView];
    try {
      history.replaceState({ appGuard: true, view: defaultView }, '', '#' + defaultView);
      history.pushState({ view: defaultView }, '', '#' + defaultView);
    } catch (_) {}

    navigateTo(defaultView, { pushHistory: false, recordHistory: false });
    updateAlertBadges();
  }

  function navigateTo(view, opts = {}) {
    const { pushHistory = true, recordHistory = true } = opts;

    // Check RBAC on view nav item
    const navBtn = document.querySelector(`.nav-item[data-view="${view}"]`);
    if (navBtn && navBtn.dataset.roles) {
      const allowed = navBtn.dataset.roles.split(',').map(s => s.trim());
      if (!allowed.includes(currentUser.role)) {
        showToast('Access denied for your current role (FR-AUTH-05).', 'error');
        return;
      }
    }

    if (recordHistory && viewHistory[viewHistory.length - 1] !== view) {
      viewHistory.push(view);
      if (viewHistory.length > 30) viewHistory.shift();
    }

    activeView = view;

    if (pushHistory) {
      try {
        history.pushState({ view }, '', '#' + view);
      } catch (_) {}
    }

    document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.mobile-nav-btn[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    const meta = VIEW_META[view] || { title: view, subtitle: '' };
    document.getElementById('topbar-title').textContent = meta.title;
    document.getElementById('topbar-subtitle').textContent = meta.subtitle;

    updateBackButtonVisibility();
    closeMobileSidebar();
    renderActiveView();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  function initNavigation() {
    document.querySelectorAll('.nav-item[data-view], .mobile-nav-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.view));
    });

    document.querySelectorAll('[data-nav-jump]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.navJump));
    });

    document.getElementById('quick-pos-btn').addEventListener('click', () => navigateTo('pos'));
    document.getElementById('alerts-shortcut-btn').addEventListener('click', () => {
      navigateTo('inventory');
      document.getElementById('inv-filter-select').value = 'low';
      renderInventory();
    });

    const toggleSidebar = () => {
      document.getElementById('sidebar').classList.toggle('open');
      document.getElementById('sidebar-backdrop').classList.toggle('open');
    };
    document.getElementById('menu-toggle-btn').addEventListener('click', toggleSidebar);
    document.getElementById('mobile-more-btn').addEventListener('click', toggleSidebar);
    document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    const backBtn = document.getElementById('topbar-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (viewHistory.length > 1) {
          viewHistory.pop();
          const prev = viewHistory[viewHistory.length - 1];
          navigateTo(prev, { pushHistory: true, recordHistory: false });
        } else {
          navigateTo(getDefaultHomeView(), { pushHistory: true, recordHistory: false });
        }
      });
    }

    // Keep browser's top-left Back arrow inside the application while signed in
    window.addEventListener('popstate', e => {
      if (!currentUser) return;

      const modalRoot = document.getElementById('modal-root');
      if (modalRoot && !modalRoot.classList.contains('hidden')) {
        closeModal();
        try {
          history.pushState({ view: activeView }, '', '#' + activeView);
        } catch (_) {}
        return;
      }

      if (e.state && e.state.appGuard) {
        try {
          history.pushState({ view: activeView }, '', '#' + activeView);
        } catch (_) {}
        const home = getDefaultHomeView();
        if (activeView !== home) {
          viewHistory = [home];
          navigateTo(home, { pushHistory: false, recordHistory: false });
        } else {
          showToast('Already on your home dashboard. Use Logout to sign out.', 'warning');
        }
        return;
      }

      if (e.state && e.state.view) {
        if (viewHistory.length > 1) viewHistory.pop();
        navigateTo(e.state.view, { pushHistory: false, recordHistory: false });
        return;
      }

      try {
        history.pushState({ view: activeView }, '', '#' + activeView);
      } catch (_) {}
    });
  }

  function updateAlertBadges() {
    const alerts = getAlertItems();
    const count = alerts.length;
    const topBadge = document.getElementById('topbar-alert-count');
    const navBadge = document.getElementById('nav-alert-badge');
    if (count > 0) {
      topBadge.textContent = count;
      topBadge.classList.remove('hidden');
      navBadge.textContent = count;
      navBadge.classList.remove('hidden');
    } else {
      topBadge.classList.add('hidden');
      navBadge.classList.add('hidden');
    }
  }

  function renderActiveView() {
    updateAlertBadges();
    switch (activeView) {
      case 'dashboard': renderDashboard(); break;
      case 'customer-dashboard': renderCustomerDashboard(); break;
      case 'pos': renderPOS(); break;
      case 'sales-history': renderSalesHistory(); break;
      case 'products': renderProducts(); break;
      case 'categories': renderCategories(); break;
      case 'inventory': renderInventory(); break;
      case 'purchases': renderPurchases(); break;
      case 'suppliers': renderSuppliers(); break;
      case 'customers': renderCustomers(); break;
      case 'reports': renderReports(); break;
      case 'users': renderUsers(); break;
      case 'settings': renderSettings(); break;
    }
  }

  // ========================================================================
  // 1. Dashboard View
  // ========================================================================
  function renderDashboard() {
    const activeProducts = state.products.filter(p => p.status === 'Active');
    const paidSales = state.sales.filter(s => s.status === 'Paid');
    const totalSalesAmt = paidSales.reduce((sum, s) => sum + s.total, 0);
    const alerts = getAlertItems();
    const totalPurchasesAmt = state.purchases.reduce((sum, p) => sum + p.total, 0);

    document.getElementById('dashboard-kpis').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Sales Revenue</span>
          <div class="kpi-icon" style="background: var(--brand-primary-soft); color: var(--brand-primary);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
        </div>
        <div class="kpi-value">${money(totalSalesAmt)}</div>
        <div class="kpi-foot">${paidSales.length} completed invoices</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Active Products</span>
          <div class="kpi-icon" style="background: var(--info-bg); color: var(--info);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
          </div>
        </div>
        <div class="kpi-value">${activeProducts.length}</div>
        <div class="kpi-foot">Across ${state.categories.length} categories</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Low-Stock &amp; Expiry Alerts</span>
          <div class="kpi-icon" style="background: ${alerts.length ? 'var(--warning-bg)' : 'var(--success-bg)'}; color: ${alerts.length ? 'var(--warning)' : 'var(--success)'};">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
        </div>
        <div class="kpi-value">${alerts.length}</div>
        <div class="kpi-foot">${alerts.length ? 'Items require restock or review' : 'All stock levels healthy'}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Supplier Purchases</span>
          <div class="kpi-icon" style="background: var(--accent-stationery-soft); color: var(--accent-stationery);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/></svg>
          </div>
        </div>
        <div class="kpi-value">${money(totalPurchasesAmt)}</div>
        <div class="kpi-foot">${state.purchases.length} supplier receipts logged</div>
      </div>
    `;

    // Recent Transactions (Sales + Purchases)
    const combined = [
      ...state.sales.map(s => {
        const cust = state.customers.find(c => c.customer_id === s.customer_id);
        return {
          ref: s.invoice_no,
          type: 'Sale',
          party: cust ? cust.customer_name : 'Walk-in Customer',
          badge: s.status === 'Paid' ? `<span class="badge badge-success">${s.payment.method} • Paid</span>` : `<span class="badge badge-danger">${s.status}</span>`,
          amount: s.total,
          date: s.sale_datetime,
          saleId: s.sale_id
        };
      }),
      ...state.purchases.map(p => {
        const sup = state.suppliers.find(s => s.supplier_id === p.supplier_id);
        return {
          ref: 'PUR-' + p.purchase_id,
          type: 'Purchase',
          party: sup ? sup.supplier_name : 'Supplier',
          badge: `<span class="badge badge-info">Goods Received</span>`,
          amount: p.total,
          date: p.purchase_date + 'T12:00:00'
        };
      })
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 7);

    document.getElementById('dashboard-recent-tbody').innerHTML = combined.map(row => `
      <tr>
        <td class="mono">
          ${row.saleId ? `<button class="btn btn-secondary btn-sm" onclick="window.__openInvoice(${row.saleId})">${escapeHtml(row.ref)}</button>` : escapeHtml(row.ref)}
        </td>
        <td><span class="badge ${row.type === 'Sale' ? 'badge-grocery' : 'badge-stationery'}">${row.type}</span></td>
        <td>${escapeHtml(row.party)}</td>
        <td>${row.badge}</td>
        <td class="text-right mono" style="font-weight: 700;">${money(row.amount)}</td>
      </tr>
    `).join('');

    // Department Breakdown (Grocery, Books, Stationery)
    const depts = ['Grocery', 'Books', 'Stationery'];
    const deptCounts = depts.map(dept => {
      const prods = activeProducts.filter(p => getCategory(p.category_id).group === dept);
      const stockVal = prods.reduce((s, p) => s + p.stock_qty * p.selling_price, 0);
      return { dept, count: prods.length, stockVal };
    });
    const maxCount = Math.max(1, ...deptCounts.map(d => d.count));
    const deptColors = { Grocery: '#15803d', Books: '#1d4ed8', Stationery: '#b45309' };

    document.getElementById('dashboard-category-bars').innerHTML = deptCounts.map(d => `
      <div class="cat-bar-row">
        <div class="cat-bar-head">
          <span>${d.dept}</span>
          <span class="mono" style="color: var(--text-secondary);">${d.count} SKUs • ${money(d.stockVal)} stock value</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${Math.round((d.count / maxCount) * 100)}%; background: ${deptColors[d.dept]};"></div>
        </div>
      </div>
    `).join('');

    // Alerts List
    const alertsEl = document.getElementById('dashboard-alerts-list');
    if (alerts.length === 0) {
      alertsEl.innerHTML = `<div class="empty-state" style="padding: 16px;">No active stock or expiry alerts.</div>`;
    } else {
      alertsEl.innerHTML = alerts.slice(0, 5).map(a => `
        <div class="alert-row ${a.severity === 'critical' ? 'critical' : ''}">
          <div>
            <div style="font-weight: 700; font-size: 13px;">${escapeHtml(a.product.product_name)}</div>
            <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(a.message)}</div>
          </div>
          <span class="badge ${a.severity === 'critical' ? 'badge-danger' : 'badge-warning'}">${a.type === 'expiry' ? 'Expiry' : 'Low Stock'}</span>
        </div>
      `).join('');
    }
  }

  // ========================================================================
  // 1B. Customer Dashboard View
  // ========================================================================
  let custCheckerState = { category: 'all', search: '' };

  function initCustomerDashboardListeners() {
    const searchEl = document.getElementById('cust-checker-search');
    if (searchEl) {
      searchEl.addEventListener('input', e => {
        custCheckerState.search = e.target.value;
        renderCustomerStockChecker();
      });
    }
    const pillsEl = document.getElementById('cust-checker-pills');
    if (pillsEl) {
      pillsEl.addEventListener('click', e => {
        const btn = e.target.closest('[data-cust-cat]');
        if (!btn) return;
        custCheckerState.category = btn.dataset.custCat;
        pillsEl.querySelectorAll('.pill-tab').forEach(t => t.classList.toggle('active', t === btn));
        renderCustomerStockChecker();
      });
    }
  }

  function renderCustomerDashboard() {
    if (!currentUser) return;
    const customerId = currentUser.customer_id;
    const profile = state.customers.find(c => c.customer_id === customerId);
    const mySales = state.sales.filter(s => s.customer_id === customerId);
    const myPaidSales = mySales.filter(s => s.status === 'Paid');
    const totalSpent = myPaidSales.reduce((sum, s) => sum + s.total, 0);
    const activeProds = state.products.filter(p => p.status === 'Active');
    const latestSale = mySales[0];

    document.getElementById('cust-welcome-heading').textContent = `Welcome back, ${currentUser.full_name}!`;
    document.getElementById('cust-welcome-sub').textContent = `${state.settings.store_name} • View your personal invoices & live item availability.`;

    document.getElementById('customer-kpis').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">My Completed Orders</span>
          <div class="kpi-icon" style="background: var(--brand-primary-soft); color: var(--brand-primary);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>
          </div>
        </div>
        <div class="kpi-value">${myPaidSales.length}</div>
        <div class="kpi-foot">${mySales.length} total bill(s) on record</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Spent at Store</span>
          <div class="kpi-icon" style="background: var(--info-bg); color: var(--info);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
        </div>
        <div class="kpi-value">${money(totalSpent)}</div>
        <div class="kpi-foot">Includes GST &amp; discounts</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Available Store Items</span>
          <div class="kpi-icon" style="background: var(--accent-grocery-soft); color: var(--accent-grocery);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
          </div>
        </div>
        <div class="kpi-value">${activeProds.filter(p => p.stock_qty > 0).length}</div>
        <div class="kpi-foot">Grocery, Books &amp; Stationery</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Latest Invoice</span>
          <div class="kpi-icon" style="background: var(--accent-stationery-soft); color: var(--accent-stationery);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
        </div>
        <div class="kpi-value" style="font-size: 20px;">${latestSale ? escapeHtml(latestSale.invoice_no) : '—'}</div>
        <div class="kpi-foot">${latestSale ? `${money(latestSale.total)} • ${latestSale.sale_datetime.slice(0, 10)}` : 'No purchases yet'}</div>
      </div>
    `;

    // Recent Orders Table
    const ordersTbody = document.getElementById('cust-recent-orders-tbody');
    ordersTbody.innerHTML = mySales.length ? mySales.slice(0, 6).map(s => {
      const itemSummary = s.items.map(i => `${i.product_name} × ${i.quantity}`).join(', ');
      return `
        <tr>
          <td class="mono" style="font-weight:700;">${escapeHtml(s.invoice_no)}</td>
          <td>${s.sale_datetime.slice(0, 10)}</td>
          <td style="font-size:12.5px; color:var(--text-secondary);">${escapeHtml(itemSummary)}</td>
          <td><span class="badge ${s.status === 'Paid' ? 'badge-success' : 'badge-danger'}">${escapeHtml(s.payment.method)} • ${escapeHtml(s.status)}</span></td>
          <td class="text-right mono" style="font-weight:700;">${money(s.total)}</td>
          <td class="text-right">
            <button class="btn btn-secondary btn-sm" onclick="window.__openInvoice(${s.sale_id})">View Bill</button>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="6" class="empty-state">No invoices linked to your account yet.</td></tr>`;

    // Profile & Store Info
    document.getElementById('cust-profile-box').innerHTML = `
      <div><strong>Name:</strong> ${escapeHtml(profile ? profile.customer_name : currentUser.full_name)}</div>
      <div><strong>Phone:</strong> <span class="mono">${escapeHtml(profile ? profile.phone : '—')}</span></div>
      <div><strong>Email:</strong> ${escapeHtml(profile && profile.email ? profile.email : '—')}</div>
      <div><strong>Address:</strong> ${escapeHtml(profile && profile.address ? profile.address : '—')}</div>
      <hr style="border:none; border-top:1px dashed var(--border-color); margin: 4px 0;" />
      <div style="color:var(--text-secondary);"><strong>Store Address:</strong> ${escapeHtml(state.settings.store_address)}</div>
      <div style="color:var(--text-secondary);"><strong>Store Helpline:</strong> <span class="mono">${escapeHtml(state.settings.store_phone)}</span></div>
    `;

    renderCustomerStockChecker();
  }

  function renderCustomerStockChecker() {
    const listEl = document.getElementById('cust-checker-list');
    if (!listEl) return;
    const q = custCheckerState.search.trim().toLowerCase();
    const items = state.products.filter(p => {
      if (p.status !== 'Active') return false;
      const cat = getCategory(p.category_id);
      if (custCheckerState.category !== 'all' && cat.group !== custCheckerState.category) return false;
      if (!q) return true;
      const attr = p.attributes || {};
      return (
        p.product_name.toLowerCase().includes(q) ||
        (attr.author && attr.author.toLowerCase().includes(q)) ||
        (attr.isbn && attr.isbn.toLowerCase().includes(q)) ||
        (attr.brand && attr.brand.toLowerCase().includes(q))
      );
    }).slice(0, 8);

    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:16px;">No matching items found.</div>`;
      return;
    }

    listEl.innerHTML = items.map(p => {
      const cat = getCategory(p.category_id);
      const availBadge = p.stock_qty <= 0
        ? `<span class="badge badge-danger">Out of Stock</span>`
        : p.stock_qty <= p.reorder_level
          ? `<span class="badge badge-warning">Limited (${p.stock_qty} left)</span>`
          : `<span class="badge badge-success">In Stock</span>`;
      return `
        <div class="alert-row">
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:13px;">${escapeHtml(p.product_name)}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(cat.group)} • <span class="mono">${money(p.selling_price)} / ${escapeHtml(p.unit)}</span></div>
          </div>
          ${availBadge}
        </div>
      `;
    }).join('');
  }

  // ========================================================================
  // 2. POS / Billing View (Section 8.1)
  // ========================================================================
  function initPOSListeners() {
    const searchInput = document.getElementById('pos-search-input');
    searchInput.addEventListener('input', e => {
      posState.search = e.target.value;
      renderPOSGrid();
    });

    // Barcode scanner Enter-to-add support (Section 4.2)
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const q = searchInput.value.trim().toLowerCase();
        if (!q) return;
        const exact = state.products.find(p =>
          p.status === 'Active' && (p.sku.toLowerCase() === q || (p.barcode && p.barcode.toLowerCase() === q))
        );
        if (exact) {
          addToCart(exact.product_id);
          searchInput.value = '';
          posState.search = '';
          renderPOSGrid();
        } else {
          const matches = getFilteredPOSProducts();
          if (matches.length === 1) {
            addToCart(matches[0].product_id);
            searchInput.value = '';
            posState.search = '';
            renderPOSGrid();
          }
        }
      }
    });

    document.getElementById('pos-category-pills').addEventListener('click', e => {
      const btn = e.target.closest('[data-pos-cat]');
      if (!btn) return;
      posState.category = btn.dataset.posCat;
      document.querySelectorAll('#pos-category-pills .pill-tab').forEach(t => t.classList.toggle('active', t === btn));
      renderPOSGrid();
    });

    document.getElementById('pos-clear-cart-btn').addEventListener('click', () => {
      posState.cart = [];
      posState.discount = 0;
      document.getElementById('pos-discount-input').value = 0;
      renderPOSCart();
    });

    document.getElementById('pos-discount-input').addEventListener('input', e => {
      posState.discount = Math.max(0, Number(e.target.value) || 0);
      renderPOSCartTotals();
    });

    document.getElementById('pos-customer-select').addEventListener('change', e => {
      posState.customerId = e.target.value;
    });

    document.getElementById('pos-quick-customer-btn').addEventListener('click', () => openCustomerModal(null, created => {
      posState.customerId = String(created.customer_id);
      renderPOSCustomerSelect();
    }));

    document.getElementById('pos-pay-methods').addEventListener('click', e => {
      const btn = e.target.closest('[data-pay]');
      if (!btn) return;
      posState.payMethod = btn.dataset.pay;
      document.querySelectorAll('#pos-pay-methods .pay-method-btn').forEach(b => b.classList.toggle('active', b === btn));
      updatePaymentMethodFields();
    });

    document.getElementById('pos-cash-tendered').addEventListener('input', updateCashChange);
    document.getElementById('pos-complete-sale-btn').addEventListener('click', completePOSSale);

    // Mobile POS tab switcher
    document.querySelectorAll('[data-pos-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.posTab;
        document.querySelectorAll('[data-pos-tab]').forEach(b => b.classList.toggle('active', b === btn));
        const catPanel = document.getElementById('pos-catalog-panel');
        const cartPanel = document.getElementById('pos-cart-panel');
        if (tab === 'catalog') {
          catPanel.classList.remove('pos-panel-hidden-mobile');
          cartPanel.classList.add('pos-panel-hidden-mobile');
        } else {
          catPanel.classList.add('pos-panel-hidden-mobile');
          cartPanel.classList.remove('pos-panel-hidden-mobile');
        }
      });
    });
  }

  function renderPOS() {
    document.getElementById('pos-next-invoice').textContent = `${state.settings.invoice_prefix}${state.settings.next_invoice_seq}`;
    document.getElementById('pos-tax-rate-label').textContent = state.settings.tax_rate;
    renderPOSCustomerSelect();
    renderPOSGrid();
    renderPOSCart();
    updatePaymentMethodFields();
  }

  function renderPOSCustomerSelect() {
    const sel = document.getElementById('pos-customer-select');
    sel.innerHTML = `<option value="">Walk-in Customer (No profile required)</option>` +
      state.customers.map(c => `<option value="${c.customer_id}">${escapeHtml(c.customer_name)} (${escapeHtml(c.phone)})</option>`).join('');
    sel.value = posState.customerId || '';
  }

  function getFilteredPOSProducts() {
    const q = posState.search.trim().toLowerCase();
    return state.products.filter(p => {
      if (p.status !== 'Active') return false;
      const cat = getCategory(p.category_id);
      if (posState.category !== 'all' && cat.group !== posState.category) return false;
      if (!q) return true;
      const attr = p.attributes || {};
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (attr.isbn && attr.isbn.toLowerCase().includes(q)) ||
        (attr.author && attr.author.toLowerCase().includes(q))
      );
    });
  }

  function renderPOSGrid() {
    const grid = document.getElementById('pos-product-grid');
    const items = getFilteredPOSProducts();
    if (!items.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">No matching active products found.</div>`;
      return;
    }

    grid.innerHTML = items.map(p => {
      const cat = getCategory(p.category_id);
      const outOfStock = p.stock_qty <= 0 && !state.settings.allow_negative_stock;
      const stockCls = p.stock_qty <= 0 ? 'badge-danger' : p.stock_qty <= p.reorder_level ? 'badge-warning' : 'badge-neutral';
      const extra = cat.group === 'Books' && p.attributes?.author
        ? p.attributes.author
        : (p.attributes?.brand || cat.category_name);

      return `
        <button type="button" class="pos-item-card" ${outOfStock ? 'disabled' : ''} data-add-prod="${p.product_id}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span class="badge ${getDeptBadgeClass(cat.group)}">${cat.group}</span>
            <span class="badge ${stockCls}">${p.stock_qty} ${escapeHtml(p.unit)}</span>
          </div>
          <div>
            <div class="pos-item-name">${escapeHtml(p.product_name)}</div>
            <div class="pos-item-meta">${escapeHtml(extra)} • <span class="mono">${escapeHtml(p.sku)}</span></div>
          </div>
          <div class="pos-item-bottom">
            <span class="pos-item-price">${money(p.selling_price)}</span>
            <span style="font-size: 11.5px; color: var(--brand-primary); font-weight: 700;">${outOfStock ? 'Out of stock' : '+ Add'}</span>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-add-prod]').forEach(btn => {
      btn.addEventListener('click', () => addToCart(Number(btn.dataset.addProd)));
    });
  }

  function addToCart(productId) {
    const product = state.products.find(p => p.product_id === productId);
    if (!product || product.status !== 'Active') return;

    const existing = posState.cart.find(item => item.product_id === productId);
    const desiredQty = existing ? existing.quantity + 1 : 1;

    if (!state.settings.allow_negative_stock && desiredQty > product.stock_qty) {
      showToast(`Insufficient stock for "${product.product_name}". Available: ${product.stock_qty}.`, 'error');
      return;
    }

    if (existing) {
      existing.quantity = desiredQty;
    } else {
      posState.cart.push({
        product_id: product.product_id,
        product_name: product.product_name,
        unit: product.unit,
        unit_price: product.selling_price,
        quantity: 1
      });
    }
    renderPOSCart();
  }

  function renderPOSCart() {
    const container = document.getElementById('pos-cart-items');
    document.getElementById('mobile-cart-count').textContent = posState.cart.reduce((s, i) => s + i.quantity, 0);

    if (!posState.cart.length) {
      container.innerHTML = `<div class="empty-state" style="padding: 28px 12px;">Cart is empty. Tap or scan a product to start billing.</div>`;
      renderPOSCartTotals();
      return;
    }

    container.innerHTML = posState.cart.map((item, idx) => `
      <div class="cart-line">
        <div>
          <div style="font-weight: 700; font-size: 13px;">${escapeHtml(item.product_name)}</div>
          <div style="font-size: 11.5px; color: var(--text-muted);" class="mono">${money(item.unit_price)} / ${escapeHtml(item.unit)}</div>
        </div>
        <div class="qty-stepper">
          <button type="button" data-cart-dec="${idx}">-</button>
          <input type="number" min="1" value="${item.quantity}" data-cart-qty="${idx}" aria-label="Quantity" />
          <button type="button" data-cart-inc="${idx}">+</button>
        </div>
        <div style="text-align:right; min-width: 74px;">
          <div class="mono" style="font-weight: 700;">${money(item.unit_price * item.quantity)}</div>
          <button type="button" data-cart-rem="${idx}" style="border:none; background:none; color: var(--danger); font-size: 11px; padding:0;">Remove</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-cart-dec]').forEach(b => b.addEventListener('click', () => updateCartQty(Number(b.dataset.cartDec), -1)));
    container.querySelectorAll('[data-cart-inc]').forEach(b => b.addEventListener('click', () => updateCartQty(Number(b.dataset.cartInc), 1)));
    container.querySelectorAll('[data-cart-rem]').forEach(b => b.addEventListener('click', () => {
      posState.cart.splice(Number(b.dataset.cartRem), 1);
      renderPOSCart();
    }));
    container.querySelectorAll('[data-cart-qty]').forEach(inp => inp.addEventListener('change', e => {
      const idx = Number(inp.dataset.cartQty);
      const val = parseInt(e.target.value, 10);
      if (!val || val < 1) {
        renderPOSCart();
        return;
      }
      setCartQty(idx, val);
    }));

    renderPOSCartTotals();
  }

  function updateCartQty(idx, delta) {
    const item = posState.cart[idx];
    if (!item) return;
    if (item.quantity + delta <= 0) {
      posState.cart.splice(idx, 1);
      renderPOSCart();
      return;
    }
    setCartQty(idx, item.quantity + delta);
  }

  function setCartQty(idx, newQty) {
    const item = posState.cart[idx];
    const prod = state.products.find(p => p.product_id === item.product_id);
    if (!state.settings.allow_negative_stock && prod && newQty > prod.stock_qty) {
      showToast(`Only ${prod.stock_qty} ${prod.unit} available in stock.`, 'error');
      renderPOSCart();
      return;
    }
    item.quantity = newQty;
    renderPOSCart();
  }

  function calculateCartTotals() {
    const subtotal = posState.cart.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
    const discount = Math.min(subtotal, Math.max(0, Number(posState.discount) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const tax = +(taxable * (Number(state.settings.tax_rate) / 100)).toFixed(2);
    const grandTotal = +(taxable + tax).toFixed(2);
    return { subtotal, discount, tax, grandTotal };
  }

  function renderPOSCartTotals() {
    const { subtotal, grandTotal, tax } = calculateCartTotals();
    document.getElementById('pos-subtotal').textContent = money(subtotal);
    document.getElementById('pos-tax').textContent = money(tax);
    document.getElementById('pos-grand-total').textContent = money(grandTotal);
    updateCashChange();
  }

  function updatePaymentMethodFields() {
    const m = posState.payMethod;
    document.getElementById('pos-cash-fields').classList.toggle('hidden', m !== 'Cash');
    document.getElementById('pos-ref-fields').classList.toggle('hidden', m !== 'UPI' && m !== 'Card');
    document.getElementById('pos-split-fields').classList.toggle('hidden', m !== 'Split');
    updateCashChange();
  }

  function updateCashChange() {
    const { grandTotal } = calculateCartTotals();
    const tendered = Number(document.getElementById('pos-cash-tendered').value) || 0;
    const change = Math.max(0, tendered - grandTotal);
    document.getElementById('pos-cash-change').textContent = money(change);
  }

  function completePOSSale() {
    if (!posState.cart.length) {
      showToast('Add at least one product before completing a sale.', 'warning');
      return;
    }

    // Re-check stock atomically before commit (Section 10.3)
    for (const line of posState.cart) {
      const prod = state.products.find(p => p.product_id === line.product_id);
      if (!prod || prod.status !== 'Active') {
        showToast(`Product "${line.product_name}" is inactive or unavailable.`, 'error');
        return;
      }
      if (!state.settings.allow_negative_stock && line.quantity > prod.stock_qty) {
        showToast(`Insufficient stock for "${prod.product_name}". Available: ${prod.stock_qty}.`, 'error');
        return;
      }
    }

    const { subtotal, discount, tax, grandTotal } = calculateCartTotals();
    let payRef = 'CASH';

    if (posState.payMethod === 'Cash') {
      const tendered = Number(document.getElementById('pos-cash-tendered').value);
      if (tendered > 0 && tendered < grandTotal) {
        showToast('Cash tendered is less than Grand Total.', 'error');
        return;
      }
    } else if (posState.payMethod === 'UPI' || posState.payMethod === 'Card') {
      payRef = document.getElementById('pos-pay-ref').value.trim();
      if (!payRef) {
        showToast(`Please enter the ${posState.payMethod} transaction reference.`, 'warning');
        return;
      }
    } else if (posState.payMethod === 'Split') {
      const cashPart = Number(document.getElementById('pos-split-cash').value) || 0;
      const refPart = document.getElementById('pos-split-ref').value.trim();
      if (cashPart <= 0 || cashPart >= grandTotal || !refPart) {
        showToast('For Split payment, enter Cash portion (< total) and UPI/Card reference.', 'warning');
        return;
      }
      payRef = `Cash ${money(cashPart)} + ${refPart}`;
    }

    // Commit sale + stock deduction + stock movements
    const seq = state.settings.next_invoice_seq++;
    const invoiceNo = `${state.settings.invoice_prefix}${seq}`;
    const nowIso = new Date().toISOString();
    const saleId = state.sales.reduce((m, s) => Math.max(m, s.sale_id), 1000) + 1;

    const saleRecord = {
      sale_id: saleId,
      invoice_no: invoiceNo,
      customer_id: posState.customerId ? Number(posState.customerId) : null,
      cashier_id: currentUser.user_id,
      cashier_name: currentUser.full_name,
      sale_datetime: nowIso,
      subtotal,
      discount,
      tax,
      total: grandTotal,
      status: 'Paid',
      payment: { method: posState.payMethod, amount: grandTotal, reference: payRef, status: 'Paid' },
      items: posState.cart.map(i => ({
        product_id: i.product_id,
        product_name: i.product_name,
        unit: i.unit,
        quantity: i.quantity,
        unit_price: i.unit_price,
        line_total: +(i.unit_price * i.quantity).toFixed(2)
      }))
    };

    state.sales.unshift(saleRecord);

    let movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0);
    posState.cart.forEach(line => {
      const prod = state.products.find(p => p.product_id === line.product_id);
      prod.stock_qty -= line.quantity;
      movId += 1;
      state.stock_movements.unshift({
        movement_id: movId,
        product_id: prod.product_id,
        movement_type: 'SALE',
        quantity_delta: -line.quantity,
        reference: invoiceNo,
        reason: 'Counter sale completed',
        created_by: currentUser.full_name,
        created_at: nowIso
      });
    });

    // Reset cart
    posState.cart = [];
    posState.discount = 0;
    posState.customerId = '';
    document.getElementById('pos-discount-input').value = 0;
    document.getElementById('pos-cash-tendered').value = '';
    document.getElementById('pos-pay-ref').value = '';
    saveState();

    showToast(`Sale ${invoiceNo} completed! Stock updated.`, 'success');
    renderPOS();
    updateAlertBadges();
    openInvoiceModal(saleId);
  }

  // ========================================================================
  // 3. Sales History & Invoice Modal (A4 / 80mm Thermal)
  // ========================================================================
  function renderSalesHistory() {
    const q = (document.getElementById('sales-search').value || '').trim().toLowerCase();
    const st = document.getElementById('sales-status-filter').value;

    const list = state.sales.filter(s => {
      if (isCustomer() && s.customer_id !== currentUser.customer_id) return false;
      if (st !== 'all' && s.status !== st) return false;
      if (!q) return true;
      const cust = state.customers.find(c => c.customer_id === s.customer_id);
      const custName = cust ? cust.customer_name.toLowerCase() : 'walk-in';
      return (
        s.invoice_no.toLowerCase().includes(q) ||
        custName.includes(q) ||
        s.cashier_name.toLowerCase().includes(q)
      );
    });

    const tbody = document.getElementById('sales-history-tbody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No sales invoices match your filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(s => {
      const cust = state.customers.find(c => c.customer_id === s.customer_id);
      const itemCount = s.items.reduce((sum, i) => sum + i.quantity, 0);
      return `
        <tr>
          <td class="mono" style="font-weight:700;">${escapeHtml(s.invoice_no)}</td>
          <td>${formatDateTime(s.sale_datetime)}</td>
          <td>${cust ? escapeHtml(cust.customer_name) : '<span style="color:var(--text-muted)">Walk-in</span>'}</td>
          <td>${itemCount} item(s)</td>
          <td><span class="badge badge-neutral">${escapeHtml(s.payment.method)}</span></td>
          <td><span class="badge ${s.status === 'Paid' ? 'badge-success' : 'badge-danger'}">${escapeHtml(s.status)}</span></td>
          <td class="text-right mono" style="font-weight:700;">${money(s.total)}</td>
          <td class="text-right">
            <div class="table-actions">
              <button class="btn btn-secondary btn-sm" onclick="window.__openInvoice(${s.sale_id})">Invoice</button>
              ${s.status === 'Paid' && canEditCatalog() ? `<button class="btn btn-danger btn-sm" onclick="window.__cancelSale(${s.sale_id})">Return</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  window.__openInvoice = openInvoiceModal;
  window.__cancelSale = function (saleId) {
    const sale = state.sales.find(s => s.sale_id === saleId);
    if (!sale || sale.status !== 'Paid') return;
    if (!confirm(`Cancel & return invoice ${sale.invoice_no}? Stock will be reversed cleanly (BR-08).`)) return;

    sale.status = 'Cancelled';
    const nowIso = new Date().toISOString();
    let movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0);
    sale.items.forEach(line => {
      const prod = state.products.find(p => p.product_id === line.product_id);
      if (prod) {
        prod.stock_qty += line.quantity;
        movId += 1;
        state.stock_movements.unshift({
          movement_id: movId,
          product_id: prod.product_id,
          movement_type: 'CUSTOMER_RETURN',
          quantity_delta: line.quantity,
          reference: sale.invoice_no,
          reason: 'Authorized sale cancellation / return',
          created_by: currentUser.full_name,
          created_at: nowIso
        });
      }
    });
    addAuditLog('SALE_RETURN', `Cancelled ${sale.invoice_no} (${money(sale.total)}) and restored stock`);
    saveState();
    showToast(`Invoice ${sale.invoice_no} marked Cancelled & stock restored.`, 'warning');
    renderActiveView();
  };

  function openInvoiceModal(saleId) {
    const sale = state.sales.find(s => s.sale_id === saleId);
    if (!sale) return;
    if (isCustomer() && sale.customer_id !== currentUser.customer_id) {
      showToast('Access denied for this invoice.', 'error');
      return;
    }
    const cust = state.customers.find(c => c.customer_id === sale.customer_id);
    const st = state.settings;
    let isThermal = false;

    function buildInvoiceHtml() {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;" class="no-print">
          <span style="font-size:12.5px; color:var(--text-secondary);">Preview format (Section 4.2 Receipt vs A4 printer):</span>
          <div class="pill-tabs">
            <button type="button" id="inv-mode-a4" class="pill-tab ${!isThermal ? 'active' : ''}">A4 Tax Invoice</button>
            <button type="button" id="inv-mode-thermal" class="pill-tab ${isThermal ? 'active' : ''}">80mm Thermal Receipt</button>
          </div>
        </div>
        <div class="invoice-sheet ${isThermal ? 'thermal' : ''}">
          <div class="invoice-header">
            <div>
              <h2 style="font-size:${isThermal ? '15px' : '18px'};">${escapeHtml(st.store_name)}</h2>
              <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">${escapeHtml(st.store_address)}</div>
              <div style="font-size:12px;">Phone: ${escapeHtml(st.store_phone)} ${st.store_gstin ? `• GSTIN: <span class="mono">${escapeHtml(st.store_gstin)}</span>` : ''}</div>
            </div>
            <div class="invoice-meta-col" style="text-align:${isThermal ? 'center' : 'right'};">
              <div style="font-weight:800; font-size:14px;">TAX INVOICE</div>
              <div class="mono" style="font-weight:700;">${escapeHtml(sale.invoice_no)}</div>
              <div style="font-size:11.5px;">${formatDateTime(sale.sale_datetime)}</div>
              <div style="font-size:11.5px;">Cashier: ${escapeHtml(sale.cashier_name)}</div>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:14px; font-size:12.5px;">
            <div><strong>Customer:</strong> ${cust ? `${escapeHtml(cust.customer_name)} (${escapeHtml(cust.phone)})` : 'Walk-in Customer'}</div>
            <div><strong>Status:</strong> ${escapeHtml(sale.status)}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Rate</th>
                <th class="text-right">Amt</th>
              </tr>
            </thead>
            <tbody>
              ${sale.items.map(i => `
                <tr>
                  <td>${escapeHtml(i.product_name)}</td>
                  <td class="text-right mono">${i.quantity} ${escapeHtml(i.unit)}</td>
                  <td class="text-right mono">${money(i.unit_price)}</td>
                  <td class="text-right mono">${money(i.line_total)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div style="margin-top:16px; border-top:1px dashed var(--border-strong); padding-top:12px; max-width:280px; margin-left:auto;">
            <div class="summary-row"><span>Subtotal</span><span class="mono">${money(sale.subtotal)}</span></div>
            <div class="summary-row"><span>Discount</span><span class="mono">-${money(sale.discount)}</span></div>
            <div class="summary-row"><span>GST / Tax</span><span class="mono">${money(sale.tax)}</span></div>
            <div class="summary-row total"><span>Grand Total</span><span class="mono">${money(sale.total)}</span></div>
          </div>

          <div style="margin-top:14px; font-size:12px; color:var(--text-secondary);">
            <strong>Payment:</strong> ${escapeHtml(sale.payment.method)} (${escapeHtml(sale.payment.reference)})
          </div>
          <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border-color); font-size:11.5px; text-align:center; color:var(--text-muted);">
            ${escapeHtml(st.invoice_footer)}
          </div>
        </div>
      `;
    }

    function renderInvModal() {
      openModal({
        title: `Invoice ${sale.invoice_no}`,
        large: true,
        bodyHtml: buildInvoiceHtml(),
        footerHtml: `
          <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Close</button>
          <button type="button" class="btn btn-primary" onclick="window.print()">Print Invoice / Save PDF</button>
        `
      });
      document.getElementById('inv-mode-a4').addEventListener('click', () => { isThermal = false; renderInvModal(); });
      document.getElementById('inv-mode-thermal').addEventListener('click', () => { isThermal = true; renderInvModal(); });
    }

    renderInvModal();
  }

  // ========================================================================
  // 4. Product Catalogue & Category Management
  // ========================================================================
  function renderProducts() {
    const catSelect = document.getElementById('products-category-filter');
    const prevVal = catSelect.value;
    catSelect.innerHTML = `<option value="all">All Categories</option>` +
      state.categories.map(c => `<option value="${c.category_id}">${escapeHtml(c.category_name)} (${c.group})</option>`).join('');
    catSelect.value = prevVal || 'all';

    const q = (document.getElementById('products-search').value || '').trim().toLowerCase();
    const catFilter = catSelect.value;
    const statusFilter = document.getElementById('products-status-filter').value;

    const list = state.products.filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (catFilter !== 'all' && p.category_id !== Number(catFilter)) return false;
      if (!q) return true;
      const attr = p.attributes || {};
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (attr.isbn && attr.isbn.toLowerCase().includes(q)) ||
        (attr.author && attr.author.toLowerCase().includes(q))
      );
    });

    const tbody = document.getElementById('products-tbody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="${isCustomer() ? 6 : 8}" class="empty-state">No products match your search or filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(p => {
      const cat = getCategory(p.category_id);
      const attr = p.attributes || {};
      let attrLine = '';
      if (cat.group === 'Books') {
        attrLine = [attr.author, attr.isbn ? `ISBN: ${attr.isbn}` : '', attr.edition].filter(Boolean).join(' • ');
      } else {
        attrLine = [attr.brand, attr.batch_no ? `Batch: ${attr.batch_no}` : '', attr.expiry_date ? `Exp: ${attr.expiry_date}` : ''].filter(Boolean).join(' • ');
      }
      const stockBadge = p.stock_qty <= 0 ? 'badge-danger' : p.stock_qty <= p.reorder_level ? 'badge-warning' : 'badge-success';

      return `
        <tr>
          <td class="mono" style="font-size:12.5px;">${escapeHtml(p.sku)}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(p.product_name)}</div>
            ${attrLine ? `<div style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(attrLine)}</div>` : ''}
          </td>
          <td><span class="badge ${getDeptBadgeClass(cat.group)}">${escapeHtml(cat.category_name)}</span></td>
          ${!isCustomer() ? `<td class="text-right mono">${money(p.cost_price)}</td>` : ''}
          <td class="text-right mono" style="font-weight:700;">${money(p.selling_price)}</td>
          <td class="text-right"><span class="badge ${stockBadge}">${isCustomer() ? (p.stock_qty > 0 ? 'In Stock' : 'Out of Stock') : `${p.stock_qty} ${escapeHtml(p.unit)}`}</span></td>
          <td><span class="badge ${p.status === 'Active' ? 'badge-success' : 'badge-neutral'}">${p.status}</span></td>
          ${!isCustomer() ? `
            <td class="text-right">
              ${canEditCatalog() ? `
                <div class="table-actions">
                  <button class="btn btn-secondary btn-sm" onclick="window.__editProduct(${p.product_id})">Edit</button>
                  <button class="btn btn-secondary btn-sm" onclick="window.__toggleProductStatus(${p.product_id})">${p.status === 'Active' ? 'Deactivate' : 'Activate'}</button>
                </div>
              ` : '<span style="font-size:12px; color:var(--text-muted);">View only</span>'}
            </td>
          ` : ''}
        </tr>
      `;
    }).join('');
  }

  window.__editProduct = id => openProductModal(state.products.find(p => p.product_id === id));
  window.__toggleProductStatus = id => {
    const prod = state.products.find(p => p.product_id === id);
    if (!prod) return;
    prod.status = prod.status === 'Active' ? 'Inactive' : 'Active';
    addAuditLog('PRODUCT_STATUS', `${prod.status} product ${prod.sku} (${prod.product_name})`);
    saveState();
    showToast(`Product marked ${prod.status}.`, 'success');
    renderProducts();
  };

  function openProductModal(existing = null) {
    const isEdit = Boolean(existing);
    const p = existing || {
      product_name: '',
      category_id: state.categories[0]?.category_id || 1,
      sku: '',
      barcode: '',
      unit: 'pcs',
      cost_price: '',
      selling_price: '',
      stock_qty: 0,
      reorder_level: 5,
      status: 'Active',
      attributes: {}
    };
    const attr = p.attributes || {};

    openModal({
      title: isEdit ? `Edit Product — ${p.sku}` : 'Add New Product',
      large: true,
      bodyHtml: `
        <form id="product-form">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Product Name <span class="req">*</span></label>
              <input id="pf-name" type="text" class="form-control" value="${escapeHtml(p.product_name)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Category <span class="req">*</span></label>
              <select id="pf-category" class="form-control">
                ${state.categories.filter(c => c.status === 'Active').map(c =>
                  `<option value="${c.category_id}" data-group="${c.group}" ${c.category_id === p.category_id ? 'selected' : ''}>${escapeHtml(c.category_name)} (${c.group})</option>`
                ).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">SKU Code <span class="req">*</span></label>
              <input id="pf-sku" type="text" class="form-control mono" value="${escapeHtml(p.sku)}" placeholder="e.g. GRO-DAL-010" required />
            </div>
            <div class="form-group">
              <label class="form-label">Barcode</label>
              <input id="pf-barcode" type="text" class="form-control mono" value="${escapeHtml(p.barcode || '')}" placeholder="EAN / ISBN barcode" />
            </div>
            <div class="form-group">
              <label class="form-label">Unit <span class="req">*</span></label>
              <input id="pf-unit" type="text" class="form-control" value="${escapeHtml(p.unit)}" placeholder="kg, packet, copy, pcs" required />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Cost Price (₹) <span class="req">*</span></label>
              <input id="pf-cost" type="number" min="0" step="0.01" class="form-control mono" value="${p.cost_price}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Selling Price (₹) <span class="req">*</span></label>
              <input id="pf-price" type="number" min="0.01" step="0.01" class="form-control mono" value="${p.selling_price}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Reorder Level <span class="req">*</span></label>
              <input id="pf-reorder" type="number" min="0" class="form-control mono" value="${p.reorder_level}" required />
            </div>
          </div>

          ${!isEdit ? `
            <div class="form-group" style="max-width: 220px;">
              <label class="form-label">Opening Stock Quantity</label>
              <input id="pf-opening" type="number" min="0" class="form-control mono" value="0" />
            </div>
          ` : ''}

          <!-- Dynamic Category-Specific Attributes (FR-PROD-10, FR-PROD-11) -->
          <div id="pf-book-attrs" class="cat-attr-box hidden">
            <div class="cat-attr-title">Book Stall Attributes (FR-PROD-10)</div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">ISBN-13 / ISBN-10</label>
                <input id="pf-isbn" type="text" class="form-control mono" value="${escapeHtml(attr.isbn || '')}" placeholder="978-..." />
              </div>
              <div class="form-group">
                <label class="form-label">Author</label>
                <input id="pf-author" type="text" class="form-control" value="${escapeHtml(attr.author || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Publisher</label>
                <input id="pf-publisher" type="text" class="form-control" value="${escapeHtml(attr.publisher || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Edition</label>
                <input id="pf-edition" type="text" class="form-control" value="${escapeHtml(attr.edition || '')}" />
              </div>
            </div>
          </div>

          <div id="pf-grocery-attrs" class="cat-attr-box">
            <div class="cat-attr-title">Grocery / Stationery Batch &amp; Expiry Attributes (FR-PROD-11)</div>
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Brand</label>
                <input id="pf-brand" type="text" class="form-control" value="${escapeHtml(attr.brand || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Batch No</label>
                <input id="pf-batch" type="text" class="form-control mono" value="${escapeHtml(attr.batch_no || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Expiry Date (Optional)</label>
                <input id="pf-expiry" type="date" class="form-control" value="${escapeHtml(attr.expiry_date || '')}" />
              </div>
            </div>
          </div>

          <div id="pf-error" class="form-error hidden"></div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="pf-save-btn" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Product'}</button>
      `
    });

    const catSel = document.getElementById('pf-category');
    function syncCategoryFields() {
      const opt = catSel.options[catSel.selectedIndex];
      const grp = opt ? opt.dataset.group : 'Grocery';
      document.getElementById('pf-book-attrs').classList.toggle('hidden', grp !== 'Books');
      document.getElementById('pf-grocery-attrs').classList.toggle('hidden', grp === 'Books');
    }
    catSel.addEventListener('change', syncCategoryFields);
    syncCategoryFields();

    document.getElementById('pf-save-btn').addEventListener('click', () => {
      const name = document.getElementById('pf-name').value.trim();
      const catId = Number(catSel.value);
      const sku = document.getElementById('pf-sku').value.trim();
      const barcode = document.getElementById('pf-barcode').value.trim();
      const unit = document.getElementById('pf-unit').value.trim();
      const cost = Number(document.getElementById('pf-cost').value);
      const price = Number(document.getElementById('pf-price').value);
      const reorder = Number(document.getElementById('pf-reorder').value);
      const errEl = document.getElementById('pf-error');

      if (!name || !sku || !unit || Number.isNaN(cost) || cost < 0 || Number.isNaN(price) || price <= 0) {
        errEl.textContent = 'Please fill all required fields with valid non-negative cost and positive selling price.';
        errEl.classList.remove('hidden');
        return;
      }

      // FR-PROD-08: Prevent duplicate active SKU
      const dupSku = state.products.find(x => x.status === 'Active' && x.sku.toLowerCase() === sku.toLowerCase() && (!isEdit || x.product_id !== p.product_id));
      if (dupSku) {
        errEl.textContent = `SKU "${sku}" is already assigned to active product "${dupSku.product_name}" (FR-PROD-08).`;
        errEl.classList.remove('hidden');
        return;
      }

      const grp = getCategory(catId).group;
      const newAttrs = grp === 'Books'
        ? {
            isbn: document.getElementById('pf-isbn').value.trim(),
            author: document.getElementById('pf-author').value.trim(),
            publisher: document.getElementById('pf-publisher').value.trim(),
            edition: document.getElementById('pf-edition').value.trim()
          }
        : {
            brand: document.getElementById('pf-brand').value.trim(),
            batch_no: document.getElementById('pf-batch').value.trim(),
            expiry_date: document.getElementById('pf-expiry').value
          };

      if (isEdit) {
        p.product_name = name;
        p.category_id = catId;
        p.sku = sku;
        p.barcode = barcode;
        p.unit = unit;
        p.cost_price = cost;
        p.selling_price = price;
        p.reorder_level = reorder;
        p.attributes = newAttrs;
        showToast('Product updated.', 'success');
      } else {
        const opening = Math.max(0, Number(document.getElementById('pf-opening').value) || 0);
        const newId = state.products.reduce((m, x) => Math.max(m, x.product_id), 100) + 1;
        state.products.unshift({
          product_id: newId,
          product_name: name,
          category_id: catId,
          sku,
          barcode,
          unit,
          cost_price: cost,
          selling_price: price,
          stock_qty: opening,
          reorder_level: reorder,
          status: 'Active',
          attributes: newAttrs
        });
        if (opening > 0) {
          const movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0) + 1;
          state.stock_movements.unshift({
            movement_id: movId,
            product_id: newId,
            movement_type: 'ADJUSTMENT_IN',
            quantity_delta: opening,
            reference: 'OPENING',
            reason: 'Opening stock on product creation',
            created_by: currentUser.full_name,
            created_at: new Date().toISOString()
          });
        }
        showToast('New product added to catalogue.', 'success');
      }

      saveState();
      closeModal();
      renderActiveView();
    });
  }

  function renderCategories() {
    document.getElementById('categories-tbody').innerHTML = state.categories.map(c => {
      const linkedCount = state.products.filter(p => p.category_id === c.category_id && p.status === 'Active').length;
      return `
        <tr>
          <td style="font-weight:700;">${escapeHtml(c.category_name)}</td>
          <td><span class="badge ${getDeptBadgeClass(c.group)}">${c.group}</span></td>
          <td style="color:var(--text-secondary);">${escapeHtml(c.description || '—')}</td>
          <td class="text-right mono">${linkedCount}</td>
          <td><span class="badge ${c.status === 'Active' ? 'badge-success' : 'badge-neutral'}">${c.status}</span></td>
          <td class="text-right">
            <button class="btn btn-secondary btn-sm" onclick="window.__editCategory(${c.category_id})">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  window.__editCategory = id => openCategoryModal(state.categories.find(c => c.category_id === id));

  function openCategoryModal(existing = null) {
    const isEdit = Boolean(existing);
    const c = existing || { category_name: '', group: 'Grocery', description: '', status: 'Active' };
    openModal({
      title: isEdit ? 'Edit Category' : 'Create Category',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Category Name <span class="req">*</span></label>
          <input id="cf-name" type="text" class="form-control" value="${escapeHtml(c.category_name)}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Department Group</label>
            <select id="cf-group" class="form-control">
              <option value="Grocery" ${c.group === 'Grocery' ? 'selected' : ''}>Grocery</option>
              <option value="Books" ${c.group === 'Books' ? 'selected' : ''}>Books</option>
              <option value="Stationery" ${c.group === 'Stationery' ? 'selected' : ''}>Stationery</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="cf-status" class="form-control">
              <option value="Active" ${c.status === 'Active' ? 'selected' : ''}>Active</option>
              <option value="Inactive" ${c.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <input id="cf-desc" type="text" class="form-control" value="${escapeHtml(c.description || '')}" />
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="cf-save-btn" class="btn btn-primary">${isEdit ? 'Save Category' : 'Add Category'}</button>
      `
    });

    document.getElementById('cf-save-btn').addEventListener('click', () => {
      const name = document.getElementById('cf-name').value.trim();
      const group = document.getElementById('cf-group').value;
      const status = document.getElementById('cf-status').value;
      const description = document.getElementById('cf-desc').value.trim();
      if (!name) { showToast('Category name is required.', 'error'); return; }
      const dup = state.categories.find(x => x.category_name.toLowerCase() === name.toLowerCase() && (!isEdit || x.category_id !== c.category_id));
      if (dup) { showToast('Category name must be unique (FR-CAT-02).', 'error'); return; }

      if (isEdit && status === 'Inactive') {
        const activeLinked = state.products.some(p => p.category_id === c.category_id && p.status === 'Active');
        if (activeLinked) {
          showToast('Cannot deactivate category referenced by active products (FR-CAT-04).', 'error');
          return;
        }
      }

      if (isEdit) {
        c.category_name = name; c.group = group; c.status = status; c.description = description;
      } else {
        const nextId = state.categories.reduce((m, x) => Math.max(m, x.category_id), 0) + 1;
        state.categories.push({ category_id: nextId, category_name: name, group, status, description });
      }
      saveState();
      closeModal();
      showToast('Category saved.', 'success');
      renderCategories();
    });
  }

  // ========================================================================
  // 5. Inventory & Stock Movement Ledger (Section 5.4 & 8.3)
  // ========================================================================
  function initInventoryListeners() {
    document.getElementById('inventory-tabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-inv-tab]');
      if (!btn) return;
      const tab = btn.dataset.invTab;
      document.querySelectorAll('#inventory-tabs .pill-tab').forEach(t => t.classList.toggle('active', t === btn));
      document.getElementById('inv-stock-panel').classList.toggle('hidden', tab !== 'stock');
      document.getElementById('inv-ledger-panel').classList.toggle('hidden', tab !== 'ledger');
    });
    document.getElementById('inv-filter-select').addEventListener('change', renderInventory);
    document.getElementById('open-stock-adjust-btn').addEventListener('click', () => openStockAdjustModal());
  }

  function renderInventory() {
    const filter = document.getElementById('inv-filter-select').value;
    const list = state.products.filter(p => {
      if (p.status !== 'Active') return false;
      if (filter === 'low') return p.stock_qty <= p.reorder_level;
      if (filter === 'expiry') {
        const exp = getExpiryStatus(p.attributes?.expiry_date);
        return exp && exp.days <= 30;
      }
      return true;
    });

    document.getElementById('inventory-stock-tbody').innerHTML = list.length ? list.map(p => {
      const cat = getCategory(p.category_id);
      const exp = getExpiryStatus(p.attributes?.expiry_date);
      const health = p.stock_qty <= 0
        ? `<span class="badge badge-danger">Out of Stock</span>`
        : p.stock_qty <= p.reorder_level
          ? `<span class="badge badge-warning">Low Stock</span>`
          : `<span class="badge badge-success">Healthy</span>`;
      return `
        <tr>
          <td class="mono">${escapeHtml(p.sku)}</td>
          <td style="font-weight:700;">${escapeHtml(p.product_name)}</td>
          <td><span class="badge ${getDeptBadgeClass(cat.group)}">${escapeHtml(cat.group)}</span></td>
          <td class="text-right mono" style="font-weight:700;">${p.stock_qty} ${escapeHtml(p.unit)}</td>
          <td class="text-right mono">${p.reorder_level}</td>
          <td>${exp ? `<span class="badge ${exp.cls}">${escapeHtml(exp.label)}</span>` : '<span style="color:var(--text-muted);">N/A</span>'}</td>
          <td>${health}</td>
          <td class="text-right">
            ${canEditCatalog() ? `<button class="btn btn-secondary btn-sm" onclick="window.__adjustProduct(${p.product_id})">Adjust</button>` : '—'}
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="8" class="empty-state">No inventory items match this filter.</td></tr>`;

    document.getElementById('inventory-ledger-tbody').innerHTML = state.stock_movements.map(mv => {
      const prod = state.products.find(p => p.product_id === mv.product_id);
      const isPos = mv.quantity_delta > 0;
      return `
        <tr>
          <td>${formatDateTime(mv.created_at)}</td>
          <td style="font-weight:600;">${prod ? escapeHtml(prod.product_name) : 'Product #' + mv.product_id}</td>
          <td><span class="badge ${isPos ? 'badge-success' : 'badge-warning'}">${escapeHtml(mv.movement_type)}</span></td>
          <td class="text-right mono" style="font-weight:700; color:${isPos ? 'var(--success)' : 'var(--danger)'};">${isPos ? '+' : ''}${mv.quantity_delta}</td>
          <td class="mono">${escapeHtml(mv.reference)}</td>
          <td style="color:var(--text-secondary);">${escapeHtml(mv.reason)}</td>
          <td>${escapeHtml(mv.created_by)}</td>
        </tr>
      `;
    }).join('');
  }

  window.__adjustProduct = id => openStockAdjustModal(id);

  function openStockAdjustModal(preselectProductId = null) {
    const active = state.products.filter(p => p.status === 'Active');
    openModal({
      title: 'Record Stock Adjustment (Section 8.3)',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Select Product <span class="req">*</span></label>
          <select id="adj-product" class="form-control">
            ${active.map(p => `<option value="${p.product_id}" ${p.product_id === preselectProductId ? 'selected' : ''}>${escapeHtml(p.product_name)} (Current: ${p.stock_qty} ${escapeHtml(p.unit)})</option>`).join('')}
          </select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Movement Type</label>
            <select id="adj-type" class="form-control">
              <option value="ADJUSTMENT_IN">ADJUSTMENT_IN (+ Increase)</option>
              <option value="ADJUSTMENT_OUT">ADJUSTMENT_OUT (- Decrease)</option>
              <option value="DAMAGE/EXPIRY">DAMAGE/EXPIRY (- Write-off)</option>
              <option value="CUSTOMER_RETURN">CUSTOMER_RETURN (+ Resaleable)</option>
              <option value="SUPPLIER_RETURN">SUPPLIER_RETURN (- Returned)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Quantity <span class="req">*</span></label>
            <input id="adj-qty" type="number" min="1" value="1" class="form-control mono" />
          </div>
        </div>
        <div id="adj-preview" style="padding:10px 12px; border-radius:8px; background:var(--bg-canvas); border:1px solid var(--border-color); margin-bottom:14px; font-size:13px;"></div>
        <div class="form-group">
          <label class="form-label">Adjustment Reason (Mandatory, BR-07) <span class="req">*</span></label>
          <input id="adj-reason" type="text" class="form-control" placeholder="e.g. Physical count variance, damaged packaging, expired batch" />
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="adj-save-btn" class="btn btn-primary">Confirm Adjustment</button>
      `
    });

    function updatePreview() {
      const prod = state.products.find(p => p.product_id === Number(document.getElementById('adj-product').value));
      const type = document.getElementById('adj-type').value;
      const qty = Math.max(0, Number(document.getElementById('adj-qty').value) || 0);
      const isAdd = type === 'ADJUSTMENT_IN' || type === 'CUSTOMER_RETURN';
      const delta = isAdd ? qty : -qty;
      const nextBal = prod.stock_qty + delta;
      document.getElementById('adj-preview').innerHTML = `
        Current Balance: <strong class="mono">${prod.stock_qty}</strong> &rarr;
        Resulting Balance: <strong class="mono" style="color:${nextBal < 0 ? 'var(--danger)' : 'var(--brand-primary)'};">${nextBal} ${escapeHtml(prod.unit)}</strong>
      `;
    }
    ['adj-product', 'adj-type', 'adj-qty'].forEach(id => document.getElementById(id).addEventListener('change', updatePreview));
    document.getElementById('adj-qty').addEventListener('input', updatePreview);
    updatePreview();

    document.getElementById('adj-save-btn').addEventListener('click', () => {
      const prod = state.products.find(p => p.product_id === Number(document.getElementById('adj-product').value));
      const type = document.getElementById('adj-type').value;
      const qty = Number(document.getElementById('adj-qty').value);
      const reason = document.getElementById('adj-reason').value.trim();

      if (!qty || qty <= 0 || !reason) {
        showToast('Enter a positive quantity and mandatory adjustment reason (BR-07).', 'error');
        return;
      }

      const isAdd = type === 'ADJUSTMENT_IN' || type === 'CUSTOMER_RETURN';
      const delta = isAdd ? qty : -qty;
      if (prod.stock_qty + delta < 0 && !state.settings.allow_negative_stock) {
        showToast('Resulting stock cannot be negative unless override policy is enabled.', 'error');
        return;
      }

      prod.stock_qty += delta;
      const movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0) + 1;
      const ref = `ADJ-${movId}`;
      state.stock_movements.unshift({
        movement_id: movId,
        product_id: prod.product_id,
        movement_type: type,
        quantity_delta: delta,
        reference: ref,
        reason,
        created_by: currentUser.full_name,
        created_at: new Date().toISOString()
      });
      addAuditLog('STOCK_ADJUSTMENT', `${prod.product_name} (${delta > 0 ? '+' : ''}${delta}) — ${reason}`);
      saveState();
      closeModal();
      showToast('Stock balance & movement ledger updated.', 'success');
      renderActiveView();
    });
  }

  // ========================================================================
  // 6. Purchases, Suppliers & Customers
  // ========================================================================
  function renderPurchases() {
    const tbody = document.getElementById('purchases-tbody');
    if (!state.purchases.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No purchase records found. Click "+ Record Purchase Receipt" to add one.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.purchases.map(p => {
      const sup = state.suppliers.find(s => s.supplier_id === p.supplier_id);
      const summary = p.items.map(i => `${i.product_name} × ${i.quantity}`).join(', ');
      return `
        <tr>
          <td class="mono" style="font-weight:700;">PUR-${p.purchase_id}</td>
          <td>${escapeHtml(p.purchase_date)}</td>
          <td style="font-weight:600;">${sup ? escapeHtml(sup.supplier_name) : 'Supplier'}</td>
          <td class="mono">${escapeHtml(p.supplier_invoice_no || '—')}</td>
          <td style="font-size:12.5px; color:var(--text-secondary);">${escapeHtml(summary)}</td>
          <td>${escapeHtml(p.created_by)}</td>
          <td class="text-right mono" style="font-weight:700;">${money(p.total)}</td>
          <td class="text-right">
            ${canEditCatalog() ? `<button class="btn btn-danger btn-sm" onclick="window.__deletePurchase(${p.purchase_id})">Delete</button>` : '—'}
          </td>
        </tr>
      `;
    }).join('');
  }

  window.__deletePurchase = function (purchaseId) {
    if (!canEditCatalog()) {
      showToast('Access denied for your current role.', 'error');
      return;
    }
    const idx = state.purchases.findIndex(p => p.purchase_id === purchaseId);
    if (idx === -1) return;
    const pur = state.purchases[idx];

    if (!confirm(`Delete purchase record PUR-${pur.purchase_id} (${money(pur.total)})? Received stock quantities will be reversed and logged.`)) {
      return;
    }

    const nowIso = new Date().toISOString();
    let movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0);

    pur.items.forEach(item => {
      const prod = state.products.find(p => p.product_id === item.product_id);
      if (!prod) return;
      const deduct = state.settings.allow_negative_stock
        ? item.quantity
        : Math.min(prod.stock_qty, item.quantity);
      if (deduct > 0) {
        prod.stock_qty -= deduct;
        movId += 1;
        state.stock_movements.unshift({
          movement_id: movId,
          product_id: prod.product_id,
          movement_type: 'ADJUSTMENT_OUT',
          quantity_delta: -deduct,
          reference: `DEL-PUR-${pur.purchase_id}`,
          reason: `Purchase record PUR-${pur.purchase_id} deleted (stock reversed)`,
          created_by: currentUser.full_name,
          created_at: nowIso
        });
      }
    });

    state.purchases.splice(idx, 1);
    addAuditLog('PURCHASE_DELETED', `Deleted purchase PUR-${pur.purchase_id} (${money(pur.total)})`);
    saveState();
    showToast(`Purchase record PUR-${pur.purchase_id} deleted.`, 'warning');
    renderActiveView();
  };

  function openPurchaseModal() {
    const activeSups = state.suppliers.filter(s => s.status === 'Active');
    const activeProds = state.products.filter(p => p.status === 'Active');
    let lines = [{ product_id: activeProds[0]?.product_id || 101, quantity: 10, unit_cost: activeProds[0]?.cost_price || 0 }];

    openModal({
      title: 'Record Supplier Purchase & Goods Receipt (Section 8.2)',
      large: true,
      bodyHtml: `
        <div class="form-grid-3">
          <div class="form-group">
            <label class="form-label">Supplier <span class="req">*</span></label>
            <select id="pur-supplier" class="form-control">
              ${activeSups.map(s => `<option value="${s.supplier_id}">${escapeHtml(s.supplier_name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Supplier Invoice No</label>
            <input id="pur-inv-no" type="text" class="form-control mono" placeholder="e.g. SLW-9021" />
          </div>
          <div class="form-group">
            <label class="form-label">Purchase Date</label>
            <input id="pur-date" type="date" class="form-control" value="2026-12-12" />
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin: 10px 0 8px;">
          <strong style="font-size:13px;">Purchase Line Items</strong>
          <button type="button" id="pur-add-line" class="btn btn-secondary btn-sm">+ Add Line</button>
        </div>
        <div id="pur-lines-wrap"></div>
        <div style="text-align:right; font-size:16px; font-weight:800; margin-top:12px;" class="mono">
          Total Cost: <span id="pur-total-display">₹0.00</span>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="pur-confirm-btn" class="btn btn-primary">Confirm Goods Receipt</button>
      `
    });

    function renderLines() {
      const wrap = document.getElementById('pur-lines-wrap');
      wrap.innerHTML = lines.map((line, idx) => `
        <div class="form-grid-3" style="align-items:end; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border-color);">
          <div>
            <label class="form-label">Product</label>
            <select class="form-control" data-pur-prod="${idx}">
              ${activeProds.map(p => `<option value="${p.product_id}" ${p.product_id === line.product_id ? 'selected' : ''}>${escapeHtml(p.product_name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="form-label">Quantity</label>
            <input type="number" min="1" class="form-control mono" data-pur-qty="${idx}" value="${line.quantity}" />
          </div>
          <div style="display:flex; gap:8px; align-items:end;">
            <div style="flex:1;">
              <label class="form-label">Unit Cost (₹)</label>
              <input type="number" min="0" step="0.01" class="form-control mono" data-pur-cost="${idx}" value="${line.unit_cost}" />
            </div>
            ${lines.length > 1 ? `<button type="button" class="btn btn-danger btn-sm" data-pur-rem="${idx}">&times;</button>` : ''}
          </div>
        </div>
      `).join('');

      wrap.querySelectorAll('[data-pur-prod]').forEach(s => s.addEventListener('change', e => {
        const idx = Number(s.dataset.purProd);
        const prod = activeProds.find(p => p.product_id === Number(e.target.value));
        lines[idx].product_id = prod.product_id;
        lines[idx].unit_cost = prod.cost_price;
        renderLines();
      }));
      wrap.querySelectorAll('[data-pur-qty]').forEach(i => i.addEventListener('input', e => {
        lines[Number(i.dataset.purQty)].quantity = Math.max(1, Number(e.target.value) || 1);
        updatePurTotal();
      }));
      wrap.querySelectorAll('[data-pur-cost]').forEach(i => i.addEventListener('input', e => {
        lines[Number(i.dataset.purCost)].unit_cost = Math.max(0, Number(e.target.value) || 0);
        updatePurTotal();
      }));
      wrap.querySelectorAll('[data-pur-rem]').forEach(b => b.addEventListener('click', () => {
        lines.splice(Number(b.dataset.purRem), 1);
        renderLines();
      }));
      updatePurTotal();
    }

    function updatePurTotal() {
      const total = lines.reduce((sum, l) => sum + l.quantity * l.unit_cost, 0);
      document.getElementById('pur-total-display').textContent = money(total);
    }

    document.getElementById('pur-add-line').addEventListener('click', () => {
      lines.push({ product_id: activeProds[0].product_id, quantity: 5, unit_cost: activeProds[0].cost_price });
      renderLines();
    });
    renderLines();

    document.getElementById('pur-confirm-btn').addEventListener('click', () => {
      const supId = Number(document.getElementById('pur-supplier').value);
      const invNo = document.getElementById('pur-inv-no').value.trim();
      const purDate = document.getElementById('pur-date').value;
      const total = lines.reduce((s, l) => s + l.quantity * l.unit_cost, 0);
      const nextId = state.purchases.reduce((m, p) => Math.max(m, p.purchase_id), 500) + 1;
      const nowIso = new Date().toISOString();

      const purItems = lines.map(l => {
        const prod = state.products.find(p => p.product_id === l.product_id);
        prod.stock_qty += l.quantity;
        prod.cost_price = l.unit_cost;
        return {
          product_id: prod.product_id,
          product_name: prod.product_name,
          quantity: l.quantity,
          unit_cost: l.unit_cost,
          line_total: +(l.quantity * l.unit_cost).toFixed(2)
        };
      });

      state.purchases.unshift({
        purchase_id: nextId,
        supplier_id: supId,
        supplier_invoice_no: invNo,
        created_by: currentUser.full_name,
        purchase_date: purDate,
        total: +total.toFixed(2),
        items: purItems
      });

      let movId = state.stock_movements.reduce((m, mv) => Math.max(m, mv.movement_id), 0);
      purItems.forEach(pi => {
        movId += 1;
        state.stock_movements.unshift({
          movement_id: movId,
          product_id: pi.product_id,
          movement_type: 'PURCHASE_RECEIPT',
          quantity_delta: pi.quantity,
          reference: `PUR-${nextId}`,
          reason: `Goods received${invNo ? ` (Inv ${invNo})` : ''}`,
          created_by: currentUser.full_name,
          created_at: nowIso
        });
      });

      saveState();
      closeModal();
      showToast(`Purchase PUR-${nextId} confirmed & stock replenished.`, 'success');
      renderActiveView();
    });
  }

  function renderSuppliers() {
    const q = (document.getElementById('suppliers-search').value || '').trim().toLowerCase();
    const list = state.suppliers.filter(s => !q || s.supplier_name.toLowerCase().includes(q) || s.phone.includes(q) || (s.tax_identifier || '').toLowerCase().includes(q));
    document.getElementById('suppliers-tbody').innerHTML = list.map(s => `
      <tr>
        <td style="font-weight:700;">${escapeHtml(s.supplier_name)}</td>
        <td class="mono">${escapeHtml(s.phone)}</td>
        <td style="font-size:12.5px;">${escapeHtml(s.email || '—')}<div style="color:var(--text-muted);">${escapeHtml(s.address || '')}</div></td>
        <td class="mono">${escapeHtml(s.tax_identifier || '—')}</td>
        <td><span class="badge ${s.status === 'Active' ? 'badge-success' : 'badge-neutral'}">${s.status}</span></td>
        <td class="text-right">
          <button class="btn btn-secondary btn-sm" onclick="window.__editSupplier(${s.supplier_id})">Edit</button>
        </td>
      </tr>
    `).join('');
  }

  window.__editSupplier = id => openSupplierModal(state.suppliers.find(s => s.supplier_id === id));

  function openSupplierModal(existing = null) {
    const isEdit = Boolean(existing);
    const s = existing || { supplier_name: '', phone: '', email: '', address: '', tax_identifier: '', notes: '', status: 'Active' };
    openModal({
      title: isEdit ? 'Edit Supplier' : 'Add New Supplier',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Supplier Name <span class="req">*</span></label>
          <input id="sf-name" type="text" class="form-control" value="${escapeHtml(s.supplier_name)}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Phone <span class="req">*</span></label>
            <input id="sf-phone" type="text" class="form-control" value="${escapeHtml(s.phone)}" />
          </div>
          <div class="form-group">
            <label class="form-label">GSTIN / Tax ID</label>
            <input id="sf-gst" type="text" class="form-control mono" value="${escapeHtml(s.tax_identifier || '')}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Email</label>
            <input id="sf-email" type="email" class="form-control" value="${escapeHtml(s.email || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="sf-status" class="form-control">
              <option value="Active" ${s.status === 'Active' ? 'selected' : ''}>Active</option>
              <option value="Inactive" ${s.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Address</label>
          <input id="sf-addr" type="text" class="form-control" value="${escapeHtml(s.address || '')}" />
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="sf-save-btn" class="btn btn-primary">${isEdit ? 'Save Supplier' : 'Add Supplier'}</button>
      `
    });

    document.getElementById('sf-save-btn').addEventListener('click', () => {
      const name = document.getElementById('sf-name').value.trim();
      const phone = document.getElementById('sf-phone').value.trim();
      if (!name || !phone) { showToast('Supplier name and phone are required.', 'error'); return; }
      const payload = {
        supplier_name: name,
        phone,
        tax_identifier: document.getElementById('sf-gst').value.trim(),
        email: document.getElementById('sf-email').value.trim(),
        status: document.getElementById('sf-status').value,
        address: document.getElementById('sf-addr').value.trim()
      };
      if (isEdit) {
        Object.assign(s, payload);
      } else {
        const nextId = state.suppliers.reduce((m, x) => Math.max(m, x.supplier_id), 0) + 1;
        state.suppliers.push({ supplier_id: nextId, ...payload });
      }
      saveState();
      closeModal();
      showToast('Supplier record saved.', 'success');
      renderSuppliers();
    });
  }

  function renderCustomers() {
    const q = (document.getElementById('customers-search').value || '').trim().toLowerCase();
    const list = state.customers.filter(c => !q || c.customer_name.toLowerCase().includes(q) || c.phone.includes(q));
    document.getElementById('customers-tbody').innerHTML = list.map(c => {
      const custSales = state.sales.filter(s => s.customer_id === c.customer_id && s.status === 'Paid');
      const totalSpent = custSales.reduce((sum, s) => sum + s.total, 0);
      return `
        <tr>
          <td style="font-weight:700;">${escapeHtml(c.customer_name)}</td>
          <td class="mono">${escapeHtml(c.phone)}</td>
          <td>${escapeHtml(c.email || '—')}</td>
          <td>${escapeHtml(c.address || '—')}</td>
          <td class="text-right mono">${custSales.length} bills (${money(totalSpent)})</td>
          <td class="text-right">
            <button class="btn btn-secondary btn-sm" onclick="window.__editCustomer(${c.customer_id})">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  window.__editCustomer = id => openCustomerModal(state.customers.find(c => c.customer_id === id));

  function openCustomerModal(existing = null, onCreated = null) {
    const isEdit = Boolean(existing);
    const c = existing || { customer_name: '', phone: '', email: '', address: '' };
    openModal({
      title: isEdit ? 'Edit Customer' : 'Register Customer',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Customer Name <span class="req">*</span></label>
            <input id="cuf-name" type="text" class="form-control" value="${escapeHtml(c.customer_name)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Contact Number <span class="req">*</span></label>
            <input id="cuf-phone" type="text" class="form-control" value="${escapeHtml(c.phone)}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Email</label>
            <input id="cuf-email" type="email" class="form-control" value="${escapeHtml(c.email || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Address</label>
            <input id="cuf-addr" type="text" class="form-control" value="${escapeHtml(c.address || '')}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="cuf-save-btn" class="btn btn-primary">${isEdit ? 'Save Customer' : 'Register'}</button>
      `
    });

    document.getElementById('cuf-save-btn').addEventListener('click', () => {
      const name = document.getElementById('cuf-name').value.trim();
      const phone = document.getElementById('cuf-phone').value.trim();
      if (!name || !phone) { showToast('Name and contact number are required.', 'error'); return; }
      const payload = {
        customer_name: name,
        phone,
        email: document.getElementById('cuf-email').value.trim(),
        address: document.getElementById('cuf-addr').value.trim()
      };
      let created = null;
      if (isEdit) {
        Object.assign(c, payload);
      } else {
        const nextId = state.customers.reduce((m, x) => Math.max(m, x.customer_id), 0) + 1;
        created = { customer_id: nextId, ...payload };
        state.customers.push(created);
      }
      saveState();
      closeModal();
      showToast('Customer record saved.', 'success');
      if (onCreated && created) onCreated(created);
      renderActiveView();
    });
  }

  // ========================================================================
  // 7. Reports & CSV Export (Section 3.12 & Appendix 14.1)
  // ========================================================================
  let lastReportData = { headers: [], rows: [], title: 'Report' };

  function initReports() {
    document.getElementById('report-date-from').value = '2026-12-01';
    document.getElementById('report-date-to').value = '2026-12-31';
    ['report-type-select', 'report-date-from', 'report-date-to'].forEach(id => {
      document.getElementById(id).addEventListener('change', renderReports);
    });
    document.getElementById('report-print-btn').addEventListener('click', () => window.print());
    document.getElementById('report-export-csv-btn').addEventListener('click', exportReportCSV);
  }

  function renderReports() {
    const type = document.getElementById('report-type-select').value;
    const from = document.getElementById('report-date-from').value;
    const to = document.getElementById('report-date-to').value;
    document.getElementById('report-generated-meta').textContent = `Period: ${from || 'Start'} to ${to || 'Present'} • Generated: ${new Date().toLocaleString('en-IN')}`;

    const inRange = iso => {
      if (!iso) return true;
      const d = iso.slice(0, 10);
      return (!from || d >= from) && (!to || d <= to);
    };

    let title = '';
    let summary = '';
    let headers = [];
    let rows = [];

    if (type === 'daily_sales') {
      title = 'Daily Sales Summary';
      const byDay = {};
      state.sales.filter(s => s.status === 'Paid' && inRange(s.sale_datetime)).forEach(s => {
        const day = s.sale_datetime.slice(0, 10);
        if (!byDay[day]) byDay[day] = { count: 0, total: 0 };
        byDay[day].count += 1;
        byDay[day].total += s.total;
      });
      headers = ['Date', 'Invoices Count', 'Total Sales (₹)'];
      rows = Object.keys(byDay).sort().reverse().map(d => [d, byDay[d].count, byDay[d].total.toFixed(2)]);
      const grand = Object.values(byDay).reduce((a, b) => a + b.total, 0);
      summary = `Total Revenue in Range: ${money(grand)}`;
    } else if (type === 'sales_detail') {
      title = 'Sales Detail Report';
      const filtered = state.sales.filter(s => inRange(s.sale_datetime));
      headers = ['Invoice #', 'Date', 'Cashier', 'Payment', 'Status', 'Total (₹)'];
      rows = filtered.map(s => [s.invoice_no, s.sale_datetime.slice(0, 10), s.cashier_name, s.payment.method, s.status, s.total.toFixed(2)]);
      summary = `${filtered.length} invoices listed`;
    } else if (type === 'product_perf') {
      title = 'Product Sales Performance';
      const map = {};
      state.sales.filter(s => s.status === 'Paid' && inRange(s.sale_datetime)).forEach(s => {
        s.items.forEach(i => {
          if (!map[i.product_id]) map[i.product_id] = { name: i.product_name, qty: 0, rev: 0 };
          map[i.product_id].qty += i.quantity;
          map[i.product_id].rev += i.line_total;
        });
      });
      headers = ['Product Name', 'Units Sold', 'Sales Value (₹)'];
      rows = Object.values(map).sort((a, b) => b.rev - a.rev).map(x => [x.name, x.qty, x.rev.toFixed(2)]);
      summary = `${rows.length} active products sold`;
    } else if (type === 'purchase_summary') {
      title = 'Supplier Purchase Summary';
      const filtered = state.purchases.filter(p => inRange(p.purchase_date));
      headers = ['Purchase ID', 'Date', 'Supplier', 'Supplier Invoice', 'Total Cost (₹)'];
      rows = filtered.map(p => {
        const sup = state.suppliers.find(s => s.supplier_id === p.supplier_id);
        return [`PUR-${p.purchase_id}`, p.purchase_date, sup ? sup.supplier_name : 'Supplier', p.supplier_invoice_no || '-', p.total.toFixed(2)];
      });
      summary = `Total Purchases: ${money(filtered.reduce((a, b) => a + b.total, 0))}`;
    } else if (type === 'current_stock') {
      title = 'Current Stock Valuation';
      const active = state.products.filter(p => p.status === 'Active');
      headers = ['SKU', 'Product', 'Category', 'Available', 'Cost (₹)', 'Stock Cost Value (₹)'];
      rows = active.map(p => [p.sku, p.product_name, getCategory(p.category_id).group, `${p.stock_qty} ${p.unit}`, p.cost_price.toFixed(2), (p.stock_qty * p.cost_price).toFixed(2)]);
      const totalVal = active.reduce((s, p) => s + p.stock_qty * p.cost_price, 0);
      summary = `Total Inventory Cost Value: ${money(totalVal)}`;
    } else if (type === 'low_stock') {
      title = 'Low-Stock Replenishment Report';
      const low = state.products.filter(p => p.status === 'Active' && p.stock_qty <= p.reorder_level);
      headers = ['SKU', 'Product', 'Available', 'Reorder Level', 'Shortfall'];
      rows = low.map(p => [p.sku, p.product_name, `${p.stock_qty} ${p.unit}`, p.reorder_level, Math.max(0, p.reorder_level - p.stock_qty)]);
      summary = `${low.length} item(s) at or below reorder threshold`;
    } else if (type === 'expiry') {
      title = 'Grocery Expiry Report';
      const expItems = state.products.filter(p => p.status === 'Active' && p.attributes?.expiry_date);
      headers = ['SKU', 'Product', 'Batch', 'Expiry Date', 'Stock', 'Status'];
      rows = expItems.map(p => {
        const exp = getExpiryStatus(p.attributes.expiry_date);
        return [p.sku, p.product_name, p.attributes.batch_no || '-', p.attributes.expiry_date, `${p.stock_qty} ${p.unit}`, exp.label];
      });
      summary = `${expItems.length} expiry-tracked item(s)`;
    } else {
      title = 'Stock Movement Audit';
      const mvs = state.stock_movements.filter(m => inRange(m.created_at));
      headers = ['Timestamp', 'Product', 'Type', 'Delta', 'Reference', 'User'];
      rows = mvs.map(m => {
        const prod = state.products.find(p => p.product_id === m.product_id);
        return [m.created_at.slice(0, 16).replace('T', ' '), prod ? prod.product_name : m.product_id, m.movement_type, m.quantity_delta, m.reference, m.created_by];
      });
      summary = `${rows.length} stock movements`;
    }

    lastReportData = { headers, rows, title };
    document.getElementById('report-title').textContent = title;
    document.getElementById('report-summary-strip').textContent = summary;
    document.getElementById('report-thead').innerHTML = `<tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
    document.getElementById('report-tbody').innerHTML = rows.length
      ? rows.map(r => `<tr>${r.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${headers.length}" class="empty-state">No data for the selected report &amp; date range.</td></tr>`;
  }

  function exportReportCSV() {
    const csvLines = [
      lastReportData.headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...lastReportData.rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lastReportData.title.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Report exported to CSV.', 'success');
  }

  // ========================================================================
  // 8. Users, Settings & Audit Logs (Admin Only)
  // ========================================================================
  function renderUsers() {
    document.getElementById('users-tbody').innerHTML = state.users.map(u => `
      <tr>
        <td class="mono" style="font-weight:700;">${escapeHtml(u.username)}</td>
        <td>${escapeHtml(u.full_name)}</td>
        <td><span class="badge badge-info">${escapeHtml(u.role)}</span></td>
        <td><span class="badge ${u.status === 'Active' ? 'badge-success' : 'badge-neutral'}">${u.status}</span></td>
        <td>${escapeHtml(u.created_at)}</td>
        <td class="text-right">
          <button class="btn btn-secondary btn-sm" onclick="window.__editUser(${u.user_id})">Edit</button>
        </td>
      </tr>
    `).join('');
  }

  window.__editUser = id => openUserModal(state.users.find(u => u.user_id === id));

  function openUserModal(existing = null) {
    const isEdit = Boolean(existing);
    const u = existing || { username: '', password_demo: '', full_name: '', role: 'Cashier/Employee', status: 'Active' };
    openModal({
      title: isEdit ? `Edit User — ${u.username}` : 'Create Staff Account',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Username <span class="req">*</span></label>
            <input id="uf-user" type="text" class="form-control mono" value="${escapeHtml(u.username)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Full Name <span class="req">*</span></label>
            <input id="uf-full" type="text" class="form-control" value="${escapeHtml(u.full_name)}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Role (RBAC)</label>
            <select id="uf-role" class="form-control">
              <option value="Administrator" ${u.role === 'Administrator' ? 'selected' : ''}>Administrator</option>
              <option value="Owner/Manager" ${u.role === 'Owner/Manager' ? 'selected' : ''}>Owner/Manager</option>
              <option value="Cashier/Employee" ${u.role === 'Cashier/Employee' ? 'selected' : ''}>Cashier/Employee</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Account Status</label>
            <select id="uf-status" class="form-control">
              <option value="Active" ${u.status === 'Active' ? 'selected' : ''}>Active</option>
              <option value="Inactive" ${u.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">${isEdit ? 'Reset Password (leave blank to keep current)' : 'Password *'}</label>
          <input id="uf-pass" type="password" class="form-control" placeholder="Min 6 characters" />
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="window.__closeModal()">Cancel</button>
        <button type="button" id="uf-save-btn" class="btn btn-primary">${isEdit ? 'Update User' : 'Create User'}</button>
      `
    });

    document.getElementById('uf-save-btn').addEventListener('click', () => {
      const username = document.getElementById('uf-user').value.trim();
      const full_name = document.getElementById('uf-full').value.trim();
      const role = document.getElementById('uf-role').value;
      const status = document.getElementById('uf-status').value;
      const pass = document.getElementById('uf-pass').value;

      if (!username || !full_name || (!isEdit && !pass)) {
        showToast('Username, full name, and password are required.', 'error');
        return;
      }
      const dup = state.users.find(x => x.username.toLowerCase() === username.toLowerCase() && (!isEdit || x.user_id !== u.user_id));
      if (dup) { showToast('Username already exists (FR-USER-01).', 'error'); return; }

      if (isEdit) {
        u.username = username; u.full_name = full_name; u.role = role; u.status = status;
        if (pass) u.password_demo = pass;
        addAuditLog('USER_UPDATED', `Updated ${username} (${role}, ${status})`);
      } else {
        const nextId = state.users.reduce((m, x) => Math.max(m, x.user_id), 0) + 1;
        state.users.push({ user_id: nextId, username, password_demo: pass, full_name, role, status, created_at: '2026-12-12' });
        addAuditLog('USER_CREATED', `Created ${username} (${role})`);
      }
      saveState();
      closeModal();
      showToast('User account saved.', 'success');
      renderUsers();
    });
  }

  function renderSettings() {
    const st = state.settings;
    document.getElementById('set-store-name').value = st.store_name;
    document.getElementById('set-store-address').value = st.store_address;
    document.getElementById('set-store-phone').value = st.store_phone;
    document.getElementById('set-store-gstin').value = st.store_gstin;
    document.getElementById('set-invoice-prefix').value = st.invoice_prefix;
    document.getElementById('set-tax-rate').value = st.tax_rate;
    document.getElementById('set-invoice-footer').value = st.invoice_footer;
    document.getElementById('set-allow-negative').checked = Boolean(st.allow_negative_stock);

    document.getElementById('audit-logs-tbody').innerHTML = state.audit_logs.map(a => `
      <tr>
        <td style="white-space:nowrap;">${formatDateTime(a.created_at)}</td>
        <td>${escapeHtml(a.user)}</td>
        <td><span class="badge badge-neutral mono">${escapeHtml(a.action)}</span></td>
        <td style="font-size:12.5px;">${escapeHtml(a.details)}</td>
      </tr>
    `).join('');
  }

  function initSettingsListeners() {
    document.getElementById('settings-form').addEventListener('submit', e => {
      e.preventDefault();
      state.settings.store_name = document.getElementById('set-store-name').value.trim();
      state.settings.store_address = document.getElementById('set-store-address').value.trim();
      state.settings.store_phone = document.getElementById('set-store-phone').value.trim();
      state.settings.store_gstin = document.getElementById('set-store-gstin').value.trim();
      state.settings.invoice_prefix = document.getElementById('set-invoice-prefix').value.trim();
      state.settings.tax_rate = Number(document.getElementById('set-tax-rate').value) || 0;
      state.settings.invoice_footer = document.getElementById('set-invoice-footer').value.trim();
      state.settings.allow_negative_stock = document.getElementById('set-allow-negative').checked;
      addAuditLog('SETTINGS_UPDATED', `Updated store profile / GST (${state.settings.tax_rate}%)`);
      saveState();
      showToast('Store settings saved.', 'success');
      renderSettings();
    });

    document.getElementById('reset-demo-data-btn').addEventListener('click', () => {
      if (!confirm('Reset all products, sales, purchases and settings back to original demo data?')) return;
      state = JSON.parse(JSON.stringify(window.VK_SEED_DATA));
      saveState();
      showToast('Demo data restored.', 'success');
      renderActiveView();
    });
  }

  // ========================================================================
  // Modal Engine & Global Wiring
  // ========================================================================
  function openModal({ title, bodyHtml, footerHtml, large = false }) {
    const root = document.getElementById('modal-root');
    const dialog = document.getElementById('modal-dialog');
    dialog.classList.toggle('modal-lg', large);
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    root.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-root').classList.add('hidden');
  }
  window.__closeModal = closeModal;

  function initGlobalListeners() {
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-root').addEventListener('click', e => {
      if (e.target.id === 'modal-root') closeModal();
    });

    // Filters
    ['products-search', 'products-category-filter', 'products-status-filter'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderProducts);
      document.getElementById(id).addEventListener('change', renderProducts);
    });
    ['sales-search', 'sales-status-filter'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderSalesHistory);
      document.getElementById(id).addEventListener('change', renderSalesHistory);
    });
    document.getElementById('suppliers-search').addEventListener('input', renderSuppliers);
    document.getElementById('customers-search').addEventListener('input', renderCustomers);

    // Create buttons
    document.getElementById('add-product-btn').addEventListener('click', () => openProductModal());
    document.getElementById('add-category-btn').addEventListener('click', () => openCategoryModal());
    document.getElementById('new-purchase-btn').addEventListener('click', openPurchaseModal);
    document.getElementById('add-supplier-btn').addEventListener('click', () => openSupplierModal());
    document.getElementById('add-customer-btn').addEventListener('click', () => openCustomerModal());
    document.getElementById('add-user-btn').addEventListener('click', () => openUserModal());
  }

  // Boot
  initAuth();
  initNavigation();
  initCustomerDashboardListeners();
  initPOSListeners();
  initInventoryListeners();
  initReports();
  initSettingsListeners();
  initGlobalListeners();
})();
