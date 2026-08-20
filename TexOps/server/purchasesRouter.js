import express from 'express';
import pool from './db.js';
import { z } from 'zod';

const router = express.Router();

// Validation schema for Purchase
const purchaseSchema = z.object({
  item_id: z.coerce.number({ invalid_type_error: 'Item selection is required' }).int().positive('Please select a valid raw material item'),
  supplier_id: z.coerce.number({ invalid_type_error: 'Supplier selection is required' }).int().positive('Please select a valid supplier'),
  quantity: z.coerce.number({ invalid_type_error: 'Quantity must be a number' }).positive('Quantity must be greater than 0'),
  unit_cost: z.coerce.number({ invalid_type_error: 'Unit cost must be a number' }).min(0, 'Unit cost must be greater than or equal to 0'),
  order_date: z.string().trim().optional(),
});

// Validation schema for Receive action
const receiveSchema = z.object({
  received_date: z.string().trim().optional(),
});

// GET /api/purchases/summary - Summary metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        (SELECT COUNT(*)::int FROM purchases) AS total_purchases,
        (SELECT COUNT(*)::int FROM purchases WHERE order_date >= date_trunc('month', CURRENT_DATE)) AS purchases_this_month,
        (SELECT COALESCE(SUM(total_price), 0)::float FROM purchases WHERE order_date >= date_trunc('month', CURRENT_DATE)) AS value_this_month,
        (SELECT COUNT(*)::int FROM purchases WHERE order_date = CURRENT_DATE) AS purchases_today
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || {
      total_purchases: 0,
      purchases_this_month: 0,
      value_this_month: 0,
      purchases_today: 0,
    });
  } catch (error) {
    console.error('Error fetching purchases summary:', error);
    res.status(500).json({ error: 'Failed to fetch purchases summary' });
  }
});

// GET /api/purchases - List purchases with joined item & supplier names and search
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        p.id,
        p.item_id,
        i.name AS item_name,
        i.unit,
        p.supplier_id,
        s.name AS supplier_name,
        p.quantity,
        p.unit_cost,
        p.total_price,
        p.order_date,
        p.status,
        p.received_date,
        p.created_at,
        p.updated_at
      FROM purchases p
      JOIN items i ON p.item_id = i.id
      JOIN suppliers s ON p.supplier_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        i.name ILIKE $1 OR 
        s.name ILIKE $1
      )`;
    }

    query += ` ORDER BY p.id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({ error: 'Failed to fetch purchases' });
  }
});

// POST /api/purchases - Create purchase order (status is strictly force-set to 'ordered')
router.post('/', async (req, res) => {
  try {
    const validatedData = purchaseSchema.parse(req.body);
    const { item_id, supplier_id, quantity, unit_cost, order_date } = validatedData;

    // Validate item exists and category = 'raw_material' AND is_active = true
    const itemCheck = await pool.query(
      `SELECT id, name, category, unit FROM items WHERE id = $1 AND is_active = true`,
      [item_id]
    );

    if (itemCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive raw material item selected' });
    }

    if (itemCheck.rows[0].category !== 'raw_material') {
      return res.status(400).json({ error: 'Selected item must be a raw material' });
    }

    // Validate supplier exists and is_active = true
    const supplierCheck = await pool.query(
      `SELECT id, name FROM suppliers WHERE id = $1 AND is_active = true`,
      [supplier_id]
    );

    if (supplierCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive supplier selected' });
    }

    const ordDate = order_date && order_date.trim() !== '' ? order_date : new Date().toISOString().split('T')[0];

    const insertQuery = `
      INSERT INTO purchases (item_id, supplier_id, quantity, unit_cost, order_date, status, received_date)
      VALUES ($1, $2, $3, $4, $5, 'ordered', NULL)
      RETURNING id, item_id, supplier_id, quantity, unit_cost, total_price, order_date, status, received_date, created_at, updated_at
    `;

    const { rows } = await pool.query(insertQuery, [
      item_id,
      supplier_id,
      quantity,
      unit_cost,
      ordDate,
    ]);

    const newPurchase = rows[0];

    res.status(201).json({
      ...newPurchase,
      item_name: itemCheck.rows[0].name,
      unit: itemCheck.rows[0].unit,
      supplier_name: supplierCheck.rows[0].name,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error creating purchase:', error);
    res.status(500).json({ error: 'Failed to create purchase order' });
  }
});

// PUT /api/purchases/:id - Update purchase order (Rejects with 409 if status === 'received')
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const validatedData = purchaseSchema.parse(req.body);
    const { item_id, supplier_id, quantity, unit_cost, order_date } = validatedData;

    // Independent server-side guard check
    const statusCheck = await pool.query(`SELECT id, status FROM purchases WHERE id = $1`, [id]);
    if (statusCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Purchase order not found' });
    }

    if (statusCheck.rows[0].status === 'received') {
      return res.status(409).json({ error: 'Received purchase orders cannot be modified' });
    }

    // Validate item exists and category = 'raw_material' AND is_active = true
    const itemCheck = await pool.query(
      `SELECT id, name, category, unit FROM items WHERE id = $1 AND is_active = true`,
      [item_id]
    );

    if (itemCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive raw material item selected' });
    }

    // Validate supplier exists and is_active = true
    const supplierCheck = await pool.query(
      `SELECT id, name FROM suppliers WHERE id = $1 AND is_active = true`,
      [supplier_id]
    );

    if (supplierCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive supplier selected' });
    }

    const ordDate = order_date && order_date.trim() !== '' ? order_date : new Date().toISOString().split('T')[0];

    const updateQuery = `
      UPDATE purchases
      SET item_id = $1, supplier_id = $2, quantity = $3, unit_cost = $4, order_date = $5, updated_at = now()
      WHERE id = $6 AND status = 'ordered'
      RETURNING id, item_id, supplier_id, quantity, unit_cost, total_price, order_date, status, received_date, created_at, updated_at
    `;

    const { rows } = await pool.query(updateQuery, [
      item_id,
      supplier_id,
      quantity,
      unit_cost,
      ordDate,
      id,
    ]);

    if (rows.length === 0) {
      return res.status(409).json({ error: 'Received purchase orders cannot be modified' });
    }

    res.json({
      ...rows[0],
      item_name: itemCheck.rows[0].name,
      unit: itemCheck.rows[0].unit,
      supplier_name: supplierCheck.rows[0].name,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error updating purchase:', error);
    res.status(500).json({ error: 'Failed to update purchase order' });
  }
});

// PUT /api/purchases/:id/receive - Mark Received action with Atomic Database Transaction
router.put('/:id/receive', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const validatedData = receiveSchema.parse(req.body || {});
    const recDate = validatedData.received_date && validatedData.received_date.trim() !== ''
      ? validatedData.received_date
      : new Date().toISOString().split('T')[0];

    // Independent server-side check
    const selectRes = await client.query(
      `SELECT id, item_id, supplier_id, quantity, status FROM purchases WHERE id = $1`,
      [id]
    );

    if (selectRes.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: 'Purchase order not found' });
    }

    const purchase = selectRes.rows[0];

    if (purchase.status === 'received') {
      client.release();
      return res.status(409).json({ error: 'Purchase order is already marked as received' });
    }

    // Begin Atomic DB Transaction
    await client.query('BEGIN');

    // 1. Update purchase status and received_date
    const updateRes = await client.query(
      `
        UPDATE purchases
        SET status = 'received', received_date = $1, updated_at = now()
        WHERE id = $2 AND status = 'ordered'
        RETURNING id, item_id, supplier_id, quantity, unit_cost, total_price, order_date, status, received_date, created_at, updated_at
      `,
      [recDate, id]
    );

    if (updateRes.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(409).json({ error: 'Purchase order is already marked as received' });
    }

    // 2. Insert corresponding stock entry into raw_inventory
    const rawInvInsertQuery = `
      INSERT INTO raw_inventory (item_id, purchase_id, supplier_id, quantity, source, received_date)
      VALUES ($1, $2, NULL, $3, 'purchase', $4)
    `;

    await client.query(rawInvInsertQuery, [
      purchase.item_id,
      purchase.id,
      purchase.quantity,
      recDate,
    ]);

    // Commit Transaction
    await client.query('COMMIT');
    client.release();

    res.json({
      message: 'Purchase marked as received and raw inventory updated successfully',
      purchase: updateRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error marking purchase as received:', error);
    res.status(500).json({ error: 'Failed to mark purchase as received' });
  }
});

// DELETE /api/purchases/:id - Hard delete purchase order (Rejects with 409 if status === 'received')
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Independent server-side check
    const statusCheck = await pool.query(`SELECT id, status FROM purchases WHERE id = $1`, [id]);

    if (statusCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Purchase order not found' });
    }

    if (statusCheck.rows[0].status === 'received') {
      return res.status(409).json({ error: 'Received purchase orders cannot be deleted' });
    }

    const deleteRes = await pool.query(`DELETE FROM purchases WHERE id = $1 AND status = 'ordered' RETURNING id`, [id]);

    if (deleteRes.rows.length === 0) {
      return res.status(409).json({ error: 'Received purchase orders cannot be deleted' });
    }

    res.json({ message: 'Purchase order deleted successfully', id: parseInt(id) });
  } catch (error) {
    console.error('Error deleting purchase order:', error);
    res.status(500).json({ error: 'Failed to delete purchase order' });
  }
});

export default router;
