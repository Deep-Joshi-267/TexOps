import express from 'express';
import puppeteer from 'puppeteer';
import pool from './db.js';
import { generateQuotationHtml } from './utils/quotationPdfTemplate.js';
import { getCompanyDetailsFromDb } from './config/companyDetails.js';

const router = express.Router();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Helper to calculate line item amount
 */
function calculateLineAmount(quantity, rate, discountType, discountValue) {
  const qty = Number(quantity) || 0;
  const r = Number(rate) || 0;
  const gross = qty * r;
  const discVal = Number(discountValue) || 0;
  let discAmt = 0;
  if (discountType === 'percent') {
    discAmt = (gross * discVal) / 100;
  } else if (discountType === 'flat') {
    discAmt = discVal;
  }
  return Math.max(0, gross - discAmt);
}

/**
 * Helper to calculate waterfall total
 */
function calculateWaterfallTotal(subtotal, discountType, discountValue, taxType, taxValue, shippingType, shippingValue) {
  const sub = Number(subtotal) || 0;
  const discVal = Number(discountValue) || 0;
  let discAmt = 0;
  if (discountType === 'percent') {
    discAmt = (sub * discVal) / 100;
  } else if (discountType === 'flat') {
    discAmt = discVal;
  }
  const discountedSubtotal = Math.max(0, sub - discAmt);

  const taxVal = Number(taxValue) || 0;
  let taxAmt = 0;
  if (taxType === 'percent') {
    taxAmt = (discountedSubtotal * taxVal) / 100;
  } else if (taxType === 'flat') {
    taxAmt = taxVal;
  }

  const shipVal = Number(shippingValue) || 0;
  let shipAmt = 0;
  if (shippingType === 'percent') {
    shipAmt = (discountedSubtotal * shipVal) / 100;
  } else if (shippingType === 'flat') {
    shipAmt = shipVal;
  }

  return {
    subtotal: sub,
    discountAmount: discAmt,
    discountedSubtotal,
    taxAmount: taxAmt,
    shippingAmount: shipAmt,
    total: discountedSubtotal + taxAmt + shipAmt,
  };
}

/**
 * GET /api/quotations/summary
 * Summary metrics: total_quotations, pending, approved
 */
router.get('/summary', async (req, res) => {
  try {
    const query = `
      SELECT 
        COUNT(*)::int AS total_quotations,
        COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS pending,
        COUNT(CASE WHEN status = 'approved' THEN 1 END)::int AS approved
      FROM quotations;
    `;
    const result = await pool.query(query);
    const summary = result.rows[0] || { total_quotations: 0, pending: 0, approved: 0 };
    res.json(summary);
  } catch (err) {
    console.error('Error fetching quotation summary:', err);
    res.status(500).json({ error: 'Failed to fetch quotation summary' });
  }
});

/**
 * GET /api/quotations
 * List quotations with search filter
 */
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        q.id,
        q.quotation_number,
        q.customer_id,
        c.name AS customer_name,
        q.client_address,
        q.client_phone,
        q.client_email,
        q.client_gst,
        q.quotation_date,
        q.valid_till,
        q.subtotal,
        q.discount_type,
        q.discount_value,
        q.tax_type,
        q.tax_value,
        q.shipping_type,
        q.shipping_value,
        q.total,
        q.status,
        q.created_at,
        q.updated_at
      FROM quotations q
      LEFT JOIN customers c ON q.customer_id = c.id
    `;
    const values = [];

    if (search && search.trim() !== '') {
      query += `
        WHERE (
          q.quotation_number ILIKE $1 
          OR c.name ILIKE $1 
          OR q.status::text ILIKE $1
        )
      `;
      values.push(`%${search.trim()}%`);
    }

    query += ` ORDER BY q.id DESC;`;

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching quotations list:', err);
    res.status(500).json({ error: 'Failed to fetch quotations' });
  }
});

/**
 * GET /api/quotations/:id
 * Single quotation details + items
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const qResult = await pool.query(
      `
      SELECT 
        q.*,
        c.name AS customer_name,
        c.phone AS customer_phone_on_file,
        c.email AS customer_email_on_file,
        c.gst_number AS customer_gst_on_file
      FROM quotations q
      LEFT JOIN customers c ON q.customer_id = c.id
      WHERE q.id = $1;
      `,
      [id]
    );

    if (qResult.rows.length === 0) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    const quotation = qResult.rows[0];

    const itemsResult = await pool.query(
      `
      SELECT 
        qi.*,
        i.name AS item_name,
        i.item_code,
        i.unit
      FROM quotation_items qi
      JOIN items i ON qi.item_id = i.id
      WHERE qi.quotation_id = $1
      ORDER BY qi.id ASC;
      `,
      [id]
    );

    quotation.items = itemsResult.rows;
    res.json(quotation);
  } catch (err) {
    console.error('Error fetching quotation details:', err);
    res.status(500).json({ error: 'Failed to fetch quotation details' });
  }
});

/**
 * POST /api/quotations
 * Create new quotation
 */
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      quotation_number,
      customer_id,
      client_address,
      client_phone,
      client_email,
      client_gst,
      quotation_date,
      valid_till,
      items,
      discount_type,
      discount_value,
      tax_type,
      tax_value,
      shipping_type,
      shipping_value,
      notes,
      terms,
    } = req.body;

    // Validation
    if (!quotation_number || !quotation_number.trim()) {
      return res.status(400).json({ error: 'Quotation Number is required' });
    }
    if (!customer_id) {
      return res.status(400).json({ error: 'Customer is required' });
    }
    if (!client_address || !client_address.trim()) {
      return res.status(400).json({ error: 'Client Address is required' });
    }
    if (!client_email || !client_email.trim() || !emailRegex.test(client_email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'At least one line item is required' });
    }

    await client.query('BEGIN');

    // Check duplicate quotation_number
    const dupCheck = await client.query(
      'SELECT id FROM quotations WHERE LOWER(quotation_number) = LOWER($1)',
      [quotation_number.trim()]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'This quotation number already exists' });
    }

    // Check customer active
    const custCheck = await client.query(
      'SELECT id FROM customers WHERE id = $1 AND is_active = true',
      [customer_id]
    );
    if (custCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Selected customer is invalid or inactive' });
    }

    // Process line items & stock ceiling check
    let lineSubtotal = 0;
    const validatedItems = [];

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const itemId = Number(item.item_id);
      const qty = Number(item.quantity);
      const rate = Number(item.rate);

      if (!itemId || isNaN(qty) || qty <= 0 || isNaN(rate) || rate < 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Invalid details for line item #${idx + 1}` });
      }

      // Check item active & category finished_good
      const itemCheck = await client.query(
        'SELECT name, unit FROM items WHERE id = $1 AND category = \'finished_good\' AND is_active = true',
        [itemId]
      );
      if (itemCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Item #${idx + 1} is invalid or inactive` });
      }

      // Stock ceiling check against Processed Inventory
      const stockRes = await client.query(
        'SELECT COALESCE(SUM(quantity), 0)::numeric AS current_stock FROM processed_inventory WHERE item_id = $1',
        [itemId]
      );
      const availStock = Number(stockRes.rows[0].current_stock) || 0;
      if (qty > availStock) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: `Quantity for "${itemCheck.rows[0].name}" (${qty} ${itemCheck.rows[0].unit}) exceeds available Processed Inventory stock (${availStock} ${itemCheck.rows[0].unit})`,
        });
      }

      const discType = item.discount_type || 'percent';
      const discVal = Number(item.discount_value) || 0;
      const lineAmt = calculateLineAmount(qty, rate, discType, discVal);

      lineSubtotal += lineAmt;
      validatedItems.push({
        item_id: itemId,
        quantity: qty,
        rate,
        discount_type: discType,
        discount_value: discVal,
        amount: lineAmt,
        hsn_code: item.hsn_code ? String(item.hsn_code).trim() : null,
      });
    }

    // Calculate waterfall total
    const totals = calculateWaterfallTotal(
      lineSubtotal,
      discount_type,
      discount_value,
      tax_type,
      tax_value,
      shipping_type,
      shipping_value
    );

    // Insert quotation
    const insertQQuery = `
      INSERT INTO quotations (
        quotation_number, customer_id, client_address, client_phone, client_email, client_gst,
        quotation_date, valid_till, subtotal, discount_type, discount_value,
        tax_type, tax_value, shipping_type, shipping_value, total, notes, terms, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'pending')
      RETURNING *;
    `;

    const qValues = [
      quotation_number.trim(),
      customer_id,
      client_address.trim(),
      client_phone.trim(),
      client_email.trim().toLowerCase(),
      client_gst ? client_gst.trim() : null,
      quotation_date || new Date().toISOString().split('T')[0],
      valid_till || null,
      totals.subtotal,
      discount_type || null,
      Number(discount_value) || 0,
      tax_type || null,
      Number(tax_value) || 0,
      shipping_type || null,
      Number(shipping_value) || 0,
      totals.total,
      notes ? notes.trim() : null,
      terms ? terms.trim() : null,
    ];

    const newQuotationRes = await client.query(insertQQuery, qValues);
    const newQuotation = newQuotationRes.rows[0];

    // Insert quotation items
    for (const vItem of validatedItems) {
      await client.query(
        `
        INSERT INTO quotation_items (
          quotation_id, item_id, quantity, rate, discount_type, discount_value, amount, hsn_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
        `,
        [
          newQuotation.id,
          vItem.item_id,
          vItem.quantity,
          vItem.rate,
          vItem.discount_type,
          vItem.discount_value,
          vItem.amount,
          vItem.hsn_code,
        ]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(newQuotation);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating quotation:', err);
    res.status(500).json({ error: 'Failed to create quotation' });
  } finally {
    client.release();
  }
});

/**
 * PUT /api/quotations/:id
 * Update existing quotation (allowed only if pending)
 */
router.put('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const {
      quotation_number,
      customer_id,
      client_address,
      client_phone,
      client_email,
      client_gst,
      quotation_date,
      valid_till,
      items,
      discount_type,
      discount_value,
      tax_type,
      tax_value,
      shipping_type,
      shipping_value,
      notes,
      terms,
    } = req.body;

    await client.query('BEGIN');

    // Fetch current quotation
    const currRes = await client.query('SELECT * FROM quotations WHERE id = $1', [id]);
    if (currRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Quotation not found' });
    }

    const currentQuotation = currRes.rows[0];
    if (currentQuotation.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Approved quotations are locked and cannot be edited' });
    }

    // Check duplicate quotation_number
    if (quotation_number) {
      const dupCheck = await client.query(
        'SELECT id FROM quotations WHERE LOWER(quotation_number) = LOWER($1) AND id != $2',
        [quotation_number.trim(), id]
      );
      if (dupCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'This quotation number already exists' });
      }
    }

    // Process line items
    let lineSubtotal = 0;
    const validatedItems = [];

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const itemId = Number(item.item_id);
      const qty = Number(item.quantity);
      const rate = Number(item.rate);

      if (!itemId || isNaN(qty) || qty <= 0 || isNaN(rate) || rate < 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Invalid details for line item #${idx + 1}` });
      }

      // Check item active
      const itemCheck = await client.query(
        'SELECT name, unit FROM items WHERE id = $1 AND category = \'finished_good\' AND is_active = true',
        [itemId]
      );
      if (itemCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Item #${idx + 1} is invalid or inactive` });
      }

      // Stock ceiling check
      const stockRes = await client.query(
        'SELECT COALESCE(SUM(quantity), 0)::numeric AS current_stock FROM processed_inventory WHERE item_id = $1',
        [itemId]
      );
      const availStock = Number(stockRes.rows[0].current_stock) || 0;
      if (qty > availStock) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: `Quantity for "${itemCheck.rows[0].name}" (${qty} ${itemCheck.rows[0].unit}) exceeds available Processed Inventory stock (${availStock} ${itemCheck.rows[0].unit})`,
        });
      }

      const discType = item.discount_type || 'percent';
      const discVal = Number(item.discount_value) || 0;
      const lineAmt = calculateLineAmount(qty, rate, discType, discVal);

      lineSubtotal += lineAmt;
      validatedItems.push({
        item_id: itemId,
        quantity: qty,
        rate,
        discount_type: discType,
        discount_value: discVal,
        amount: lineAmt,
        hsn_code: item.hsn_code ? String(item.hsn_code).trim() : null,
      });
    }

    const totals = calculateWaterfallTotal(
      lineSubtotal,
      discount_type,
      discount_value,
      tax_type,
      tax_value,
      shipping_type,
      shipping_value
    );

    // Update quotation
    const updateQQuery = `
      UPDATE quotations SET
        quotation_number = $1,
        customer_id = $2,
        client_address = $3,
        client_phone = $4,
        client_email = $5,
        client_gst = $6,
        quotation_date = $7,
        valid_till = $8,
        subtotal = $9,
        discount_type = $10,
        discount_value = $11,
        tax_type = $12,
        tax_value = $13,
        shipping_type = $14,
        shipping_value = $15,
        total = $16,
        notes = $17,
        terms = $18,
        updated_at = now()
      WHERE id = $19
      RETURNING *;
    `;

    const qValues = [
      quotation_number.trim(),
      customer_id,
      client_address.trim(),
      client_phone.trim(),
      client_email.trim().toLowerCase(),
      client_gst ? client_gst.trim() : null,
      quotation_date,
      valid_till || null,
      totals.subtotal,
      discount_type || null,
      Number(discount_value) || 0,
      tax_type || null,
      Number(tax_value) || 0,
      shipping_type || null,
      Number(shipping_value) || 0,
      totals.total,
      notes ? notes.trim() : null,
      terms ? terms.trim() : null,
      id,
    ];

    const updatedRes = await client.query(updateQQuery, qValues);

    // Delete old items & insert new items
    await client.query('DELETE FROM quotation_items WHERE quotation_id = $1', [id]);

    for (const vItem of validatedItems) {
      await client.query(
        `
        INSERT INTO quotation_items (
          quotation_id, item_id, quantity, rate, discount_type, discount_value, amount, hsn_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
        `,
        [
          id,
          vItem.item_id,
          vItem.quantity,
          vItem.rate,
          vItem.discount_type,
          vItem.discount_value,
          vItem.amount,
          vItem.hsn_code,
        ]
      );
    }

    await client.query('COMMIT');
    res.json(updatedRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error updating quotation:', err);
    res.status(500).json({ error: 'Failed to update quotation' });
  } finally {
    client.release();
  }
});

/**
 * PUT /api/quotations/:id/mark-approved
 * Mark quotation as approved
 */
router.put('/:id/mark-approved', async (req, res) => {
  try {
    const { id } = req.params;
    const qRes = await pool.query('SELECT status FROM quotations WHERE id = $1', [id]);
    if (qRes.rows.length === 0) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (qRes.rows[0].status === 'approved') {
      return res.status(400).json({ error: 'Quotation is already approved' });
    }

    const updateRes = await pool.query(
      `UPDATE quotations SET status = 'approved', updated_at = now() WHERE id = $1 RETURNING *;`,
      [id]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    console.error('Error marking quotation as approved:', err);
    res.status(500).json({ error: 'Failed to mark quotation as approved' });
  }
});

/**
 * DELETE /api/quotations/:id
 * Delete quotation (only if pending)
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const qRes = await pool.query('SELECT status FROM quotations WHERE id = $1', [id]);
    if (qRes.rows.length === 0) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (qRes.rows[0].status !== 'pending') {
      return res.status(409).json({ error: 'Approved quotations are locked and cannot be deleted' });
    }

    await pool.query('DELETE FROM quotations WHERE id = $1', [id]);
    res.json({ message: 'Quotation deleted successfully' });
  } catch (err) {
    console.error('Error deleting quotation:', err);
    res.status(500).json({ error: 'Failed to delete quotation' });
  }
});

/**
 * GET /api/quotations/:id/pdf
 * Stream Puppeteer PDF
 */
router.get('/:id/pdf', async (req, res) => {
  let browser;
  try {
    const { id } = req.params;

    const qResult = await pool.query(
      `
      SELECT 
        q.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.email AS customer_email
      FROM quotations q
      JOIN customers c ON q.customer_id = c.id
      WHERE q.id = $1;
      `,
      [id]
    );

    if (qResult.rows.length === 0) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    const quotation = qResult.rows[0];

    const itemsResult = await pool.query(
      `
      SELECT 
        qi.*,
        i.name AS item_name,
        i.item_code,
        i.unit
      FROM quotation_items qi
      JOIN items i ON qi.item_id = i.id
      WHERE qi.quotation_id = $1
      ORDER BY qi.id ASC;
      `,
      [id]
    );

    const companyDetails = await getCompanyDetailsFromDb();
    const htmlContent = generateQuotationHtml(quotation, itemsResult.rows, companyDetails);

    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="Quotation_${quotation.quotation_number}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Error generating Quotation PDF:', err);
    res.status(500).json({ error: 'Failed to generate Quotation PDF' });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
});

export default router;
