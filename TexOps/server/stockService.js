import pool from './db.js';

/**
 * Isolated function to calculate current stock for an item.
 * 
 * - For category = 'raw_material': Queries raw_inventory table for SUM(quantity).
 * - For category = 'finished_good': Queries processed_inventory table for SUM(quantity).
 */
export async function getCurrentStock(itemId, category) {
  if (category === 'raw_material') {
    const query = `
      SELECT COALESCE(SUM(quantity), 0)::float AS current_stock 
      FROM raw_inventory 
      WHERE item_id = $1
    `;
    const { rows } = await pool.query(query, [itemId]);
    return parseFloat(rows[0].current_stock) || 0;
  }

  if (category === 'finished_good') {
    const query = `
      SELECT COALESCE(SUM(quantity), 0)::float AS current_stock 
      FROM processed_inventory 
      WHERE item_id = $1
    `;
    const { rows } = await pool.query(query, [itemId]);
    return parseFloat(rows[0].current_stock) || 0;
  }

  return 0;
}
