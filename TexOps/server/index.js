import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import itemsRouter from './itemsRouter.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/items', itemsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`TexOps Express Backend running on port ${PORT}`);
});
