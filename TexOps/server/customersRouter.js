import express from 'express';
import pool from './db.js';
import { z } from 'zod';

const router = express.Router();

// Phone validation regex: exactly 10 digits
const phoneRegex = /^\d{10}$/;

// Zod schema for Customer validation
const customerSchema = z.object({
  name: z.string().trim().min(1, 'Customer Name is required'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone Number is required')
    .regex(phoneRegex, 'Phone Number must be exactly 10 digits'),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || z.string().email().safeParse(val).success, {
      message: 'Invalid email format',
    }),
  gst_number: z.string().trim().optional(),
});

// GET /api/customers/summary - Summary card metrics
router.get('/summary', async (req, res) => {
  try {
    const summaryQuery = `
      SELECT 
        COUNT(*)::int AS total_customers,
        COUNT(CASE WHEN created_at >= DATE_TRUNC('month', NOW()) THEN 1 END)::int AS new_this_month
      FROM customers
      WHERE is_active = true
    `;
    const { rows } = await pool.query(summaryQuery);
    res.json(rows[0] || { total_customers: 0, new_this_month: 0 });
  } catch (error) {
    console.error('Error fetching customers summary:', error);
    res.status(500).json({ error: 'Failed to fetch customers summary' });
  }
});

// GET /api/customers - List active customers with search
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT id, name, phone, email, gst_number, is_active, created_at, updated_at
      FROM customers
      WHERE is_active = true
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (
        name ILIKE $1 OR 
        phone ILIKE $1 OR 
        COALESCE(email, '') ILIKE $1 OR 
        COALESCE(gst_number, '') ILIKE $1
      )`;
    }

    query += ` ORDER BY id DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

// POST /api/customers - Create a new customer
router.post('/', async (req, res) => {
  try {
    const validatedData = customerSchema.parse(req.body);
    const { name, phone, email, gst_number } = validatedData;

    const emailValue = email && email.trim() !== '' ? email.trim().toLowerCase() : null;
    const gstValue = gst_number && gst_number.trim() !== '' ? gst_number.trim() : null;

    const insertQuery = `
      INSERT INTO customers (name, phone, email, gst_number, is_active)
      VALUES ($1, $2, $3, $4, true)
      RETURNING id, name, phone, email, gst_number, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(insertQuery, [name, phone, emailValue, gstValue]);
    res.status(201).json(rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error creating customer:', error);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// PUT /api/customers/:id - Update an existing customer
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const validatedData = customerSchema.parse(req.body);
    const { name, phone, email, gst_number } = validatedData;

    const emailValue = email && email.trim() !== '' ? email.trim().toLowerCase() : null;
    const gstValue = gst_number && gst_number.trim() !== '' ? gst_number.trim() : null;

    const updateQuery = `
      UPDATE customers
      SET name = $1, phone = $2, email = $3, gst_number = $4, updated_at = now()
      WHERE id = $5 AND is_active = true
      RETURNING id, name, phone, email, gst_number, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(updateQuery, [name, phone, emailValue, gstValue, id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found or already inactive' });
    }

    res.json(rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Error updating customer:', error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

// DELETE /api/customers/:id - Soft delete (deactivate) a customer
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deleteQuery = `
      UPDATE customers
      SET is_active = false, updated_at = now()
      WHERE id = $1 AND is_active = true
      RETURNING id, name
    `;

    const { rows } = await pool.query(deleteQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found or already inactive' });
    }

    res.json({ message: `Customer "${rows[0].name}" deactivated successfully`, id: parseInt(id) });
  } catch (error) {
    console.error('Error deactivating customer:', error);
    res.status(500).json({ error: 'Failed to deactivate customer' });
  }
});

export default router;
