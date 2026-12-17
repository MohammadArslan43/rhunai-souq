import { Router } from 'express';
import {
  createGatewayOrder,
  getPaymentConfig,
  verifyGatewayPaymentAndCreateOrder,
} from '../controllers/paymentController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/config', getPaymentConfig);
router.post('/create-order', createGatewayOrder);
router.post('/verify-and-create-order', verifyGatewayPaymentAndCreateOrder);

export default router;
