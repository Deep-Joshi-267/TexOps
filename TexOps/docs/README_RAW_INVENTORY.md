# Raw Inventory Page Documentation (`src/pages/RawInventoryPage.jsx`)

## Overview
The **Raw Inventory** page provides real-time stock visibility for all raw materials (yarn, fabric, dye, packaging). It manages manual stock adjustments, reorder alerts, and stock ledger logs.

---

## Key Features & Functionality

### 1. Real-Time Raw Stock Visibility
- **Stock Metrics Summary**: Overview of total raw material items, low stock warnings, and total inventory valuation.
- **Stock Threshold Indicators**: High-visibility progress bars and badges indicating current stock vs. reorder thresholds.

### 2. Manual Stock Adjustments (`AddManualStockModal.jsx`)
- **Add / Deduct Stock**: Manually adjust stock quantities for incoming non-PO shipments, sample usage, or physical audit reconciliations.
- **Reason & Reference Logging**: Capture adjustment reasons (e.g. *Manual Purchase*, *Audit Adjustment*, *Sample Usage*) and batch dates using `CustomDatePicker`.

### 3. Automatic Recipe & Procurement Integration
- **PO Arrivals**: Receiving purchase orders automatically increases stock levels here.
- **Batch Execution**: Running production batches in the Processing page automatically consumes and deducts raw materials from this stock pool.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/raw-inventory`, `POST /api/raw-inventory/adjust`
- **Database Logic**: Atomic stock updates prevent race conditions during concurrent batch processing.
- **UI Components**: Interactive metric cards, custom date popovers, and low stock warning banners.
