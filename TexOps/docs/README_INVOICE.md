# Invoice Pages Documentation (`src/pages/InvoiceListPage.jsx` & `InvoiceFormPage.jsx`)

## Overview
The **Invoice** module handles sales billing, invoice creation, PDF generation, and revenue tracking. It includes a full-featured invoice manager and a high-performance interactive invoice builder card.

---

## Key Features & Functionality

### 1. Invoice Manager (`InvoiceListPage.jsx`)
- **Status Filter Tabs**: Filter invoices by status (**All**, **Draft**, **Sent**, **Paid**, **Overdue**).
- **Search**: Search invoices by invoice number or client company name.
- **PDF Download & Print**: One-click PDF download powered by Puppeteer backend rendering.
- **Payment Status Actions**: Mark invoices as `Sent` or `Paid`. Paid invoices are locked against editing to preserve financial audit integrity.

### 2. Interactive Invoice Form (`InvoiceFormPage.jsx`)
- **Client Auto-Fill**: Selecting a customer automatically populates address, email, phone, and GSTIN.
- **Portal Floating Custom Controls**:
  - `CustomSelect`: Floating option popover rendered via `React.createPortal` directly on `document.body` (`position: fixed`). Never cut off or clipped by table boundaries.
  - `CustomDatePicker`: Floating calendar popover for invoice and due date selection.
- **Stacked HSN/SAC Line Items Table**:
  - Top line: Finished Good item selection (`CustomSelect`).
  - Bottom line: Stacked HSN/SAC code input field.
  - Line Discounts: Toggle between percentage (`%`) and flat amount (`₹`).
- **Dynamic Cell Expansion & High-Precision Support**:
  - Auto-expanding cells (`width: max-content; min-width: 100%`) support 20+ digit numbers (e.g. `₹20,00,00,00,00,00,000.00`).
  - Full-width row hover background highlight with zero text truncation or delete button overlap.
  - Tooltips (`title`) show full precision on hover.
- **Waterfall Summary Card**:
  - Toggle optional **Discount**, **Tax / GST**, and **Shipping** fees.
  - Real-time subtotal and grand total calculation.

### 3. Server-Side PDF Engine (`server/utils/invoicePdfTemplate.js`)
- Uses headless Chrome (Puppeteer) on the Express backend to render print-perfect, pixel-accurate PDF invoices with company letterhead, tax breakdowns, and terms & conditions.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/invoices`, `POST /api/invoices`, `PUT /api/invoices/:id`, `GET /api/invoices/:id/pdf`
- **Stock Lock**: Prevents billing quantities higher than available processed inventory.
- **UI Components**: React body portals, dynamic auto-expanding table cells, waterfall summary cards, and status pill badges.
