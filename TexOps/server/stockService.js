import pool from './db.js';

/**
 * Isolated function to calculate current available stock for an item.
 * 
 * - For category = 'raw_material': Net available stock = total raw_inventory quantity minus total processing claims.
 * - For category = 'finished_good': Queries processed_inventory table for SUM(quantity).
 */
export async function getCurrentStock(itemId, category) {
  if (category === 'raw_material') {
    const query = `
      SELECT COALESCE(
        (SELECT SUM(quantity) FROM raw_inventory WHERE item_id = $1) - 
        (SELECT COALESCE(SUM(pbi.quantity_used), 0) 
         FROM processing_batch_inputs pbi 
         JOIN raw_inventory ri ON pbi.raw_inventory_id = ri.id 
         WHERE ri.item_id = $1),
        0
      )::float AS current_stock
    `;
    const { rows } = await pool.query(query, [itemId]);
    return parseFloat(rows[0]?.current_stock) || 0;
  }

  if (category === 'finished_good') {
    const query = `
      SELECT COALESCE(SUM(quantity), 0)::float AS current_stock 
      FROM processed_inventory 
      WHERE item_id = $1
    `;
    const { rows } = await pool.query(query, [itemId]);
    return parseFloat(rows[0]?.current_stock) || 0;
  }

  return 0;
}
