import pool from '../db.js';

export const COMPANY_DETAILS = {
  name: 'TexOps',
  address: 'Plot No. 27, MIDC Industrial Estate, Andheri East, Mumbai, Maharashtra 400093, India',
  phone: '9191919191',
  email: 'texops26@gmail.com',
  logoText: 'TexOps',
  accentColor: '#6366f1', // App purple accent
};

export async function getCompanyDetailsFromDb() {
  try {
    const { rows } = await pool.query(
      'SELECT name, address, phone, email, logo_url FROM company_settings WHERE id = 1;'
    );
    if (rows.length > 0) {
      const row = rows[0];
      return {
        name: row.name || COMPANY_DETAILS.name,
        address: row.address || COMPANY_DETAILS.address,
        phone: row.phone || COMPANY_DETAILS.phone,
        email: row.email || COMPANY_DETAILS.email,
        logo_url: row.logo_url || null,
        logoText: row.name || COMPANY_DETAILS.name,
        accentColor: '#6366f1',
      };
    } else {
      // Auto seed if table is empty
      const insertRes = await pool.query(
        `INSERT INTO company_settings (id, name, address, phone, email) 
         VALUES (1, $1, $2, $3, $4) 
         ON CONFLICT (id) DO NOTHING 
         RETURNING name, address, phone, email, logo_url;`,
        [COMPANY_DETAILS.name, COMPANY_DETAILS.address, COMPANY_DETAILS.phone, COMPANY_DETAILS.email]
      );
      if (insertRes.rows.length > 0) {
        const r = insertRes.rows[0];
        return {
          name: r.name,
          address: r.address,
          phone: r.phone,
          email: r.email,
          logo_url: r.logo_url || null,
          logoText: r.name,
          accentColor: '#6366f1',
        };
      }
    }
  } catch (err) {
    console.error('Error fetching company_settings from DB:', err.message);
  }
  return COMPANY_DETAILS;
}
