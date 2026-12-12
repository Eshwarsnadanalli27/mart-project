/* ==========================================================================
   Seed Dataset for Veerupakshi Kirana Mart & Book Stall Management System
   Aligned with SRS Section 5.2 Proposed Logical Entities
   ========================================================================== */

window.VK_SEED_DATA = {
  settings: {
    store_name: 'Veerupakshi Kirana Mart & Book Stall',
    store_address: 'Shop No. 14, Temple Road, Hampi Bazaar Circle, Karnataka 583239',
    store_phone: '+91 98450 71234',
    store_gstin: '29AABCV4821K1Z9',
    invoice_prefix: 'VK-2026-',
    next_invoice_seq: 1005,
    tax_rate: 5,
    invoice_footer: 'Thank you for shopping at Veerupakshi Kirana Mart & Book Stall! Goods once sold can be exchanged within 3 days with original bill.',
    allow_negative_stock: false
  },

  users: [
    { user_id: 1, username: 'admin', password_demo: 'admin123', full_name: 'Veerupakshi Admin', role: 'Administrator', status: 'Active', created_at: '2026-11-01' },
    { user_id: 2, username: 'manager', password_demo: 'manager123', full_name: 'M. Sharath (Owner)', role: 'Owner/Manager', status: 'Active', created_at: '2026-11-02' },
    { user_id: 3, username: 'cashier', password_demo: 'cashier123', full_name: 'Aditya I. Jadar', role: 'Cashier/Employee', status: 'Active', created_at: '2026-11-05' },
    { user_id: 4, username: 'vidya', password_demo: 'vidya123', full_name: 'M. Vidya', role: 'Cashier/Employee', status: 'Inactive', created_at: '2026-11-12' },
    { user_id: 5, username: 'customer', password_demo: 'customer123', full_name: 'Raghavendra Kulkarni', role: 'Customer', customer_id: 1, status: 'Active', created_at: '2026-11-15' },
    { user_id: 6, username: 'sneha', password_demo: 'sneha123', full_name: 'Sneha Deshpande', role: 'Customer', customer_id: 2, status: 'Active', created_at: '2026-11-20' }
  ],

  categories: [
    { category_id: 1, category_name: 'Staples & Grains', group: 'Grocery', description: 'Rice, dal, wheat flour, millets and pulses', status: 'Active' },
    { category_id: 2, category_name: 'Packaged Foods & Dairy', group: 'Grocery', description: 'Biscuits, snacks, edible oils, milk and spices', status: 'Active' },
    { category_id: 3, category_name: 'Academic & Competitive Books', group: 'Books', description: 'NCERT, PUC, degree textbooks and exam guides', status: 'Active' },
    { category_id: 4, category_name: 'Literature & Spiritual Books', group: 'Books', description: 'Kannada & English novels, devotional & history books', status: 'Active' },
    { category_id: 5, category_name: 'School & Office Stationery', group: 'Stationery', description: 'Notebooks, pens, geometry boxes, files and art supplies', status: 'Active' }
  ],

  products: [
    {
      product_id: 101,
      product_name: 'Sona Masoori Rice (5 kg Pack)',
      category_id: 1,
      sku: 'GRO-RICE-001',
      barcode: '890105800101',
      unit: 'bag',
      cost_price: 270.00,
      selling_price: 315.00,
      stock_qty: 28,
      reorder_level: 10,
      status: 'Active',
      attributes: { brand: 'Royal Harvest', batch_no: 'RM-2611', expiry_date: '2027-06-30' }
    },
    {
      product_id: 102,
      product_name: 'Toor Dal Unpolished (1 kg)',
      category_id: 1,
      sku: 'GRO-DAL-002',
      barcode: '890105800102',
      unit: 'kg',
      cost_price: 138.00,
      selling_price: 165.00,
      stock_qty: 7,
      reorder_level: 12,
      status: 'Active',
      attributes: { brand: 'Desi Farms', batch_no: 'TD-2610', expiry_date: '2027-03-15' }
    },
    {
      product_id: 103,
      product_name: 'Sunpure Refined Sunflower Oil (1 L)',
      category_id: 2,
      sku: 'GRO-OIL-003',
      barcode: '890105800103',
      unit: 'pouch',
      cost_price: 122.00,
      selling_price: 142.00,
      stock_qty: 42,
      reorder_level: 15,
      status: 'Active',
      attributes: { brand: 'Sunpure', batch_no: 'SP-991', expiry_date: '2027-01-05' }
    },
    {
      product_id: 104,
      product_name: 'Nandini GoodLife Toned Milk (500 ml)',
      category_id: 2,
      sku: 'GRO-MLK-004',
      barcode: '890105800104',
      unit: 'packet',
      cost_price: 24.00,
      selling_price: 28.00,
      stock_qty: 16,
      reorder_level: 20,
      status: 'Active',
      attributes: { brand: 'Nandini', batch_no: 'ND-1208', expiry_date: '2026-12-22' }
    },
    {
      product_id: 105,
      product_name: 'Parle-G Gold Biscuits (Family Pack)',
      category_id: 2,
      sku: 'GRO-BIS-005',
      barcode: '890105800105',
      unit: 'packet',
      cost_price: 42.00,
      selling_price: 50.00,
      stock_qty: 54,
      reorder_level: 15,
      status: 'Active',
      attributes: { brand: 'Parle', batch_no: 'PG-448', expiry_date: '2027-04-20' }
    },
    {
      product_id: 106,
      product_name: 'Database System Concepts (7th Edition)',
      category_id: 3,
      sku: 'BK-CSC-101',
      barcode: '9780078022159',
      unit: 'copy',
      cost_price: 620.00,
      selling_price: 750.00,
      stock_qty: 9,
      reorder_level: 4,
      status: 'Active',
      attributes: { isbn: '978-0078022159', author: 'Silberschatz, Korth & Sudarshan', publisher: 'McGraw Hill', edition: '7th Ed.' }
    },
    {
      product_id: 107,
      product_name: 'NCERT Class 10 Mathematics Textbook',
      category_id: 3,
      sku: 'BK-NCR-102',
      barcode: '9788174506344',
      unit: 'copy',
      cost_price: 135.00,
      selling_price: 160.00,
      stock_qty: 3,
      reorder_level: 8,
      status: 'Active',
      attributes: { isbn: '978-8174506344', author: 'NCERT Editorial', publisher: 'NCERT New Delhi', edition: '2026 Reprint' }
    },
    {
      product_id: 108,
      product_name: 'A Forgotten Empire (Vijayanagara History)',
      category_id: 4,
      sku: 'BK-HIS-103',
      barcode: '9788120601253',
      unit: 'copy',
      cost_price: 210.00,
      selling_price: 295.00,
      stock_qty: 14,
      reorder_level: 5,
      status: 'Active',
      attributes: { isbn: '978-8120601253', author: 'Robert Sewell', publisher: 'Asian Educational Services', edition: 'Paperback' }
    },
    {
      product_id: 109,
      product_name: 'Classmate A4 Long Notebook (180 Pages, Ruled)',
      category_id: 5,
      sku: 'STN-NBK-201',
      barcode: '890251900201',
      unit: 'pcs',
      cost_price: 46.00,
      selling_price: 60.00,
      stock_qty: 65,
      reorder_level: 20,
      status: 'Active',
      attributes: { brand: 'ITC Classmate' }
    },
    {
      product_id: 110,
      product_name: 'Reynolds Trimax Blue Gel Pen',
      category_id: 5,
      sku: 'STN-PEN-202',
      barcode: '890251900202',
      unit: 'pcs',
      cost_price: 38.00,
      selling_price: 50.00,
      stock_qty: 5,
      reorder_level: 15,
      status: 'Active',
      attributes: { brand: 'Reynolds' }
    },
    {
      product_id: 111,
      product_name: 'Camlin Scholar Geometry Box',
      category_id: 5,
      sku: 'STN-GEO-203',
      barcode: '890251900203',
      unit: 'box',
      cost_price: 98.00,
      selling_price: 130.00,
      stock_qty: 18,
      reorder_level: 6,
      status: 'Active',
      attributes: { brand: 'Kokuyo Camlin' }
    }
  ],

  suppliers: [
    { supplier_id: 1, supplier_name: 'Sri Laxmi Wholesale Kirana Traders', phone: '98441 22310', email: 'orders@laxmikirana.in', address: 'APMC Yard, Bellary', tax_identifier: '29AABCL1029F1Z2', notes: 'Grains, pulses & edible oil weekly Tuesday delivery', status: 'Active' },
    { supplier_id: 2, supplier_name: 'Sapna Book House Distributors', phone: '80222 66088', email: 'supply@sapnabooks.example', address: 'Gandhinagar, Bengaluru', tax_identifier: '29AABCS8821D1Z5', notes: 'Academic & regional literature distributor', status: 'Active' },
    { supplier_id: 3, supplier_name: 'Navneet & Classmate Stationery Depot', phone: '94480 55901', email: 'depot@navneetstationery.in', address: 'Station Road, Hubballi', tax_identifier: '29AAACN7732M1Z1', notes: 'Notebooks, pens & exam stationery', status: 'Active' }
  ],

  customers: [
    { customer_id: 1, customer_name: 'Raghavendra Kulkarni', phone: '99001 44512', email: 'raghu.k@example.com', address: 'Car Street, Hampi' },
    { customer_id: 2, customer_name: 'Sneha Deshpande', phone: '97412 88204', email: 'sneha.d@example.com', address: 'Vidyaranya Nagar, Hospet' },
    { customer_id: 3, customer_name: 'Prof. Anand Murthy', phone: '94481 31009', email: 'anand.m@college.edu', address: 'University Quarters' }
  ],

  sales: [
    {
      sale_id: 1001,
      invoice_no: 'VK-2026-1001',
      customer_id: 1,
      cashier_id: 3,
      cashier_name: 'Aditya I. Jadar',
      sale_datetime: '2026-12-10T10:15:00',
      subtotal: 630.00,
      discount: 0,
      tax: 31.50,
      total: 661.50,
      status: 'Paid',
      payment: { method: 'UPI', amount: 661.50, reference: 'UPI-634901283', status: 'Paid' },
      items: [
        { product_id: 101, product_name: 'Sona Masoori Rice (5 kg Pack)', unit: 'bag', quantity: 2, unit_price: 315.00, line_total: 630.00 }
      ]
    },
    {
      sale_id: 1002,
      invoice_no: 'VK-2026-1002',
      customer_id: 3,
      cashier_id: 3,
      cashier_name: 'Aditya I. Jadar',
      sale_datetime: '2026-12-11T15:40:00',
      subtotal: 1045.00,
      discount: 45.00,
      tax: 50.00,
      total: 1050.00,
      status: 'Paid',
      payment: { method: 'Card', amount: 1050.00, reference: 'VISA-8821', status: 'Paid' },
      items: [
        { product_id: 106, product_name: 'Database System Concepts (7th Edition)', unit: 'copy', quantity: 1, unit_price: 750.00, line_total: 750.00 },
        { product_id: 108, product_name: 'A Forgotten Empire (Vijayanagara History)', unit: 'copy', quantity: 1, unit_price: 295.00, line_total: 295.00 }
      ]
    },
    {
      sale_id: 1003,
      invoice_no: 'VK-2026-1003',
      customer_id: null,
      cashier_id: 3,
      cashier_name: 'Aditya I. Jadar',
      sale_datetime: '2026-12-12T09:30:00',
      subtotal: 390.00,
      discount: 0,
      tax: 19.50,
      total: 409.50,
      status: 'Paid',
      payment: { method: 'Cash', amount: 409.50, reference: 'CASH', status: 'Paid' },
      items: [
        { product_id: 109, product_name: 'Classmate A4 Long Notebook (180 Pages, Ruled)', unit: 'pcs', quantity: 4, unit_price: 60.00, line_total: 240.00 },
        { product_id: 110, product_name: 'Reynolds Trimax Blue Gel Pen', unit: 'pcs', quantity: 3, unit_price: 50.00, line_total: 150.00 }
      ]
    },
    {
      sale_id: 1004,
      invoice_no: 'VK-2026-1004',
      customer_id: 2,
      cashier_id: 1,
      cashier_name: 'Veerupakshi Admin',
      sale_datetime: '2026-12-12T11:10:00',
      subtotal: 335.00,
      discount: 0,
      tax: 16.75,
      total: 351.75,
      status: 'Paid',
      payment: { method: 'UPI', amount: 351.75, reference: 'UPI-910023441', status: 'Paid' },
      items: [
        { product_id: 103, product_name: 'Sunpure Refined Sunflower Oil (1 L)', unit: 'pouch', quantity: 2, unit_price: 142.00, line_total: 284.00 },
        { product_id: 105, product_name: 'Parle-G Gold Biscuits (Family Pack)', unit: 'packet', quantity: 1, unit_price: 50.00, line_total: 50.00 }
      ]
    }
  ],

  purchases: [
    {
      purchase_id: 501,
      supplier_id: 1,
      supplier_invoice_no: 'SLW-8891',
      created_by: 'Veerupakshi Admin',
      purchase_date: '2026-12-08',
      total: 8100.00,
      items: [
        { product_id: 101, product_name: 'Sona Masoori Rice (5 kg Pack)', quantity: 30, unit_cost: 270.00, line_total: 8100.00 }
      ]
    },
    {
      purchase_id: 502,
      supplier_id: 2,
      supplier_invoice_no: 'SBH-44120',
      created_by: 'Veerupakshi Admin',
      purchase_date: '2026-12-09',
      total: 6200.00,
      items: [
        { product_id: 106, product_name: 'Database System Concepts (7th Edition)', quantity: 10, unit_cost: 620.00, line_total: 6200.00 }
      ]
    }
  ],

  stock_movements: [
    { movement_id: 1, product_id: 101, movement_type: 'PURCHASE_RECEIPT', quantity_delta: 30, reference: 'PUR-501', reason: 'Supplier stock receipt (SLW-8891)', created_by: 'Veerupakshi Admin', created_at: '2026-12-08T11:00:00' },
    { movement_id: 2, product_id: 106, movement_type: 'PURCHASE_RECEIPT', quantity_delta: 10, reference: 'PUR-502', reason: 'Book stall restock (SBH-44120)', created_by: 'Veerupakshi Admin', created_at: '2026-12-09T14:20:00' },
    { movement_id: 3, product_id: 101, movement_type: 'SALE', quantity_delta: -2, reference: 'VK-2026-1001', reason: 'Counter sale completed', created_by: 'Aditya I. Jadar', created_at: '2026-12-10T10:15:00' },
    { movement_id: 4, product_id: 106, movement_type: 'SALE', quantity_delta: -1, reference: 'VK-2026-1002', reason: 'Counter sale completed', created_by: 'Aditya I. Jadar', created_at: '2026-12-11T15:40:00' },
    { movement_id: 5, product_id: 104, movement_type: 'DAMAGE/EXPIRY', quantity_delta: -2, reference: 'ADJ-101', reason: 'Damaged milk pouches written off during morning check', created_by: 'Veerupakshi Admin', created_at: '2026-12-12T08:15:00' },
    { movement_id: 6, product_id: 109, movement_type: 'SALE', quantity_delta: -4, reference: 'VK-2026-1003', reason: 'Counter sale completed', created_by: 'Aditya I. Jadar', created_at: '2026-12-12T09:30:00' },
    { movement_id: 7, product_id: 110, movement_type: 'SALE', quantity_delta: -3, reference: 'VK-2026-1003', reason: 'Counter sale completed', created_by: 'Aditya I. Jadar', created_at: '2026-12-12T09:30:00' }
  ],

  audit_logs: [
    { audit_id: 1, user: 'Veerupakshi Admin', action: 'STOCK_ADJUSTMENT', details: 'Nandini GoodLife Milk (-2) — Damaged pouches write-off', created_at: '2026-12-12T08:15:00' },
    { audit_id: 2, user: 'Veerupakshi Admin', action: 'USER_STATUS_CHANGE', details: 'Deactivated staff account "vidya" (Cashier/Employee)', created_at: '2026-12-10T18:05:00' },
    { audit_id: 3, user: 'Veerupakshi Admin', action: 'SETTINGS_INIT', details: 'Initialized store GST (5%) & invoice prefix VK-2026-', created_at: '2026-12-01T09:00:00' }
  ]
};
