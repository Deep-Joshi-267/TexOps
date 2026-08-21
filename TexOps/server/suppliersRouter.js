import express from 'express';
import pool from './db.js';
import { z } from 'zod';

const router = express.Router();

// Validation schema for Supplier
const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(150, 'Name must be 150 characters or less'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .regex(/^\d{10}$/, 'Phone number must be a valid 10-digit number'),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val === '' || z.string().email().safeParse(val).success, {
      message: 'Please enter a valid email address',
    }),
  gst_number: z.string().trim().optional(),
});

// GET /api/suppliers/summary - Fetch summary card metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        COUNT(*) FILTER (WHERE is_active = true)::int AS total_suppliers,
        COUNT(*) FILTER (WHERE is_active = true AND created_at >= date_trunc('month', CURRENT_DATE))::int AS new_this_month
      FROM suppliers
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || { total_suppliers: 0, new_this_month: 0 });
  } catch (error) {
    console.error('Error fetching suppliers summary:', error);
    res.status(500).json({ error: 'Failed to fetch suppliers summary' });
  }
});

// GET /api/suppliers - Fetch active suppliers with optional ?search=
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT id, name, phone, email, gst_number, is_active, created_at, updated_at
      FROM suppliers
      WHERE is_active = true
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        name ILIKE $1 OR 
        phone ILIKE $1 OR 
        email ILIKE $1 OR 
        gst_number ILIKE $1
      )`;
    }

    query += ` ORDER BY id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    res.status(500).json({ error: 'Failed to fetch suppliers' });
  }
});

// POST /api/suppliers - Create supplier
router.post('/', async (req, res) => {
  try {
    const validatedData = supplierSchema.parse(req.body);
    const { name, phone, email, gst_number } = validatedData;

    const emailValue = email && email.trim() !== '' ? email.trim().toLowerCase() : null;
    const gstValue = gst_number && gst_number.trim() !== '' ? gst_number.trim() : null;

    const insertQuery = `
      INSERT INTO suppliers (name, phone, email, gst_number)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, phone, email, gst_number, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(insertQuery, [
      name,
      phone,
      emailValue,
      gstValue,
    ]);

    res.status(201).json(rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error creating supplier:', error);
    res.status(500).json({ error: 'Failed to create supplier' });
  }
});

// PUT /api/suppliers/:id - Update supplier
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const validatedData = supplierSchema.parse(req.body);
    const { name, phone, email, gst_number } = validatedData;

    const emailValue = email && email.trim() !== '' ? email.trim().toLowerCase() : null;
    const gstValue = gst_number && gst_number.trim() !== '' ? gst_number.trim() : null;

    const updateQuery = `
      UPDATE suppliers
      SET name = $1, phone = $2, email = $3, gst_number = $4, updated_at = now()
      WHERE id = $5 AND is_active = true
      RETURNING id, name, phone, email, gst_number, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(updateQuery, [
      name,
      phone,
      emailValue,
      gstValue,
      id,
    ]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplier not found or deactivated' });
    }

    res.json(rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error updating supplier:', error);
    res.status(500).json({ error: 'Failed to update supplier' });
  }
});

// DELETE /api/suppliers/:id - Soft delete supplier
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deleteQuery = `
      UPDATE suppliers
      SET is_active = false, updated_at = now()
      WHERE id = $1 AND is_active = true
      RETURNING id, name
    `;

    const { rows } = await pool.query(deleteQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplier not found or already deactivated' });
    }

    res.json({ message: `Supplier "${rows[0].name}" deactivated successfully`, id: rows[0].id });
  } catch (error) {
    console.error('Error deactivating supplier:', error);
    res.status(500).json({ error: 'Failed to deactivate supplier' });
  }
});

export default router;
