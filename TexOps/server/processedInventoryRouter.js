import express from 'express';
import pool from './db.js';
import { z } from 'zod';

const router = express.Router();

// Validation schema for manual processed item
const manualProcessedItemSchema = z.object({
  item_id: z.coerce.number({ invalid_type_error: 'Output item selection is required' }).int().positive('Please select a valid output item'),
  quantity: z.coerce.number({ invalid_type_error: 'Quantity must be a number' }).positive('Quantity must be greater than 0'),
  received_date: z.string().trim().optional(),
});

// GET /api/processed-inventory/summary - Summary card metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        (SELECT COUNT(*)::int FROM processed_inventory) AS total_processed_inventory,
        (SELECT COUNT(*)::int FROM processed_inventory WHERE source = 'processing') AS total_from_processing,
        (SELECT COUNT(*)::int FROM processed_inventory WHERE source = 'manual') AS total_manual_entries
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || {
      total_processed_inventory: 0,
      total_from_processing: 0,
      total_manual_entries: 0,
    });
  } catch (error) {
    console.error('Error fetching processed inventory summary:', error);
    res.status(500).json({ error: 'Failed to fetch processed inventory summary' });
  }
});

// GET /api/processed-inventory - List processed inventory with joined item name, unit, linked batch, and search
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        pi.id,
        pi.pi_code,
        pi.item_id,
        i.name AS item_name,
        i.unit,
        pi.batch_id,
        pb.batch_no,
        pi.quantity,
        pi.source,
        pi.received_date,
        pi.created_at
      FROM processed_inventory pi
      JOIN items i ON pi.item_id = i.id
      LEFT JOIN processing_batches pb ON pi.batch_id = pb.id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        pi.pi_code ILIKE $1 OR 
        i.name ILIKE $1 OR 
        pi.source::text ILIKE $1
      )`;
    }

    query += ` ORDER BY pi.id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching processed inventory:', error);
    res.status(500).json({ error: 'Failed to fetch processed inventory' });
  }
});

// POST /api/processed-inventory/manual - Add Processed Item Manually
router.post('/manual', async (req, res) => {
  try {
    const validatedData = manualProcessedItemSchema.parse(req.body);
    const { item_id, quantity, received_date } = validatedData;

    // Validate item exists, category = 'finished_good', AND is_active = true
    const itemCheck = await pool.query(
      `SELECT id, name, category, unit FROM items WHERE id = $1 AND is_active = true`,
      [item_id]
    );

    if (itemCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive finished good item selected' });
    }

    if (itemCheck.rows[0].category !== 'finished_good') {
      return res.status(400).json({ error: 'Selected item must be a finished good' });
    }

    const recDate = received_date && received_date.trim() !== '' ? received_date : new Date().toISOString().split('T')[0];

    const insertQuery = `
      INSERT INTO processed_inventory (item_id, batch_id, quantity, source, received_date)
      VALUES ($1, NULL, $2, 'manual', $3)
      RETURNING id, pi_code, item_id, batch_id, quantity, source, received_date, created_at
    `;

    const { rows } = await pool.query(insertQuery, [item_id, quantity, recDate]);
    const newEntry = rows[0];

    res.status(201).json({
      ...newEntry,
      item_name: itemCheck.rows[0].name,
      unit: itemCheck.rows[0].unit,
      batch_no: null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error adding manual processed item:', error);
    res.status(500).json({ error: 'Failed to add manual processed item' });
  }
});

// DELETE /api/processed-inventory/:id - Delete manual processed inventory entry
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Check entry existence
    const selectQuery = `SELECT id, source FROM processed_inventory WHERE id = $1`;
    const { rows } = await pool.query(selectQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Processed inventory entry not found' });
    }

    const entry = rows[0];

    // Rejects processing-sourced rows with 403 Forbidden
    if (entry.source === 'processing') {
      return res.status(403).json({ error: 'Processing-sourced stock entries cannot be deleted' });
    }

    // Delete row
    await pool.query(`DELETE FROM processed_inventory WHERE id = $1 AND source = 'manual'`, [id]);

    res.json({ message: 'Manual stock entry deleted successfully', id: parseInt(id) });
  } catch (error) {
    console.error('Error deleting processed inventory entry:', error);
    res.status(500).json({ error: 'Failed to delete processed inventory entry' });
  }
});

export default router;
