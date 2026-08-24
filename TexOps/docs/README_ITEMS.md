# Items Page Documentation (`src/pages/ItemsPage.jsx`)

## Overview
The **Items** page serves as the master catalog for TexOps ERP. It manages two primary categories of items:
1. **Raw Materials** (used in production processing).
2. **Finished Goods** (produced from recipes and sold via Invoices).

---

## Key Features & Functionality

### 1. Master Item Catalog & Filtering
- **Category Filter Tabs**: Easily toggle between **All Items**, **Raw Materials**, and **Finished Goods**.
- **Real-Time Search**: Search items instantaneously by item name or unique item code.
- **Stock Status Badges**: Visual badges highlight items as **In Stock**, **Low Stock** (below reorder point), or **Out of Stock**.

### 2. Item Creation & Editing (`ItemModal.jsx`)
- **Category Selection**: Choose between Raw Material or Finished Good using custom dropdowns (`CustomSelect`).
- **Item Details**: Input unique Item Code, Name, Description, Unit of Measure (e.g. `kg`, `meters`, `pcs`), Unit Price, and Reorder Level.
- **Validation**: Enforces unique item codes and required fields before submission.

### 3. Workflow Integration
- **Processing Module Link**: Raw Materials defined here become available as recipe ingredients in the Processing module.
- **Invoicing Module Link**: Finished Goods defined here populate the item selection dropdown in the Invoice creation form.

---

## How It Works Under the Hood
- **API Endpoint**: `GET /api/items`, `POST /api/items`, `PUT /api/items/:id`, `DELETE /api/items/:id`
- **State Management**: React state updates list dynamically upon adding or editing items.
- **UI Components**: Uses custom modal overlays (`ItemModal.jsx`), custom select components, and theme-styled data tables.
