import express from 'express';
import pool from './db.js';
import { z } from 'zod';
import { isUsedInProcessing } from './processingService.js';

const router = express.Router();

// Validation schema for manual stock entry
const manualStockSchema = z.object({
  item_id: z.coerce.number({ invalid_type_error: 'Item selection is required' }).int().positive('Please select a valid item'),
  supplier_id: z.coerce.number({ invalid_type_error: 'Supplier selection is required' }).int().positive('Please select a valid supplier'),
  quantity: z.coerce.number({ invalid_type_error: 'Quantity must be a number' }).positive('Quantity must be greater than 0'),
  received_date: z.string().trim().optional(),
});

// GET /api/raw-inventory/summary - Summary card metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        (SELECT COUNT(*)::int FROM items WHERE category = 'raw_material' AND is_active = true) AS total_raw_materials,
        (SELECT COUNT(*)::int FROM raw_inventory WHERE source = 'purchase') AS total_purchased_entries,
        (SELECT COUNT(*)::int FROM raw_inventory WHERE source = 'manual') AS total_manual_entries
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || { total_raw_materials: 0, total_purchased_entries: 0, total_manual_entries: 0 });
  } catch (error) {
    console.error('Error fetching raw inventory summary:', error);
    res.status(500).json({ error: 'Failed to fetch raw inventory summary' });
  }
});

// GET /api/raw-inventory/available - Returns raw inventory rows with computed available_qty > 0
router.get('/available', async (req, res) => {
  try {
    const { item_id, exclude_batch_id } = req.query;
    const params = [];

    let query = `
      SELECT 
        ri.id,
        ri.item_id,
        i.name AS item_name,
        i.unit,
        ri.quantity,
        (ri.quantity - COALESCE(pbi_sum.used_qty, 0))::float AS available_qty,
        ri.source,
        ri.received_date,
        COALESCE(s_direct.name, s_purchase.name, 'N/A') AS supplier_name,
        ri.purchase_id,
        ri.supplier_id
      FROM raw_inventory ri
      JOIN items i ON ri.item_id = i.id
      LEFT JOIN suppliers s_direct ON ri.supplier_id = s_direct.id
      LEFT JOIN purchases p ON ri.purchase_id = p.id
      LEFT JOIN suppliers s_purchase ON p.supplier_id = s_purchase.id
      LEFT JOIN (
        SELECT raw_inventory_id, SUM(quantity_used) AS used_qty
        FROM processing_batch_inputs
    `;

    if (exclude_batch_id) {
      params.push(exclude_batch_id);
      query += ` WHERE batch_id != $1`;
    }

    query += `
        GROUP BY raw_inventory_id
      ) pbi_sum ON ri.id = pbi_sum.raw_inventory_id
      WHERE (ri.quantity - COALESCE(pbi_sum.used_qty, 0)) > 0
    `;

    if (item_id) {
      params.push(item_id);
      query += ` AND ri.item_id = $${params.length}`;
    }

    query += ` ORDER BY ri.id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching available raw inventory:', error);
    res.status(500).json({ error: 'Failed to fetch available raw inventory' });
  }
});

// GET /api/raw-inventory - List raw inventory with resolved supplier name, search, and available_qty
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        ri.id,
        ri.item_id,
        i.name AS item_name,
        i.unit,
        ri.quantity,
        (ri.quantity - COALESCE(pbi_sum.used_qty, 0))::float AS available_qty,
        (COALESCE(pbi_sum.used_qty, 0) > 0) AS is_used_in_processing,
        ri.source,
        ri.received_date,
        COALESCE(s_direct.name, s_purchase.name, 'N/A') AS supplier_name,
        ri.purchase_id,
        ri.supplier_id,
        ri.created_at
      FROM raw_inventory ri
      JOIN items i ON ri.item_id = i.id
      LEFT JOIN suppliers s_direct ON ri.supplier_id = s_direct.id
      LEFT JOIN purchases p ON ri.purchase_id = p.id
      LEFT JOIN suppliers s_purchase ON p.supplier_id = s_purchase.id
      LEFT JOIN (
        SELECT raw_inventory_id, SUM(quantity_used) AS used_qty
        FROM processing_batch_inputs
        GROUP BY raw_inventory_id
      ) pbi_sum ON ri.id = pbi_sum.raw_inventory_id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        i.name ILIKE $1 OR 
        ri.source::text ILIKE $1 OR 
        COALESCE(s_direct.name, s_purchase.name, '') ILIKE $1
      )`;
    }

    query += ` ORDER BY ri.id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching raw inventory:', error);
    res.status(500).json({ error: 'Failed to fetch raw inventory' });
  }
});

// POST /api/raw-inventory/manual - Add Stock Manually
router.post('/manual', async (req, res) => {
  try {
    const validatedData = manualStockSchema.parse(req.body);
    const { item_id, supplier_id, quantity, received_date } = validatedData;

    // Validate item exists and belongs to category = 'raw_material' AND is_active = true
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

    const recDate = received_date && received_date.trim() !== '' ? received_date : new Date().toISOString().split('T')[0];

    const insertQuery = `
      INSERT INTO raw_inventory (item_id, supplier_id, purchase_id, quantity, source, received_date)
      VALUES ($1, $2, NULL, $3, 'manual', $4)
      RETURNING id, item_id, supplier_id, purchase_id, quantity, source, received_date, created_at
    `;

    const { rows } = await pool.query(insertQuery, [item_id, supplier_id, quantity, recDate]);
    const newEntry = rows[0];

    res.status(201).json({
      ...newEntry,
      item_name: itemCheck.rows[0].name,
      unit: itemCheck.rows[0].unit,
      supplier_name: supplierCheck.rows[0].name,
      available_qty: parseFloat(newEntry.quantity),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error adding manual raw stock:', error);
    res.status(500).json({ error: 'Failed to add manual raw stock' });
  }
});

// DELETE /api/raw-inventory/:id - Delete manual stock entry
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Check entry existence
    const selectQuery = `SELECT id, source, item_id FROM raw_inventory WHERE id = $1`;
    const { rows } = await pool.query(selectQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Stock entry not found' });
    }

    const entry = rows[0];

    // Rejects purchase-sourced rows with 403 Forbidden
    if (entry.source === 'purchase') {
      return res.status(403).json({ error: 'Purchase-sourced stock entries cannot be deleted' });
    }

    // Isolated check if used in processing
    const inUse = await isUsedInProcessing(entry.id);
    if (inUse) {
      return res.status(409).json({ error: 'This stock has already been used in Processing and cannot be deleted' });
    }

    // Delete row
    await pool.query(`DELETE FROM raw_inventory WHERE id = $1`, [id]);

    res.json({ message: 'Manual stock entry deleted successfully', id: parseInt(id) });
  } catch (error) {
    console.error('Error deleting raw inventory entry:', error);
    res.status(500).json({ error: 'Failed to delete raw inventory entry' });
  }
});

export default router;
