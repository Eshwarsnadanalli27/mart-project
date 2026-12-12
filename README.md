# Veerupakshi Kirana Mart & Book Stall — Responsive UI/UX

Responsive HTML5, CSS3, and Vanilla JavaScript frontend prototype aligned with the **Veerupakshi Kirana Mart and Book Stall Management System SRS (Version 1.0, Team 4)**.

## Files
- [index.html](index.html) — Login screen, responsive application shell, and all 12 SRS module views + modal dialogs
- [styles.css](styles.css) — Warm retail design tokens, desktop/tablet/mobile breakpoints, POS split layout, and print stylesheets (`@media print` for A4 & 80mm thermal receipts)
- [data.js](data.js) — Seed dataset matching SRS Section 5.2 logical entities (`users`, `categories`, `products`, `suppliers`, `customers`, `sales`, `purchases`, `stock_movements`, `audit_logs`)
- [app.js](app.js) — Interactive client-side controller implementing RBAC, atomic POS checkout, invoice preview/print, stock adjustments, purchase receipts, CSV report exports, and `localStorage` persistence

## Demo Login Credentials (RBAC)
Click any quick-demo role button on the login screen or enter:
- **Administrator**: `admin` / `admin123` (Admin Dashboard & full access: users, settings, audit logs, purchases, catalog, POS, reports)
- **Customer**: `customer` / `customer123` (or `sneha` / `sneha123`) (Customer Dashboard: personal purchase history, invoice viewing/printing, live store stock & price checker)
- **Owner/Manager**: `manager` / `manager123` (Business overview, catalog, inventory, purchases, suppliers, reports)
- **Cashier/Employee**: `cashier` / `cashier123` (POS billing, invoice printing, product lookup, customer registration)

## Running Locally
Serve the folder with any static HTTP server (or mount directly into Flask `templates/` and `static/`):
```powershell
python -m http.server 5500
```
Then open `http://127.0.0.1:5500/` in your browser.
