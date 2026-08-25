import express from 'express';
import pool from './db.js';
import { z } from 'zod';
import { getCompanyDetailsFromDb } from './config/companyDetails.js';

const router = express.Router();

const companySettingsSchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(150),
  address: z.string().trim().min(1, 'Address is required'),
  phone: z.string().trim().min(1, 'Phone number is required').max(20),
  email: z.string().trim().email('Invalid email address format').max(150),
  logo_url: z.string().trim().optional().nullable(),
});

// Handler for GET company settings
export const handleGetCompanySettings = async (req, res) => {
  try {
    const company = await getCompanyDetailsFromDb();
    res.json(company);
  } catch (error) {
    console.error('Error fetching company settings:', error);
    res.status(500).json({ error: 'Failed to fetch company settings' });
  }
};

// Handler for PUT company settings
export const handlePutCompanySettings = async (req, res) => {
  try {
    const validatedData = companySettingsSchema.parse(req.body);

    const query = `
      INSERT INTO company_settings (id, name, address, phone, email, logo_url, updated_at)
      VALUES (1, $1, $2, $3, $4, $5, NOW())
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        address = EXCLUDED.address,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        logo_url = EXCLUDED.logo_url,
        updated_at = NOW()
      RETURNING name, address, phone, email, logo_url, updated_at;
    `;

    const values = [
      validatedData.name,
      validatedData.address,
      validatedData.phone,
      validatedData.email,
      validatedData.logo_url || null,
    ];

    const { rows } = await pool.query(query, values);
    const updated = rows[0];

    res.json({
      name: updated.name,
      address: updated.address,
      phone: updated.phone,
      email: updated.email,
      logo_url: updated.logo_url || null,
      logoText: updated.name,
      accentColor: '#6366f1',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        })),
      });
    }
    console.error('Error updating company settings:', error);
    res.status(500).json({ error: 'Failed to update company settings' });
  }
};

router.get('/', handleGetCompanySettings);
router.get('', handleGetCompanySettings);
router.get('/company', handleGetCompanySettings);

router.put('/', handlePutCompanySettings);
router.put('', handlePutCompanySettings);
router.put('/company', handlePutCompanySettings);

export default router;
