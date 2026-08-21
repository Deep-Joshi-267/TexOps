import express from 'express';
import pool from './db.js';
import { z } from 'zod';

const router = express.Router();

// Validation Schemas
const materialInputSchema = z.object({
  raw_inventory_id: z.coerce.number().int().positive('Raw inventory selection is required'),
  quantity_used: z.coerce.number().positive('Quantity used must be greater than 0'),
});

const batchSchema = z.object({
  output_item_id: z.coerce.number({ invalid_type_error: 'Output item is required' }).int().positive('Please select a valid output item'),
  batch_date: z.string().trim().optional(),
  materials: z.array(materialInputSchema).min(1, 'At least one raw material input is required'),
});

const approveSchema = z.object({
  output_quantity: z.coerce.number({ invalid_type_error: 'Output quantity must be a number' }).positive('Output quantity must be greater than 0'),
});

// Helper: Check available quantity for raw inventory rows
async function getRawInventoryAvailableMap(rawInventoryIds, excludeBatchId = null) {
  if (!rawInventoryIds || rawInventoryIds.length === 0) return new Map();

  let query = `
    SELECT 
      ri.id,
      ri.item_id,
      i.name AS item_name,
      i.unit,
      ri.quantity,
      COALESCE(s_direct.name, s_purchase.name, 'N/A') AS supplier_name,
      ri.source,
      (ri.quantity - COALESCE(pbi_sum.used_qty, 0))::float AS available_qty
    FROM raw_inventory ri
    JOIN items i ON ri.item_id = i.id
    LEFT JOIN suppliers s_direct ON ri.supplier_id = s_direct.id
    LEFT JOIN purchases p ON ri.purchase_id = p.id
    LEFT JOIN suppliers s_purchase ON p.supplier_id = s_purchase.id
    LEFT JOIN (
      SELECT raw_inventory_id, SUM(quantity_used) AS used_qty
      FROM processing_batch_inputs
  `;

  const params = [];
  if (excludeBatchId) {
    params.push(excludeBatchId);
    query += ` WHERE batch_id != $1`;
  }

  query += `
      GROUP BY raw_inventory_id
    ) pbi_sum ON ri.id = pbi_sum.raw_inventory_id
    WHERE ri.id = ANY($${params.length + 1})
  `;
  params.push(rawInventoryIds);

  const { rows } = await pool.query(query, params);
  const map = new Map();
  rows.forEach((row) => {
    map.set(row.id, {
      ...row,
      available_qty: parseFloat(row.available_qty),
    });
  });
  return map;
}

// GET /api/processing-batches/summary - Summary metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        COUNT(*)::int AS total_batches,
        COUNT(*) FILTER (WHERE status = 'in_process')::int AS in_process_count,
        COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_count,
        COUNT(*) FILTER (WHERE status = 'discarded')::int AS discarded_count
      FROM processing_batches
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || { total_batches: 0, in_process_count: 0, approved_count: 0, discarded_count: 0 });
  } catch (error) {
    console.error('Error fetching processing batches summary:', error);
    res.status(500).json({ error: 'Failed to fetch processing batches summary' });
  }
});

// GET /api/processing-batches - List batches with output item and nested materials
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        pb.id,
        pb.batch_no,
        pb.output_item_id,
        i.name AS output_item_name,
        i.unit AS output_item_unit,
        pb.output_quantity,
        pb.status,
        pb.batch_date,
        pb.created_at,
        pb.updated_at
      FROM processing_batches pb
      JOIN items i ON pb.output_item_id = i.id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        pb.batch_no ILIKE $1 OR 
        i.name ILIKE $1 OR 
        pb.status::text ILIKE $1
      )`;
    }

    query += ` ORDER BY pb.id DESC`;

    const { rows: batches } = await pool.query(query, params);

    if (batches.length === 0) {
      return res.json([]);
    }

    const batchIds = batches.map((b) => b.id);

    // Fetch all materials for these batches
    const inputsQuery = `
      SELECT 
        pbi.id,
        pbi.batch_id,
        pbi.raw_inventory_id,
        pbi.quantity_used,
        i.name AS item_name,
        i.unit,
        ri.source
      FROM processing_batch_inputs pbi
      JOIN raw_inventory ri ON pbi.raw_inventory_id = ri.id
      JOIN items i ON ri.item_id = i.id
      WHERE pbi.batch_id = ANY($1)
      ORDER BY pbi.id ASC
    `;
    const { rows: inputs } = await pool.query(inputsQuery, [batchIds]);

    const inputsByBatch = new Map();
    inputs.forEach((inp) => {
      if (!inputsByBatch.has(inp.batch_id)) {
        inputsByBatch.set(inp.batch_id, []);
      }
      inputsByBatch.get(inp.batch_id).push(inp);
    });

    const result = batches.map((b) => ({
      ...b,
      materials: inputsByBatch.get(b.id) || [],
    }));

    res.json(result);
  } catch (error) {
    console.error('Error fetching processing batches:', error);
    res.status(500).json({ error: 'Failed to fetch processing batches' });
  }
});

// POST /api/processing-batches - Create batch recipe (status = 'in_process')
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const validatedData = batchSchema.parse(req.body);
    const { output_item_id, batch_date, materials } = validatedData;

    // Validate output_item belongs to category = 'finished_good' AND is_active = true
    const itemCheck = await pool.query(
      `SELECT id, name, category, unit FROM items WHERE id = $1 AND is_active = true`,
      [output_item_id]
    );

    if (itemCheck.rows.length === 0) {
      client.release();
      return res.status(400).json({ error: 'Invalid or inactive finished good output item selected' });
    }

    if (itemCheck.rows[0].category !== 'finished_good') {
      client.release();
      return res.status(400).json({ error: 'Output item must be a finished good' });
    }

    // Aggregate requested quantities by raw_inventory_id across all material lines in payload
    const requestedByRawInvId = new Map();
    materials.forEach((mat) => {
      const prev = requestedByRawInvId.get(mat.raw_inventory_id) || 0;
      requestedByRawInvId.set(mat.raw_inventory_id, prev + mat.quantity_used);
    });

    const rawInvIds = Array.from(requestedByRawInvId.keys());
    const availMap = await getRawInventoryAvailableMap(rawInvIds);

    const errorDetails = [];
    for (const [rawInvId, totalRequested] of requestedByRawInvId.entries()) {
      const availInfo = availMap.get(rawInvId);
      if (!availInfo) {
        errorDetails.push({
          raw_inventory_id: rawInvId,
          message: `Raw inventory stock entry #${rawInvId} not found`,
        });
        continue;
      }

      if (totalRequested > availInfo.available_qty) {
        errorDetails.push({
          raw_inventory_id: rawInvId,
          item_name: availInfo.item_name,
          unit: availInfo.unit,
          source: availInfo.source,
          requested: totalRequested,
          available: availInfo.available_qty,
          message: `Only ${availInfo.available_qty} ${availInfo.unit} available, you requested ${totalRequested} ${availInfo.unit}`,
        });
      }
    }

    if (errorDetails.length > 0) {
      client.release();
      return res.status(400).json({
        error: 'Insufficient raw material stock',
        details: errorDetails,
      });
    }

    const bDate = batch_date && batch_date.trim() !== '' ? batch_date : new Date().toISOString().split('T')[0];

    await client.query('BEGIN');

    const insertBatchQuery = `
      INSERT INTO processing_batches (output_item_id, output_quantity, status, batch_date)
      VALUES ($1, NULL, 'in_process', $2)
      RETURNING id, batch_no, output_item_id, output_quantity, status, batch_date, created_at, updated_at
    `;

    const { rows: batchRows } = await client.query(insertBatchQuery, [output_item_id, bDate]);
    const newBatch = batchRows[0];

    // Insert inputs
    for (const mat of materials) {
      await client.query(
        `INSERT INTO processing_batch_inputs (batch_id, raw_inventory_id, quantity_used) VALUES ($1, $2, $3)`,
        [newBatch.id, mat.raw_inventory_id, mat.quantity_used]
      );
    }

    await client.query('COMMIT');
    client.release();

    res.status(201).json({
      ...newBatch,
      output_item_name: itemCheck.rows[0].name,
      output_item_unit: itemCheck.rows[0].unit,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error creating processing batch:', error);
    res.status(500).json({ error: 'Failed to create processing batch' });
  }
});

// PUT /api/processing-batches/:id - Update batch recipe (Only allowed if status === 'in_process')
router.put('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const validatedData = batchSchema.parse(req.body);
    const { output_item_id, batch_date, materials } = validatedData;

    // Independent server-side status check
    const statusCheck = await pool.query(`SELECT id, status FROM processing_batches WHERE id = $1`, [id]);
    if (statusCheck.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: 'Processing batch not found' });
    }

    if (statusCheck.rows[0].status !== 'in_process') {
      client.release();
      return res.status(409).json({ error: 'Only in-process processing batches can be modified' });
    }

    // Validate output_item
    const itemCheck = await pool.query(
      `SELECT id, name, category, unit FROM items WHERE id = $1 AND is_active = true`,
      [output_item_id]
    );

    if (itemCheck.rows.length === 0 || itemCheck.rows[0].category !== 'finished_good') {
      client.release();
      return res.status(400).json({ error: 'Output item must be an active finished good' });
    }

    // Aggregate requested quantities by raw_inventory_id across all material lines in payload
    const requestedByRawInvId = new Map();
    materials.forEach((mat) => {
      const prev = requestedByRawInvId.get(mat.raw_inventory_id) || 0;
      requestedByRawInvId.set(mat.raw_inventory_id, prev + mat.quantity_used);
    });

    // Check material availability (excluding this batch's own current claims)
    const rawInvIds = Array.from(requestedByRawInvId.keys());
    const availMap = await getRawInventoryAvailableMap(rawInvIds, id);

    const errorDetails = [];
    for (const [rawInvId, totalRequested] of requestedByRawInvId.entries()) {
      const availInfo = availMap.get(rawInvId);
      if (!availInfo) {
        errorDetails.push({
          raw_inventory_id: rawInvId,
          message: `Raw inventory stock entry #${rawInvId} not found`,
        });
        continue;
      }

      if (totalRequested > availInfo.available_qty) {
        errorDetails.push({
          raw_inventory_id: rawInvId,
          item_name: availInfo.item_name,
          unit: availInfo.unit,
          source: availInfo.source,
          requested: totalRequested,
          available: availInfo.available_qty,
          message: `Only ${availInfo.available_qty} ${availInfo.unit} available, you requested ${totalRequested} ${availInfo.unit}`,
        });
      }
    }

    if (errorDetails.length > 0) {
      client.release();
      return res.status(400).json({
        error: 'Insufficient raw material stock',
        details: errorDetails,
      });
    }

    const bDate = batch_date && batch_date.trim() !== '' ? batch_date : new Date().toISOString().split('T')[0];

    await client.query('BEGIN');

    const updateBatchQuery = `
      UPDATE processing_batches
      SET output_item_id = $1, batch_date = $2, updated_at = now()
      WHERE id = $3 AND status = 'in_process'
      RETURNING id, batch_no, output_item_id, output_quantity, status, batch_date, created_at, updated_at
    `;

    const { rows: batchRows } = await client.query(updateBatchQuery, [output_item_id, bDate, id]);

    if (batchRows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(409).json({ error: 'Only in-process processing batches can be modified' });
    }

    // Replace inputs
    await client.query(`DELETE FROM processing_batch_inputs WHERE batch_id = $1`, [id]);

    for (const mat of materials) {
      await client.query(
        `INSERT INTO processing_batch_inputs (batch_id, raw_inventory_id, quantity_used) VALUES ($1, $2, $3)`,
        [id, mat.raw_inventory_id, mat.quantity_used]
      );
    }

    await client.query('COMMIT');
    client.release();

    res.json({
      ...batchRows[0],
      output_item_name: itemCheck.rows[0].name,
      output_item_unit: itemCheck.rows[0].unit,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error updating processing batch:', error);
    res.status(500).json({ error: 'Failed to update processing batch' });
  }
});

// PUT /api/processing-batches/:id/approve - Approve batch with Atomic Transaction creating processed_inventory row
router.put('/:id/approve', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const validatedData = approveSchema.parse(req.body);
    const { output_quantity } = validatedData;

    // Independent status check
    const statusCheck = await pool.query(
      `SELECT id, output_item_id, status FROM processing_batches WHERE id = $1`,
      [id]
    );

    if (statusCheck.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: 'Processing batch not found' });
    }

    const batch = statusCheck.rows[0];

    if (batch.status !== 'in_process') {
      client.release();
      return res.status(409).json({ error: 'Only in-process batches can be approved' });
    }

    await client.query('BEGIN');

    // 1. Update batch status and output_quantity
    const updateRes = await client.query(
      `
        UPDATE processing_batches
        SET status = 'approved', output_quantity = $1, updated_at = now()
        WHERE id = $2 AND status = 'in_process'
        RETURNING id, batch_no, output_item_id, output_quantity, status, batch_date, created_at, updated_at
      `,
      [output_quantity, id]
    );

    if (updateRes.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(409).json({ error: 'Only in-process batches can be approved' });
    }

    const todayDate = new Date().toISOString().split('T')[0];

    // 2. Insert into processed_inventory
    const insertProcessedQuery = `
      INSERT INTO processed_inventory (item_id, batch_id, quantity, source, received_date)
      VALUES ($1, $2, $3, 'processing', $4)
    `;

    await client.query(insertProcessedQuery, [batch.output_item_id, id, output_quantity, todayDate]);

    await client.query('COMMIT');
    client.release();

    res.json({
      message: 'Batch approved and output stock added to Processed Inventory successfully',
      batch: updateRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error approving processing batch:', error);
    res.status(500).json({ error: 'Failed to approve processing batch' });
  }
});

// PUT /api/processing-batches/:id/discard - Discard batch (does NOT release materials)
router.put('/:id/discard', async (req, res) => {
  try {
    const { id } = req.params;

    const statusCheck = await pool.query(`SELECT id, status FROM processing_batches WHERE id = $1`, [id]);
    if (statusCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Processing batch not found' });
    }

    if (statusCheck.rows[0].status !== 'in_process') {
      return res.status(409).json({ error: 'Only in-process batches can be discarded' });
    }

    const updateRes = await pool.query(
      `
        UPDATE processing_batches
        SET status = 'discarded', updated_at = now()
        WHERE id = $1 AND status = 'in_process'
        RETURNING id, batch_no, status, updated_at
      `,
      [id]
    );

    res.json({ message: 'Batch marked as discarded', batch: updateRes.rows[0] });
  } catch (error) {
    console.error('Error discarding processing batch:', error);
    res.status(500).json({ error: 'Failed to discard processing batch' });
  }
});

// DELETE /api/processing-batches/:id - Delete batch (only allowed if status = 'in_process', releases reserved materials via cascade)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const statusCheck = await pool.query(`SELECT id, status FROM processing_batches WHERE id = $1`, [id]);
    if (statusCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Processing batch not found' });
    }

    if (statusCheck.rows[0].status !== 'in_process') {
      return res.status(409).json({ error: 'Only in-process batches can be deleted' });
    }

    await pool.query(`DELETE FROM processing_batches WHERE id = $1 AND status = 'in_process'`, [id]);

    res.json({ message: 'Processing batch deleted successfully and reserved materials released', id: parseInt(id) });
  } catch (error) {
    console.error('Error deleting processing batch:', error);
    res.status(500).json({ error: 'Failed to delete processing batch' });
  }
});

export default router;
