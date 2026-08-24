# Supplier List Page Documentation (`src/pages/SuppliersPage.jsx`)

## Overview
The **Supplier List** page manages all raw material vendor relationships in TexOps ERP. It maintains supplier contact information, GST numbers, and purchasing history.

---

## Key Features & Functionality

### 1. Vendor Directory & Search
- **Instant Search**: Search suppliers by vendor name, contact person, phone number, or email.
- **Supplier Profiles**: Displays company name, contact person, phone, email, address, and GSTIN.

### 2. Supplier Management (`SupplierModal.jsx`)
- **Add / Edit Vendor**: Form modal to register new raw material suppliers or update existing vendor records.
- **GSTIN & Contact Validation**: Validates phone numbers, emails, and optional GSTIN formats.

### 3. Financial & Purchasing Insights
- **Total Orders Count**: Shows the number of purchase orders issued to each supplier.
- **Total Spend Calculation**: Aggregates total capital spent per vendor.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/suppliers`, `POST /api/suppliers`, `PUT /api/suppliers/:id`
- **Purchases Integration**: Selecting a supplier during Purchase Order creation automatically fetches their contact details and billing info.
- **UI Components**: Uses custom modal overlays (`SupplierModal.jsx`), responsive grid cards, and search filters.
