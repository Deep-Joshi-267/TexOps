import express from 'express';
import pool from './db.js';
import { z } from 'zod';
import puppeteer from 'puppeteer';
import { generateInvoiceHtml } from './utils/invoicePdfTemplate.js';
import { getCompanyDetailsFromDb } from './config/companyDetails.js';

const router = express.Router();

// Validation Schemas
const amountTypeEnum = z.enum(['percent', 'flat']).optional().nullable();

const invoiceItemSchema = z.object({
  item_id: z.coerce.number().positive('Item selection is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  rate: z.coerce.number().min(0, 'Rate cannot be negative'),
  discount_type: amountTypeEnum,
  discount_value: z.coerce.number().min(0, 'Discount value cannot be negative').default(0),
  hsn_code: z.string().trim().optional().nullable(),
});

const invoiceSchema = z.object({
  invoice_number: z.string().trim().min(1, 'Invoice Number is required').max(50),
  customer_id: z.coerce.number().positive('Customer is required'),
  client_address: z.string().trim().min(1, 'Client Address is required'),
  client_phone: z.string().trim().min(1, 'Client Phone is required'),
  client_email: z.string().trim().email('Invalid email address format'),
  client_gst: z.string().trim().optional().nullable(),
  invoice_date: z.string().trim().min(1, 'Invoice Date is required'),
  due_date: z.string().trim().optional().nullable(),
  items: z.array(invoiceItemSchema).min(1, 'At least one line item is required'),
  discount_type: amountTypeEnum,
  discount_value: z.coerce.number().min(0, 'Discount value cannot be negative').default(0),
  tax_type: amountTypeEnum,
  tax_value: z.coerce.number().min(0, 'Tax value cannot be negative').default(0),
  shipping_type: amountTypeEnum,
  shipping_value: z.coerce.number().min(0, 'Shipping value cannot be negative').default(0),
  notes: z.string().trim().optional().nullable(),
  terms: z.string().trim().optional().nullable(),
});

/**
 * Calculation Helper for Line Items & Invoice Waterfall
 */
function calculateInvoiceTotals(data) {
  let subtotal = 0;

  const calculatedItems = data.items.map((item) => {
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
    const amt = Math.max(0, gross - discAmt);
    subtotal += amt;

    return {
      ...item,
      amount: Number(amt.toFixed(2)),
    };
  });

  subtotal = Number(subtotal.toFixed(2));

  // Invoice-level Discount
  const invDiscVal = Number(data.discount_value) || 0;
  let invDiscAmt = 0;
  if (data.discount_type === 'percent') {
    invDiscAmt = (subtotal * invDiscVal) / 100;
  } else if (data.discount_type === 'flat') {
    invDiscAmt = invDiscVal;
  }
  const discountedSubtotal = Math.max(0, subtotal - invDiscAmt);

  // Invoice-level Tax (applied on discounted subtotal)
  const taxVal = Number(data.tax_value) || 0;
  let taxAmt = 0;
  if (data.tax_type === 'percent') {
    taxAmt = (discountedSubtotal * taxVal) / 100;
  } else if (data.tax_type === 'flat') {
    taxAmt = taxVal;
  }

  // Invoice-level Shipping
  const shipVal = Number(data.shipping_value) || 0;
  let shipAmt = 0;
  if (data.shipping_type === 'percent') {
    shipAmt = (discountedSubtotal * shipVal) / 100;
  } else if (data.shipping_type === 'flat') {
    shipAmt = shipVal;
  }

  const grandTotal = Number((discountedSubtotal + taxAmt + shipAmt).toFixed(2));

  return {
    items: calculatedItems,
    subtotal,
    discount_amount: invDiscAmt,
    discounted_subtotal: discountedSubtotal,
    tax_amount: taxAmt,
    shipping_amount: shipAmt,
    total: grandTotal,
  };
}

// GET /api/invoices/summary - Total & Pending invoice counts
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        COUNT(*)::int AS total_invoices,
        COUNT(CASE WHEN payment_status = 'pending' THEN 1 END)::int AS pending
      FROM invoices
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || { total_invoices: 0, pending: 0 });
  } catch (error) {
    console.error('Error fetching invoices summary:', error);
    res.status(500).json({ error: 'Failed to fetch invoices summary' });
  }
});

// GET /api/invoices - List all invoices with customer name & search
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        inv.id,
        inv.invoice_number,
        inv.customer_id,
        c.name AS customer_name,
        inv.client_address,
        inv.client_phone,
        inv.client_email,
        inv.client_gst,
        inv.invoice_date,
        inv.due_date,
        inv.subtotal::float,
        inv.discount_type,
        inv.discount_value::float,
        inv.tax_type,
        inv.tax_value::float,
        inv.shipping_type,
        inv.shipping_value::float,
        inv.total::float,
        inv.notes,
        inv.terms,
        inv.payment_status,
        inv.created_at,
        inv.updated_at
      FROM invoices inv
      JOIN customers c ON inv.customer_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        inv.invoice_number ILIKE $1 OR 
        c.name ILIKE $1 OR 
        inv.payment_status::text ILIKE $1
      )`;
    }

    query += ` ORDER BY inv.id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching invoices:', error);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// GET /api/invoices/:id - Fetch single invoice with items for Edit form
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const invoiceQuery = `
      SELECT 
        inv.id,
        inv.invoice_number,
        inv.customer_id,
        c.name AS customer_name,
        c.phone AS customer_phone_on_file,
        c.email AS customer_email_on_file,
        c.gst_number AS customer_gst_on_file,
        inv.client_address,
        inv.client_phone,
        inv.client_email,
        inv.client_gst,
        inv.invoice_date,
        inv.due_date,
        inv.subtotal::float,
        inv.discount_type,
        inv.discount_value::float,
        inv.tax_type,
        inv.tax_value::float,
        inv.shipping_type,
        inv.shipping_value::float,
        inv.total::float,
        inv.notes,
        inv.terms,
        inv.payment_status,
        inv.created_at,
        inv.updated_at
      FROM invoices inv
      JOIN customers c ON inv.customer_id = c.id
      WHERE inv.id = $1
    `;
    const invResult = await pool.query(invoiceQuery, [id]);

    if (invResult.rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const itemsQuery = `
      SELECT 
        ii.id,
        ii.invoice_id,
        ii.item_id,
        i.name AS item_name,
        i.item_code,
        i.unit,
        i.category,
        ii.quantity::float,
        ii.rate::float,
        ii.discount_type,
        ii.discount_value::float,
        ii.amount::float,
        ii.hsn_code
      FROM invoice_items ii
      JOIN items i ON ii.item_id = i.id
      WHERE ii.invoice_id = $1
      ORDER BY ii.id ASC
    `;
    const itemsResult = await pool.query(itemsQuery, [id]);

    res.json({
      ...invResult.rows[0],
      items: itemsResult.rows,
    });
  } catch (error) {
    console.error('Error fetching invoice details:', error);
    res.status(500).json({ error: 'Failed to fetch invoice details' });
  }
});

// POST /api/invoices - Create new invoice
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const validated = invoiceSchema.parse(req.body);

    // 1. Check Invoice Number Uniqueness
    const dupCheck = await client.query('SELECT id FROM invoices WHERE invoice_number = $1', [validated.invoice_number]);
    if (dupCheck.rows.length > 0) {
      return res.status(409).json({ error: `Invoice number "${validated.invoice_number}" already exists` });
    }

    // 2. Check Customer is active
    const custCheck = await client.query('SELECT id FROM customers WHERE id = $1 AND is_active = true', [validated.customer_id]);
    if (custCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Selected customer is inactive or does not exist' });
    }

    // 3. Check finished_good stock ceiling for each line item
    for (const item of validated.items) {
      const itemCheck = await client.query('SELECT name, category, is_active FROM items WHERE id = $1', [item.item_id]);
      if (itemCheck.rows.length === 0 || !itemCheck.rows[0].is_active || itemCheck.rows[0].category !== 'finished_good') {
        return res.status(400).json({ error: `Item ID ${item.item_id} is not an active finished good item` });
      }

      const itemName = itemCheck.rows[0].name;
      const stockRes = await client.query(
        'SELECT COALESCE(SUM(quantity), 0)::float AS current_stock FROM processed_inventory WHERE item_id = $1',
        [item.item_id]
      );
      const availStock = parseFloat(stockRes.rows[0]?.current_stock) || 0;

      if (item.quantity > availStock) {
        return res.status(400).json({
          error: `Quantity requested (${item.quantity}) exceeds available stock (${availStock}) for item "${itemName}"`,
        });
      }
    }

    // 4. Calculate Math Waterfall
    const totals = calculateInvoiceTotals(validated);

    await client.query('BEGIN');

    const insertInvoiceQuery = `
      INSERT INTO invoices (
        invoice_number, customer_id, client_address, client_phone, client_email, client_gst,
        invoice_date, due_date, subtotal, discount_type, discount_value,
        tax_type, tax_value, shipping_type, shipping_value, total, notes, terms, payment_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'pending')
      RETURNING *
    `;

    const invValues = [
      validated.invoice_number,
      validated.customer_id,
      validated.client_address,
      validated.client_phone,
      validated.client_email.toLowerCase(),
      validated.client_gst || null,
      validated.invoice_date,
      validated.due_date || null,
      totals.subtotal,
      validated.discount_type || null,
      validated.discount_value || 0,
      validated.tax_type || null,
      validated.tax_value || 0,
      validated.shipping_type || null,
      validated.shipping_value || 0,
      totals.total,
      validated.notes || null,
      validated.terms || null,
    ];

    const { rows: insertedInv } = await client.query(insertInvoiceQuery, invValues);
    const invoiceId = insertedInv[0].id;

    // Insert Invoice Items
    for (const item of totals.items) {
      const insertItemQuery = `
        INSERT INTO invoice_items (
          invoice_id, item_id, quantity, rate, discount_type, discount_value, amount, hsn_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `;
      await client.query(insertItemQuery, [
        invoiceId,
        item.item_id,
        item.quantity,
        item.rate,
        item.discount_type || null,
        item.discount_value || 0,
        item.amount,
        item.hsn_code || null,
      ]);
    }

    await client.query('COMMIT');
    res.status(201).json(insertedInv[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error creating invoice:', error);
    res.status(500).json({ error: 'Failed to create invoice' });
  } finally {
    client.release();
  }
});

// PUT /api/invoices/:id - Update invoice (only if payment_status is 'pending')
router.put('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const validated = invoiceSchema.parse(req.body);

    // 1. Check existing invoice & payment status
    const currentInv = await client.query('SELECT payment_status FROM invoices WHERE id = $1', [id]);
    if (currentInv.rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    if (currentInv.rows[0].payment_status === 'paid') {
      return res.status(409).json({ error: 'Paid invoices are locked and cannot be edited' });
    }

    // 2. Check Invoice Number Uniqueness excluding current ID
    const dupCheck = await client.query('SELECT id FROM invoices WHERE invoice_number = $1 AND id != $2', [validated.invoice_number, id]);
    if (dupCheck.rows.length > 0) {
      return res.status(409).json({ error: `Invoice number "${validated.invoice_number}" already exists` });
    }

    // 3. Check finished_good stock ceiling
    for (const item of validated.items) {
      const itemCheck = await client.query('SELECT name, category, is_active FROM items WHERE id = $1', [item.item_id]);
      if (itemCheck.rows.length === 0 || !itemCheck.rows[0].is_active || itemCheck.rows[0].category !== 'finished_good') {
        return res.status(400).json({ error: `Item ID ${item.item_id} is not an active finished good item` });
      }

      const itemName = itemCheck.rows[0].name;
      const stockRes = await client.query(
        'SELECT COALESCE(SUM(quantity), 0)::float AS current_stock FROM processed_inventory WHERE item_id = $1',
        [item.item_id]
      );
      const availStock = parseFloat(stockRes.rows[0]?.current_stock) || 0;

      if (item.quantity > availStock) {
        return res.status(400).json({
          error: `Quantity requested (${item.quantity}) exceeds available stock (${availStock}) for item "${itemName}"`,
        });
      }
    }

    // 4. Calculate Math Waterfall
    const totals = calculateInvoiceTotals(validated);

    await client.query('BEGIN');

    const updateInvoiceQuery = `
      UPDATE invoices SET
        invoice_number = $1, customer_id = $2, client_address = $3, client_phone = $4, client_email = $5, client_gst = $6,
        invoice_date = $7, due_date = $8, subtotal = $9, discount_type = $10, discount_value = $11,
        tax_type = $12, tax_value = $13, shipping_type = $14, shipping_value = $15, total = $16, notes = $17, terms = $18, updated_at = now()
      WHERE id = $19 AND payment_status = 'pending'
      RETURNING *
    `;

    const invValues = [
      validated.invoice_number,
      validated.customer_id,
      validated.client_address,
      validated.client_phone,
      validated.client_email.toLowerCase(),
      validated.client_gst || null,
      validated.invoice_date,
      validated.due_date || null,
      totals.subtotal,
      validated.discount_type || null,
      validated.discount_value || 0,
      validated.tax_type || null,
      validated.tax_value || 0,
      validated.shipping_type || null,
      validated.shipping_value || 0,
      totals.total,
      validated.notes || null,
      validated.terms || null,
      id,
    ];

    const { rows: updatedInv } = await client.query(updateInvoiceQuery, invValues);

    // Delete existing line items and re-insert new ones
    await client.query('DELETE FROM invoice_items WHERE invoice_id = $1', [id]);

    for (const item of totals.items) {
      const insertItemQuery = `
        INSERT INTO invoice_items (
          invoice_id, item_id, quantity, rate, discount_type, discount_value, amount, hsn_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `;
      await client.query(insertItemQuery, [
        id,
        item.item_id,
        item.quantity,
        item.rate,
        item.discount_type || null,
        item.discount_value || 0,
        item.amount,
        item.hsn_code || null,
      ]);
    }

    await client.query('COMMIT');
    res.json(updatedInv[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error updating invoice:', error);
    res.status(500).json({ error: 'Failed to update invoice' });
  } finally {
    client.release();
  }
});

// PUT /api/invoices/:id/mark-paid - Mark invoice as Paid
router.put('/:id/mark-paid', async (req, res) => {
  try {
    const { id } = req.params;

    const updateQuery = `
      UPDATE invoices
      SET payment_status = 'paid', updated_at = now()
      WHERE id = $1
      RETURNING *
    `;

    const { rows } = await pool.query(updateQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.json({ message: `Invoice #${rows[0].invoice_number} marked as paid`, invoice: rows[0] });
  } catch (error) {
    console.error('Error marking invoice as paid:', error);
    res.status(500).json({ error: 'Failed to mark invoice as paid' });
  }
});

// DELETE /api/invoices/:id - Delete invoice (only if payment_status is 'pending')
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const checkRes = await pool.query('SELECT payment_status, invoice_number FROM invoices WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    if (checkRes.rows[0].payment_status === 'paid') {
      return res.status(409).json({ error: 'Paid invoices are locked and cannot be deleted' });
    }

    const deleteQuery = `DELETE FROM invoices WHERE id = $1 RETURNING invoice_number`;
    const { rows } = await pool.query(deleteQuery, [id]);

    res.json({ message: `Invoice #${rows[0].invoice_number} deleted successfully`, id: parseInt(id) });
  } catch (error) {
    console.error('Error deleting invoice:', error);
    res.status(500).json({ error: 'Failed to delete invoice' });
  }
});

// GET /api/invoices/:id/pdf - Stream Puppeteer PDF
router.get('/:id/pdf', async (req, res) => {
  let browser = null;
  try {
    const { id } = req.params;

    // Fetch invoice & items
    const invRes = await pool.query(`
      SELECT inv.*, c.name AS customer_name
      FROM invoices inv
      JOIN customers c ON inv.customer_id = c.id
      WHERE inv.id = $1
    `, [id]);

    if (invRes.rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const invoice = invRes.rows[0];

    const itemsRes = await pool.query(`
      SELECT ii.*, i.name AS item_name, i.item_code, i.unit
      FROM invoice_items ii
      JOIN items i ON ii.item_id = i.id
      WHERE ii.invoice_id = $1
      ORDER BY ii.id ASC
    `, [id]);

    const items = itemsRes.rows;
    const companyDetails = await getCompanyDetailsFromDb();
    const htmlContent = generateInvoiceHtml(invoice, items, companyDetails);

    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
      printBackground: true,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Invoice-${invoice.invoice_number}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ error: 'Failed to generate PDF invoice' });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
});

export default router;
