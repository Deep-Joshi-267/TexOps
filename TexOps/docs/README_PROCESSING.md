# Processing Page Documentation (`src/pages/ProcessingPage.jsx`)

## Overview
The **Processing** page is the manufacturing engine of TexOps ERP. It manages production recipes, batch creation, raw material consumption deduction, and approval workflows for finished goods.

---

## Key Features & Functionality

### 1. Recipe & Batch Creation (`CreateBatchModal.jsx`)
- **Target Finished Good**: Select the finished good to produce (e.g. *Polyester T-Shirt*).
- **Required Raw Materials Table**: Multi-item table to specify required raw materials, quantities used, and units.
- **Stock Availability Guard**: Live stock indicators prevent creating batches if raw material stock is insufficient.
- **Fixed Layout Geometry**: Prevents layout truncation when item names are long.

### 2. Manufacturing Workflow Lifecycle
- **`Planned`**: Production batch scheduled.
- **`In Progress`**: Batch currently executing on factory floor.
- **`Completed`**: Manufacturing complete; raw materials automatically deducted from Raw Inventory.
- **`Approved` (`ApproveBatchModal.jsx`)**: Quality check passed; finished goods automatically added to Processed Inventory.

### 3. Production Analytics
- **Active Batches Metric**: Track active, pending approval, and completed batches.
- **Batch History Log**: Detailed log of batch numbers, production dates, raw materials consumed, and output yields.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/processing/batches`, `POST /api/processing/batches`, `PUT /api/processing/batches/:id/status`
- **Double Inventory Integration**:
  1. *On Completion*: Automatically deducts raw material quantities from Raw Inventory.
  2. *On Approval*: Automatically adds produced finished good quantities to Processed Inventory.
- **UI Components**: Workflow step indicators, fixed-layout recipe tables, and dual-action modal dialogs.
