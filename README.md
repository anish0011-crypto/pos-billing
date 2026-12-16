# VastraHub — Garments Shop Billing & Stock Management System (MERN Stack)

A full-stack **MERN (MongoDB, Express.js, React, Node.js)** billing and inventory management system built specifically for retail **garments & apparel shops**.

## Features

- **POS Billing Counter (`/billing`)**:
  - Instant SKU/barcode scan (press `Enter` to add) and search by garment name, brand, size, or color
  - Apparel category filtering (`Men`, `Women`, `Kids`, `Ethnic`, `Winterwear`, `Accessories`)
  - Item-level & bill-level discounts, automatic CGST/SGST tax breakdown (supports GST-inclusive MRP or GST-exclusive billing)
  - Customer auto-lookup by phone number, Cash/UPI/Card/Credit payment modes, change calculator
  - Atomic stock deduction with oversell protection
  - Printable **A4 Tax Invoice** and **80mm Thermal Receipt**
- **Garment Stock Management (`/inventory`)**:
  - Full variant tracking (Size, Color, Brand, SKU, HSN Code, GST %, Purchase Cost, MRP, Selling Price)
  - Quick multi-size variant creation (e.g., create `S`, `M`, `L`, `XL` in one click)
  - Stock adjustments (`Stock In`, `Damage/Shrinkage`, `Customer Return`) with a full **Stock Movement Ledger**
  - Low-stock threshold alerts
- **Purchases & Suppliers (`/purchases`)**:
  - Supplier directory & purchase bill recording that automatically increments inventory and logs stock movements
- **Invoices & Returns (`/invoices`)**:
  - Searchable sales history, reprint invoices, and one-click bill return/cancellation that restores stock to MongoDB
- **Dashboard & Shop Settings (`/`, `/settings`)**:
  - Today's sales, monthly revenue & estimated gross margin, stock valuation, 7-day sales chart, and configurable shop GSTIN/terms

## Tech Stack

- **Database**: MongoDB (Mongoose ODM)
- **Backend**: Node.js, Express.js, JWT Auth (`bcryptjs`, `jsonwebtoken`)
- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide Icons, React Router

## Setup & Running Locally

### 1. Configure MongoDB
Ensure MongoDB is running locally (`mongodb://127.0.0.1:27017/garments_shop`) or set your MongoDB Atlas URI in `server/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/garments_shop
JWT_SECRET=garments_shop_dev_secret_2026
CLIENT_URL=http://localhost:5173
```
*(For quick local testing without installing MongoDB locally, you can temporarily set `USE_MEMORY_DB=true` in `server/.env`, though persistent data requires a real MongoDB instance or MongoDB Atlas).*

### 2. Install Dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Run Both Server & Client
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

### Demo Login Credentials
- **Owner (Admin)**: `admin@vastrahub.in` / `admin123`
- **Cashier (Staff)**: `cashier@vastrahub.in` / `cashier123`

### Run Automated Tests
```bash
npm test
```
