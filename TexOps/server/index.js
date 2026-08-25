/* global process */
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import itemsRouter from './itemsRouter.js';
import suppliersRouter from './suppliersRouter.js';
import rawInventoryRouter from './rawInventoryRouter.js';
import purchasesRouter from './purchasesRouter.js';
import processedInventoryRouter from './processedInventoryRouter.js';
import processingRouter from './processingRouter.js';
import customersRouter from './customersRouter.js';
import invoicesRouter from './invoicesRouter.js';
import quotationsRouter from './quotationsRouter.js';
import dashboardRouter from './dashboardRouter.js';
import settingsRouter, { handleGetCompanySettings, handlePutCompanySettings } from './settingsRouter.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/items', itemsRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/raw-inventory', rawInventoryRouter);
app.use('/api/purchases', purchasesRouter);
app.use('/api/processed-inventory', processedInventoryRouter);
app.use('/api/processing-batches', processingRouter);
app.use('/api/customers', customersRouter);
app.use('/api/invoices', invoicesRouter);
app.use('/api/quotations', quotationsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/settings', settingsRouter);

app.get('/api/company-details', handleGetCompanySettings);
app.put('/api/company-details', handlePutCompanySettings);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`TexOps Express Backend running on port ${PORT}`);
  setInterval(() => {}, 60000);
});
