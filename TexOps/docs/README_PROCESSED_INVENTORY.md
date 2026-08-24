# Processed Inventory Page Documentation (`src/pages/ProcessedInventoryPage.jsx`)

## Overview
The **Processed Inventory** page manages all finished goods ready for sale and invoicing. It tracks manufactured stock levels, manual intake adjustments, and availability for sales orders.

---

## Key Features & Functionality

### 1. Real-Time Finished Goods Visibility
- **Stock Dashboard**: Displays available quantities, valuation, unit of measure, and item code for all finished goods.
- **Low Stock Alerts**: Highlights finished items operating below minimum reorder thresholds.

### 2. Manual Stock Adjustments (`AddProcessedItemModal.jsx`)
- **Manual Finished Goods Intake**: Register finished goods directly (e.g. initial stock intake or return processing).
- **Custom Form Components**: Integrated with `CustomSelect` and `CustomDatePicker` for seamless entry.

### 3. Integrated Production & Invoicing Sync
- **Batch Approval Intake**: Approving a batch in the Processing module automatically credits stock here.
- **Invoice Deduction**: Creating and finalizing sales invoices automatically deducts finished goods from this inventory.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/processed-inventory`, `POST /api/processed-inventory/adjust`
- **Invoicing Lock**: Stock validation ensures invoices cannot be issued for quantities exceeding available processed inventory.
- **UI Components**: Metric summary cards, search & filter bars, and modal dialog overlays.
