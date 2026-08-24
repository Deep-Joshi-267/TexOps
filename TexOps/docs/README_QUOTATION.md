# Quotation Pages Documentation (`src/pages/QuotationListPage.jsx` & `QuotationFormPage.jsx`)

## Overview
The **Quotation** module manages customer price quotes and estimates. It includes a Quotation List dashboard, interactive Quotation Form builder, stock ceiling verification against Processed Inventory, and automated PDF generation.

---

## Key Features & Functionality

### 1. Page 1 — Quotation List (`/quotations`)
- **Summary Cards**: Displays live metric counts for **Total Quotations**, **Pending** (`status = 'pending'`), and **Approved** (`status = 'approved'`).
- **Header Bar**:
  - Debounced search (300ms) matching quotation number, customer name, or status.
  - `Export to Excel`: Exports visible filtered rows (`Quotation No.`, `Customer Name`, `Total Amount`, `Status`, `Date`).
  - `Print`: Clean window print view (`window.print()`).
  - `+ New Quotation` button: Navigates to `/quotations/new`.
- **Table & Actions**:
  - Displays Quotation No., Customer Name, Total Amount (`₹1,00,000`), Status badge (`🟡 Pending` / `🟢 Approved`), Date, and Actions.
  - **Edit Pencil**: Enabled only when `status === 'pending'`.
  - **Delete Trash**: Enabled only when `status === 'pending'` with confirmation dialog (`"Delete this quotation? This cannot be undone."`).
  - **Mark as Approved**: Visible only when `status === 'pending'`. Shows confirmation dialog (`"Mark Quotation #[quotation_number] as Approved? This will lock the quotation from further edits or deletion."`). Once approved, the button disappears, and Edit/Delete become disabled.
  - **Print PDF**: Always enabled, streams Puppeteer PDF.

### 2. Page 2 — Create & Edit Quotation (`/quotations/new` & `/quotations/:id/edit`)
- **Full Page Builder**:
  - Editing is strictly locked to `status === 'pending'`. Approved quotations redirect to `/quotations` with an error toast.
- **Company Header**: Sourced from `GET /api/company-details` (read-only company info + logo) with `"QUOTATION"` heading.
- **"To" Section**:
  - Customer selection dropdown from active customers (`GET /api/customers`).
  - Client Address: Required input.
  - Phone: Auto-fills from customer (read-only).
  - Email: Auto-fills if present (read-only); if missing, becomes required editable input with strict email format validation (`"Please enter a valid email address"`).
  - GST No.: Auto-fills if present (read-only); if missing, becomes optional editable text input.
- **Quotation Meta**:
  - Quotation Number: Auto-fills pre-filled default `QTN-1001` (completely editable), unique check on blur/submit (`"This quotation number already exists"`).
  - Quotation Date: `CustomDatePicker`, defaults to today.
  - Valid Till Date: `CustomDatePicker`, optional.
- **Line Items Table**:
  - Sourced from active finished good items (`GET /api/items?category=finished_good`).
  - Floating `CustomSelect` popover rendered via body portal.
  - **Quantity Ceiling Check**: Validates that line quantity does not exceed available Processed Inventory stock (`processed_inventory`). Shows inline error if exceeded; **does NOT deduct stock**.
  - Discount: Toggle pill for percentage (`%`) or flat amount (`₹`).
  - Calculated Amount: `(quantity * rate) - line_discount` with dynamic auto-expanding cells.
  - HSN: Optional stacked input underneath item selector. Omitted from PDF if no items have HSN.
  - Minimum 1 row, `+ Add another item` button.
- **Waterfall Summary Card**:
  - `Subtotal` → optional `+ Discount` (%/₹) → optional `+ Tax` (%/₹) on discounted subtotal → optional `+ Shipping` (%/₹) → `Total`.
- **Notes & Terms**: Textareas rendered in PDF only if filled.

### 3. Server-Side PDF Engine (`server/utils/quotationPdfTemplate.js`)
- Headless Chrome (Puppeteer) renders pixel-perfect PDF quotations with `"QUOTATION"` title, `"To"` header, Quotation number/date/valid till, tax breakdowns, and letterhead.

---

## How It Works Under the Hood
- **API Endpoints**:
  - `GET /api/quotations?search=`
  - `GET /api/quotations/summary`
  - `GET /api/quotations/:id`
  - `POST /api/quotations`
  - `PUT /api/quotations/:id`
  - `PUT /api/quotations/:id/mark-approved`
  - `DELETE /api/quotations/:id`
  - `GET /api/quotations/:id/pdf`
- **Database Schema**: Operates on `quotations` & `quotation_items` tables using PostgreSQL transactions.
