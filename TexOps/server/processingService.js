import pool from './db.js';

/**
 * Checks if a raw inventory stock entry has been used in processing.
 * Queries processing_batch_inputs table.
 */
export async function isUsedInProcessing(rawInventoryId) {
  if (!rawInventoryId) return false;
  try {
    const query = `SELECT EXISTS (SELECT 1 FROM processing_batch_inputs WHERE raw_inventory_id = $1) AS in_use`;
    const { rows } = await pool.query(query, [rawInventoryId]);
    return rows[0]?.in_use || false;
  } catch (error) {
    console.error('Error checking isUsedInProcessing:', error);
    return false;
  }
}
