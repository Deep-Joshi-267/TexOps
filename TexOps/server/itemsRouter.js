import express from 'express';
import pool from './db.js';
import { getCurrentStock } from './stockService.js';
import { z } from 'zod';

const router = express.Router();

// Validation Schema for Items
const itemSchema = z.object({
  name: z.string().min(1, 'Item name is required').max(150),
  category: z.enum(['raw_material', 'finished_good'], {
    errorMap: () => ({ message: 'Category must be raw_material or finished_good' }),
  }),
  unit: z.enum(['kg', 'g', 'pcs', 'meter', 'box'], {
    errorMap: () => ({ message: 'Unit must be one of: kg, g, pcs, meter, box' }),
  }),
  reorder_level: z.coerce.number().min(0, 'Reorder level must be >= 0'),
});

// GET /api/items - Fetch active items with optional ?search= and ?category=
router.get('/', async (req, res) => {
  try {
    const { search, category } = req.query;
    let query = `
      SELECT id, item_code, name, category, unit, reorder_level, is_active, created_at, updated_at
      FROM items
      WHERE is_active = true
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      query += ` AND (name ILIKE $${params.length} OR item_code ILIKE $${params.length})`;
    }

    if (category && category.trim() !== '') {
      params.push(category.trim());
      query += ` AND category = $${params.length}`;
    }

    query += ` ORDER BY id DESC`;

    const { rows } = await pool.query(query, params);

    // Compute current_stock and status for each item using the isolated function
    const itemsWithStock = await Promise.all(
      rows.map(async (item) => {
        const current_stock = await getCurrentStock(item.id, item.category);
        const reorderLevelNum = parseFloat(item.reorder_level) || 0;
        const status = current_stock < reorderLevelNum ? 'low_stock' : 'in_stock';
        return {
          ...item,
          reorder_level: reorderLevelNum,
          current_stock,
          status,
        };
      })
    );

    res.json(itemsWithStock);
  } catch (error) {
    console.error('Error fetching items:', error);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

// POST /api/items - Create item
router.post('/', async (req, res) => {
  try {
    const validatedData = itemSchema.parse(req.body);
    const { name, category, unit, reorder_level } = validatedData;

    const insertQuery = `
      INSERT INTO items (name, category, unit, reorder_level)
      VALUES ($1, $2, $3, $4)
      RETURNING id, item_code, name, category, unit, reorder_level, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(insertQuery, [name, category, unit, reorder_level]);
    const newItem = rows[0];
    
    const current_stock = await getCurrentStock(newItem.id, newItem.category);
    const reorderLevelNum = parseFloat(newItem.reorder_level) || 0;
    const status = current_stock < reorderLevelNum ? 'low_stock' : 'in_stock';

    res.status(201).json({
      ...newItem,
      reorder_level: reorderLevelNum,
      current_stock,
      status,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({ error: 'An active item with this name already exists' });
    }
    console.error('Error creating item:', error);
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// PUT /api/items/:id - Update item
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const validatedData = itemSchema.parse(req.body);
    const { name, category, unit, reorder_level } = validatedData;

    const updateQuery = `
      UPDATE items
      SET name = $1, category = $2, unit = $3, reorder_level = $4
      WHERE id = $5 AND is_active = true
      RETURNING id, item_code, name, category, unit, reorder_level, is_active, created_at, updated_at
    `;

    const { rows } = await pool.query(updateQuery, [name, category, unit, reorder_level, id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Item not found or inactive' });
    }

    const updatedItem = rows[0];
    const current_stock = await getCurrentStock(updatedItem.id, updatedItem.category);
    const reorderLevelNum = parseFloat(updatedItem.reorder_level) || 0;
    const status = current_stock < reorderLevelNum ? 'low_stock' : 'in_stock';

    res.json({
      ...updatedItem,
      reorder_level: reorderLevelNum,
      current_stock,
      status,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    if (error.code === '23505') {
      return res.status(400).json({ error: 'An active item with this name already exists' });
    }
    console.error('Error updating item:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// DELETE /api/items/:id - Soft delete (is_active = false)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deleteQuery = `
      UPDATE items
      SET is_active = false
      WHERE id = $1 AND is_active = true
      RETURNING id, name
    `;

    const { rows } = await pool.query(deleteQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Item not found or already deactivated' });
    }

    res.json({ message: `Item "${rows[0].name}" deactivated successfully`, id: rows[0].id });
  } catch (error) {
    console.error('Error deactivating item:', error);
    res.status(500).json({ error: 'Failed to deactivate item' });
  }
});

export default router;
