# Purchases Page Documentation (`src/pages/PurchasesPage.jsx`)

## Overview
The **Purchases** page handles raw material procurement from vendors. It tracks Purchase Orders (PO) through their entire lifecycle—from creation to goods arrival and automatic inventory updating.

---

## Key Features & Functionality

### 1. Purchase Order Management
- **Order Creation Modal (`PurchaseModal.jsx`)**: Select supplier, order date, expected delivery date, items, quantities, and unit rates.
- **Custom Form Controls**: Uses `CustomSelect` for vendor and item selection, and `CustomDatePicker` with smart portal positioning for date inputs.
- **Dynamic Cost Calculation**: Calculates total PO cost dynamically as line items are modified.

### 2. Status Workflow Lifecycle
- **`Draft`**: Order prepared but not yet issued to supplier.
- **`Ordered`**: Order sent to vendor awaiting delivery.
- **`Received`**: Goods delivered and verified.

### 3. Mark Received & Automatic Inventory Sync (`MarkReceivedModal.jsx`)
- **Stock Increment**: Marking an order as `Received` automatically updates the Raw Inventory stock levels in real time.
- **Audit Logging**: Logs the stock movement timestamp and received quantity into the inventory transaction ledger.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/purchases`, `POST /api/purchases`, `PUT /api/purchases/:id/status`
- **Inventory Integration**: Calling the received status endpoint triggers a database transaction that increments raw material quantities.
- **UI Components**: Uses custom popovers (`CustomDatePicker`, `CustomSelect`), status pill badges, and modal dialogs.
