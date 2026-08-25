import express from 'express';
import pool from './db.js';

const router = express.Router();

/**
 * GET /api/dashboard/stats
 * Aggregates all KPI metrics from PostgreSQL database
 */
router.get('/stats', async (req, res) => {
  try {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    // 1. Items Needing Reorder (Using Available Qty for Raw Materials)
    const reorderRes = await pool.query(`
      SELECT 
        i.id,
        i.item_code,
        i.name,
        i.category,
        i.unit,
        i.reorder_level,
        COALESCE(
          CASE 
            WHEN i.category = 'raw_material' THEN (
              SELECT COALESCE(SUM(
                ri.quantity - COALESCE((
                  SELECT SUM(pbi.quantity_used)
                  FROM processing_batch_inputs pbi
                  JOIN processing_batches pb ON pbi.batch_id = pb.id
                  WHERE pbi.raw_inventory_id = ri.id AND pb.status != 'discarded'
                ), 0)
              ), 0)
              FROM raw_inventory ri
              WHERE ri.item_id = i.id
            )
            WHEN i.category = 'finished_good' THEN (
              SELECT COALESCE(SUM(quantity), 0) 
              FROM processed_inventory 
              WHERE item_id = i.id
            )
            ELSE 0
          END, 0
        )::numeric AS current_stock
      FROM items i
      WHERE i.is_active = true
    `);

    const allItemsWithStock = reorderRes.rows.map((item) => ({
      ...item,
      current_stock: Number(item.current_stock) || 0,
      reorder_level: Number(item.reorder_level) || 0,
    }));

    const reorderItems = allItemsWithStock.filter(
      (item) => item.current_stock <= item.reorder_level
    );

    // 2. Inventory by Category
    const rawStockVal = allItemsWithStock
      .filter((i) => i.category === 'raw_material')
      .reduce((acc, i) => acc + i.current_stock, 0);

    const finishedStockVal = allItemsWithStock
      .filter((i) => i.category === 'finished_good')
      .reduce((acc, i) => acc + i.current_stock, 0);

    // 3. Total Suppliers
    const suppliersRes = await pool.query(
      `SELECT COUNT(*)::int AS count FROM suppliers WHERE is_active = true;`
    );
    const totalSuppliers = suppliersRes.rows[0]?.count || 0;

    // 4. Purchases This Month & Value
    const purchasesRes = await pool.query(
      `
      SELECT 
        COUNT(*)::int AS count,
        COALESCE(SUM(total_price), 0)::numeric AS total_val
      FROM purchases
      WHERE order_date >= $1;
      `,
      [firstDayOfMonth]
    );
    const purchasesThisMonth = purchasesRes.rows[0]?.count || 0;
    const valueOfPurchasesThisMonth = Number(purchasesRes.rows[0]?.total_val) || 0;

    // 5. Batches in Process
    const batchesRes = await pool.query(`
      SELECT 
        pb.id,
        pb.batch_no,
        pb.status,
        pb.output_quantity,
        i.name AS output_item_name,
        i.unit AS output_item_unit
      FROM processing_batches pb
      LEFT JOIN items i ON pb.output_item_id = i.id
      WHERE pb.status = 'in_process'
      ORDER BY pb.id DESC;
    `);
    const batchesInProcess = batchesRes.rows.length;
    const batchList = batchesRes.rows;

    // 6. New Customers This Month
    const customersRes = await pool.query(
      `
      SELECT 
        COUNT(*)::int AS count
      FROM customers
      WHERE created_at >= $1 AND is_active = true;
      `,
      [firstDayOfMonth]
    );
    const newCustomersThisMonth = customersRes.rows[0]?.count || 0;

    // 7. Pending Invoices
    const invoicesRes = await pool.query(`
      SELECT 
        COUNT(*)::int AS count,
        COALESCE(SUM(total), 0)::numeric AS total_val
      FROM invoices
      WHERE payment_status = 'pending';
    `);
    const pendingInvoicesCount = invoicesRes.rows[0]?.count || 0;
    const pendingInvoicesValue = Number(invoicesRes.rows[0]?.total_val) || 0;

    // 8. Approved Quotations & Total Quotations
    const quotationsRes = await pool.query(`
      SELECT 
        COUNT(*)::int AS total_count,
        COUNT(CASE WHEN status = 'approved' THEN 1 END)::int AS approved_count,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN total ELSE 0 END), 0)::numeric AS approved_val
      FROM quotations;
    `);
    const totalQuotationsCount = quotationsRes.rows[0]?.total_count || 0;
    const approvedQuotationsCount = quotationsRes.rows[0]?.approved_count || 0;
    const approvedQuotationsValue = Number(quotationsRes.rows[0]?.approved_val) || 0;

    // 9. Monthly Trend (Dynamic 12-month Rolling Revenue vs Procurement)
    // Revenue dynamically calculated from paid invoices only, procurement from purchases
    const trendRes = await pool.query(`
      WITH months AS (
        SELECT 
          date_trunc('month', m)::date AS month_date,
          to_char(m, 'Mon') AS month_name
        FROM generate_series(
          date_trunc('month', CURRENT_DATE - INTERVAL '11 months'),
          date_trunc('month', CURRENT_DATE),
          '1 month'::interval
        ) m
      ),
      monthly_rev AS (
        SELECT 
          date_trunc('month', invoice_date::date)::date AS month_date,
          COALESCE(SUM(total), 0)::numeric AS revenue
        FROM invoices
        WHERE payment_status = 'paid' AND invoice_date IS NOT NULL
        GROUP BY date_trunc('month', invoice_date::date)
      ),
      monthly_pur AS (
        SELECT 
          date_trunc('month', order_date::date)::date AS month_date,
          COALESCE(SUM(total_price), 0)::numeric AS purchases
        FROM purchases
        WHERE order_date IS NOT NULL
        GROUP BY date_trunc('month', order_date::date)
      )
      SELECT 
        m.month_name AS month,
        COALESCE(r.revenue, 0)::float AS revenue,
        COALESCE(p.purchases, 0)::float AS purchases
      FROM months m
      LEFT JOIN monthly_rev r ON m.month_date = r.month_date
      LEFT JOIN monthly_pur p ON m.month_date = p.month_date
      ORDER BY m.month_date ASC;
    `);

    const monthlyTrend = trendRes.rows;

    res.json({
      items_reorder_count: reorderItems.length,
      items_reorder_list: reorderItems,
      inventory_by_category: {
        raw_materials_qty: rawStockVal,
        finished_goods_qty: finishedStockVal,
      },
      total_suppliers: totalSuppliers,
      purchases_this_month: purchasesThisMonth,
      value_of_purchases_this_month: valueOfPurchasesThisMonth,
      batches_in_process_count: batchesInProcess,
      batches_in_process_list: batchList,
      new_customers_this_month: newCustomersThisMonth,
      pending_invoices_count: pendingInvoicesCount,
      pending_invoices_value: pendingInvoicesValue,
      approved_quotations_count: approvedQuotationsCount,
      approved_quotations_value: approvedQuotationsValue,
      total_quotations_count: totalQuotationsCount,
      monthly_trend: monthlyTrend,
    });
  } catch (err) {
    console.error('Error fetching dashboard stats:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard metrics' });
  }
});

export default router;
