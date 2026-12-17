import { Router } from 'express';
import {
  createOrder,
  getOrder,
  listOrders,
  submitOrderReview,
} from '../controllers/orderController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', listOrders);
router.post('/', createOrder);
router.get('/:id', getOrder);
router.post('/:id/review', submitOrderReview);

export default router;
