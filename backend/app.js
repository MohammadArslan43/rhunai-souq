import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { isDbConnected } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import distributorRoutes from './routes/distributorRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import productRoutes from './routes/productRoutes.js';
import resellerRoutes from './routes/resellerRoutes.js';
import shopifyRoutes from './routes/shopifyRoutes.js';
import userDataRoutes from './routes/userDataRoutes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const dbConnected = isDbConnected();
    res.status(200).json({
      ok: true,
      service: 'ruhani-souq-backend',
      dbConnected,
      storage: dbConnected ? 'mongodb' : 'local-json',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/distributor', distributorRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/reseller', resellerRoutes);
  app.use('/api/shopify', shopifyRoutes);
  app.use('/api/user-data', userDataRoutes);

  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: 'Route not found.' });
  });

  return app;
}
