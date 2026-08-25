import { COMPANY_DETAILS } from '../config/companyDetails.js';

/**
 * Format Indian currency ₹1,00,000.00
 */
function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Generate PDF HTML Template string for Puppeteer Quotation
 */
export function generateQuotationHtml(quotation, items = [], companyDetails = COMPANY_DETAILS) {
  const company = companyDetails || COMPANY_DETAILS;
  // Determine if HSN column should be visible (if at least 1 item has non-empty hsn_code)
  const hasHsn = items.some((item) => item.hsn_code && item.hsn_code.trim() !== '');

  // Calculate Line Items math
  const calculatedItems = items.map((item, index) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const gross = qty * rate;
    const discVal = Number(item.discount_value) || 0;
    let discAmt = 0;
    if (item.discount_type === 'percent') {
      discAmt = (gross * discVal) / 100;
    } else if (item.discount_type === 'flat') {
      discAmt = discVal;
    }
    const amt = item.amount !== undefined && !isNaN(Number(item.amount))
      ? Number(item.amount)
      : Math.max(0, gross - discAmt);

    return {
      rowNum: index + 1,
      name: item.item_name || item.name || 'Item',
      code: item.item_code || '',
      unit: item.unit || 'pcs',
      qty,
      rate,
      discType: item.discount_type,
      discVal,
      discAmt,
      amt,
      hsn: item.hsn_code ? item.hsn_code.trim() : '',
    };
  });

  // Subtotal
  const subtotal = Number(quotation.subtotal) || calculatedItems.reduce((acc, i) => acc + i.amt, 0);

  // Quotation-level Discount
  const invDiscVal = Number(quotation.discount_value) || 0;
  let invDiscAmt = 0;
  if (quotation.discount_type === 'percent') {
    invDiscAmt = (subtotal * invDiscVal) / 100;
  } else if (quotation.discount_type === 'flat') {
    invDiscAmt = invDiscVal;
  }
  const discountedSubtotal = Math.max(0, subtotal - invDiscAmt);

  // Quotation-level Tax
  const taxVal = Number(quotation.tax_value) || 0;
  let taxAmt = 0;
  if (quotation.tax_type === 'percent') {
    taxAmt = (discountedSubtotal * taxVal) / 100;
  } else if (quotation.tax_type === 'flat') {
    taxAmt = taxVal;
  }

  // Quotation-level Shipping
  const shipVal = Number(quotation.shipping_value) || 0;
  let shipAmt = 0;
  if (quotation.shipping_type === 'percent') {
    shipAmt = (discountedSubtotal * shipVal) / 100;
  } else if (quotation.shipping_type === 'flat') {
    shipAmt = shipVal;
  }

  const grandTotal = Number(quotation.total) || (discountedSubtotal + taxAmt + shipAmt);

  const formattedQuotationDate = quotation.quotation_date
    ? new Date(quotation.quotation_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  const formattedValidTill = quotation.valid_till
    ? new Date(quotation.valid_till).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Quotation #${quotation.quotation_number}</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      background-color: #ffffff;
      padding: 32px;
      font-size: 13px;
      line-height: 1.5;
    }
    .quotation-container {
      max-width: 800px;
      margin: 0 auto;
    }
    
    /* Header Section */
    .header-table {
      width: 100%;
      margin-bottom: 24px;
      border-collapse: collapse;
    }
    .header-left {
      vertical-align: top;
    }
    .header-right {
      vertical-align: top;
      text-align: right;
    }
    .brand-logo-badge {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
    }
    .brand-logo-icon {
      width: 36px;
      height: 36px;
      background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-weight: 800;
      font-size: 20px;
    }
    .brand-name {
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.5px;
    }
    .quotation-title {
      font-size: 28px;
      font-weight: 800;
      color: #6366f1;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 6px;
    }
    .company-details-text {
      font-size: 11.5px;
      color: #475569;
      line-height: 1.4;
    }

    .divider {
      height: 2px;
      background-color: #e2e8f0;
      margin: 16px 0 24px 0;
    }

    /* Details Grid Table */
    .details-table {
      width: 100%;
      margin-bottom: 24px;
      border-collapse: collapse;
    }
    .to-cell {
      width: 55%;
      vertical-align: top;
      padding-right: 20px;
    }
    .meta-cell {
      width: 45%;
      vertical-align: top;
    }
    .section-label {
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    .client-name {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .client-detail {
      font-size: 12px;
      color: #475569;
      line-height: 1.4;
    }
    
    .meta-box {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
      font-size: 12px;
    }
    .meta-row:last-child {
      margin-bottom: 0;
    }
    .meta-label {
      color: #64748b;
      font-weight: 500;
    }
    .meta-value {
      color: #0f172a;
      font-weight: 600;
    }

    /* Items Table */
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .items-table th {
      background-color: #f1f5f9;
      color: #334155;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 10px 12px;
      border-bottom: 2px solid #cbd5e1;
    }
    .items-table td {
      padding: 11px 12px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
    }
    .items-table tr:nth-child(even) {
      background-color: #f8fafc;
    }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .font-mono { font-family: monospace, monospace; }

    /* Summary Waterfall Section */
    .summary-wrapper {
      width: 100%;
      margin-bottom: 24px;
    }
    .summary-table {
      margin-left: auto;
      width: 320px;
      border-collapse: collapse;
    }
    .summary-table td {
      padding: 6px 0;
      font-size: 12px;
    }
    .summary-label {
      color: #64748b;
      font-weight: 500;
    }
    .summary-val {
      text-align: right;
      font-weight: 600;
      color: #0f172a;
    }
    .total-row {
      border-top: 2px solid #6366f1;
      border-bottom: 2px solid #6366f1;
      background-color: #eef2ff;
    }
    .total-row td {
      padding: 10px 12px;
      font-size: 15px;
      font-weight: 800;
      color: #4338ca;
    }

    /* Notes & Terms */
    .additional-info {
      margin-top: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .info-block {
      background-color: #f8fafc;
      border-left: 3px solid #cbd5e1;
      padding: 10px 14px;
      border-radius: 0 6px 6px 0;
    }
    .info-title {
      font-size: 11px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .info-text {
      font-size: 11.5px;
      color: #64748b;
      white-space: pre-line;
    }

    /* Footer */
    .pdf-footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      color: #94a3b8;
      font-size: 11px;
    }
  </style>
</head>
<body>
  <div class="quotation-container">
    
    <!-- Top Header -->
    <table class="header-table">
      <tr>
        <td class="header-left">
          <div class="brand-logo-badge">
            ${company.logo_url ? `<img src="${company.logo_url}" alt="Logo" style="max-height: 44px; max-width: 150px; object-fit: contain;" />` : `<div class="brand-logo-icon">${(company.name || 'T').charAt(0).toUpperCase()}</div><span class="brand-name">${company.name || 'TexOps'}</span>`}
          </div>
        </td>
        <td class="header-right">
          <div class="quotation-title">QUOTATION</div>
          <div class="company-details-text">
            <strong>${company.name || 'TexOps'}</strong><br>
            ${company.address || ''}<br>
            Phone: ${company.phone || '—'} | Email: ${company.email || '—'}
          </div>
        </td>
      </tr>
    </table>

    <div class="divider"></div>

    <!-- Client & Meta Info -->
    <table class="details-table">
      <tr>
        <td class="to-cell">
          <div class="section-label">TO</div>
          <div class="client-name">${quotation.customer_name || quotation.client_name || 'Valued Customer'}</div>
          <div class="client-detail">
            ${quotation.client_address ? quotation.client_address.replace(/\n/g, '<br>') : ''}<br>
            Phone: ${quotation.client_phone || '—'}<br>
            Email: ${quotation.client_email || '—'}<br>
            ${quotation.client_gst ? `GSTIN: <strong>${quotation.client_gst}</strong>` : ''}
          </div>
        </td>
        <td class="meta-cell">
          <div class="meta-box">
            <div class="meta-row">
              <span class="meta-label">Quotation Number:</span>
              <span class="meta-value font-mono">#${quotation.quotation_number}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Quotation Date:</span>
              <span class="meta-value">${formattedQuotationDate}</span>
            </div>
            ${formattedValidTill ? `
            <div class="meta-row">
              <span class="meta-label">Valid Till:</span>
              <span class="meta-value">${formattedValidTill}</span>
            </div>` : ''}
          </div>
        </td>
      </tr>
    </table>

    <!-- Line Items Table -->
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 40px;" class="text-center">#</th>
          <th>Item Description</th>
          ${hasHsn ? '<th style="width: 80px;" class="text-center">HSN</th>' : ''}
          <th style="width: 70px;" class="text-right">Qty</th>
          <th style="width: 90px;" class="text-right">Rate</th>
          <th style="width: 80px;" class="text-right">Discount</th>
          <th style="width: 100px;" class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${calculatedItems.map((item) => `
          <tr>
            <td class="text-center font-mono">${item.rowNum}</td>
            <td>
              <strong>${item.name}</strong>
              ${item.code ? `<br><span style="font-size: 10.5px; color: #64748b;">Code: ${item.code}</span>` : ''}
            </td>
            ${hasHsn ? `<td class="text-center font-mono">${item.hsn || '—'}</td>` : ''}
            <td class="text-right font-mono">${item.qty} ${item.unit}</td>
            <td class="text-right font-mono">${formatCurrency(item.rate)}</td>
            <td class="text-right font-mono">${item.discVal > 0 ? (item.discType === 'percent' ? `${item.discVal}%` : formatCurrency(item.discVal)) : '—'}</td>
            <td class="text-right font-mono font-semibold">${formatCurrency(item.amt)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Summary Waterfall Section -->
    <div class="summary-wrapper">
      <table class="summary-table">
        ${(invDiscAmt > 0 || taxAmt > 0 || shipAmt > 0) ? `
          <tr>
            <td class="summary-label">Subtotal:</td>
            <td class="summary-val font-mono">${formatCurrency(subtotal)}</td>
          </tr>
        ` : ''}
        ${invDiscAmt > 0 ? `
          <tr>
            <td class="summary-label">Discount (${quotation.discount_type === 'percent' ? `${quotation.discount_value}%` : 'Flat'}):</td>
            <td class="summary-val font-mono" style="color: #dc2626;">- ${formatCurrency(invDiscAmt)}</td>
          </tr>
        ` : ''}
        ${taxAmt > 0 ? `
          <tr>
            <td class="summary-label">Tax / GST (${quotation.tax_type === 'percent' ? `${quotation.tax_value}%` : 'Flat'}):</td>
            <td class="summary-val font-mono">+ ${formatCurrency(taxAmt)}</td>
          </tr>
        ` : ''}
        ${shipAmt > 0 ? `
          <tr>
            <td class="summary-label">Shipping / Freight (${quotation.shipping_type === 'percent' ? `${quotation.shipping_value}%` : 'Flat'}):</td>
            <td class="summary-val font-mono">+ ${formatCurrency(shipAmt)}</td>
          </tr>
        ` : ''}
        <tr class="total-row">
          <td>Total Amount:</td>
          <td class="summary-val font-mono">${formatCurrency(grandTotal)}</td>
        </tr>
      </table>
    </div>

    <!-- Notes & Terms -->
    ${(quotation.notes || quotation.terms) ? `
      <div class="additional-info">
        ${quotation.notes ? `
          <div class="info-block">
            <div class="info-title">Notes</div>
            <div class="info-text">${quotation.notes}</div>
          </div>
        ` : ''}
        ${quotation.terms ? `
          <div class="info-block">
            <div class="info-title">Terms & Conditions</div>
            <div class="info-text">${quotation.terms}</div>
          </div>
        ` : ''}
      </div>
    ` : ''}

    <!-- Footer -->
    <div class="pdf-footer">
      Thank you for considering ${COMPANY_DETAILS.name}. For questions regarding this quotation, please contact ${COMPANY_DETAILS.email}
    </div>

  </div>
</body>
</html>
  `;
}
