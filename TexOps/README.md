# TexOps ERP - Complete Documentation

Welcome to the **TexOps ERP** system documentation. TexOps is a full-featured Enterprise Resource Planning web application built with React, Express, Node.js, and SQLite / PostgreSQL.

---

## 📚 Page & Module Documentation Index

Comprehensive, detailed documentation guides are available for every major module and page of TexOps ERP:

| # | Page / Module | Documentation Link | Key Responsibilities |
|---|---|---|---|
| 1 | **Items** | [README_ITEMS.md](file:///a:/ERP/erp-project/TexOps/docs/README_ITEMS.md) | Catalog master for Raw Materials & Finished Goods, category filtering, reorder thresholds. |
| 2 | **Supplier List** | [README_SUPPLIERS.md](file:///a:/ERP/erp-project/TexOps/docs/README_SUPPLIERS.md) | Raw material vendor directory, GSTIN tracking, spend analytics, contact management. |
| 3 | **Purchases** | [README_PURCHASES.md](file:///a:/ERP/erp-project/TexOps/docs/README_PURCHASES.md) | Purchase order management, vendor procurement, `Draft` -> `Ordered` -> `Received` workflow, auto-stock sync. |
| 4 | **Raw Inventory** | [README_RAW_INVENTORY.md](file:///a:/ERP/erp-project/TexOps/docs/README_RAW_INVENTORY.md) | Real-time raw material stock levels, manual adjustments, reorder alerts, transaction ledger. |
| 5 | **Processing** | [README_PROCESSING.md](file:///a:/ERP/erp-project/TexOps/docs/README_PROCESSING.md) | Manufacturing engine, recipe creation, batch production workflow, auto raw material deduction & finished good intake. |
| 6 | **Processed Inventory** | [README_PROCESSED_INVENTORY.md](file:///a:/ERP/erp-project/TexOps/docs/README_PROCESSED_INVENTORY.md) | Real-time finished goods stock, manual intake adjustments, sales availability monitoring. |
| 7 | **Customer List** | [README_CUSTOMERS.md](file:///a:/ERP/erp-project/TexOps/docs/README_CUSTOMERS.md) | Client directory, GSTIN tracking, billing details, customer sales history. |
| 8 | **Invoice** | [README_INVOICE.md](file:///a:/ERP/erp-project/TexOps/docs/README_INVOICE.md) | Sales billing form, multi-digit line items table, body portal custom popovers, Puppeteer PDF generator. |
| 9 | **Quotation** | [README_QUOTATION.md](file:///a:/ERP/erp-project/TexOps/docs/README_QUOTATION.md) | Customer price quotes & estimates, Processed Inventory ceiling check, approval lock workflow, Puppeteer PDF generator. |

---

## 🚀 Getting Started

### 1. Start Backend Server
```bash
node server/index.js
```

### 2. Start Frontend Dev Server
```bash
npm run dev
```

---

## 🎨 UI Architecture & Design Features
- **Theme Palette**: Indigo / Slate (`#6366f1` primary accent, `#0f172a` text).
- **Body Portal Popovers**: `CustomSelect` & `CustomDatePicker` render via `React.createPortal` on `document.body` (`position: fixed`).
- **Dynamic Cell Expansion**: Line items tables auto-expand for 20+ digit amounts with full hover highlights and native tooltip precision.
- **Server PDF Engine**: Headless Chrome (Puppeteer) generates pixel-perfect PDF invoices with tax breakdowns and letterhead.
