import { Router } from 'express';
import {
  getShopifyStatus,
  triggerShopifyProductSync,
} from '../controllers/shopifyController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/status', getShopifyStatus);
router.post('/sync', triggerShopifyProductSync);

export default router;
