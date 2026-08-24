# Customer List Page Documentation (`src/pages/CustomersPage.jsx`)

## Overview
The **Customer List** page maintains the client directory for TexOps ERP. It stores client billing details, GST numbers, contact information, and billing history.

---

## Key Features & Functionality

### 1. Client Directory & Search
- **Instant Search**: Search clients by company name, contact person, phone, email, or GSTIN.
- **Client Cards / Table**: Overview of billing address, phone, email, and GSTIN.

### 2. Client Management (`CustomerModal.jsx`)
- **Add / Edit Client**: Modal form for onboarding new client companies or updating addresses and contact details.
- **GSTIN & Contact Validation**: Form validation ensures proper format for phone numbers, emails, and GST numbers.

### 3. Invoice History & Sales Analytics
- **Total Invoices Issued**: Tracks total number of invoices generated for each customer.
- **Total Revenue Contribution**: Displays total monetary billing generated per client.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/customers`, `POST /api/customers`, `PUT /api/customers/:id`
- **Invoice Form Integration**: Selecting a customer in the Invoice creation page automatically populates their billing address, phone, email, and GSTIN.
- **UI Components**: Search bars, custom modal overlays (`CustomerModal.jsx`), and responsive data tables.
