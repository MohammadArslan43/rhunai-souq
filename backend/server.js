import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { seedProducts } from './controllers/productController.js';
import {
  isShopifyConfigured,
  syncShopifyCatalogToDb,
} from './services/shopifyService.js';

const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI?.trim();

const app = createApp();

async function bootstrap() {
  if (MONGODB_URI) {
    try {
      await connectDB(MONGODB_URI);
      console.log('Connected to MongoDB');
      await seedProducts();
      console.log('Synced product catalog in MongoDB');
      if (isShopifyConfigured()) {
        try {
          const shopifySync = await syncShopifyCatalogToDb();
          console.log(
            `Synced ${shopifySync.syncedCount} products from Shopify store`
          );
        } catch (shopifyErr) {
          console.error(
            'Shopify startup sync warning:',
            shopifyErr instanceof Error ? shopifyErr.message : shopifyErr
          );
        }
      } else {
        console.log(
          'Shopify not configured - skipping product sync (set SHOPIFY_STORE_DOMAIN, SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET in backend/.env)'
        );
      }
    } catch (err) {
      console.error(
        'MongoDB connection failed, using backend/data fallback:',
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.log('MONGODB_URI not set — saving data locally in backend/data/');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruhani Souq API server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
