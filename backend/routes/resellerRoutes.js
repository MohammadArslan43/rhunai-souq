import { Router } from 'express';
import {
  getResellerDashboard,
  placeResellerOrder,
  registerOrUpdateReseller,
  releaseResellerOrderMargin,
  requestResellerPayout,
  saveResellerBankDetails,
  updateResellerOrderStatus,
} from '../controllers/resellerController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/dashboard', getResellerDashboard);
router.post('/register', registerOrUpdateReseller);
router.post('/bank-details', saveResellerBankDetails);
router.post('/orders', placeResellerOrder);
router.patch('/orders/:id/status', updateResellerOrderStatus);
router.post('/orders/:id/release-margin', releaseResellerOrderMargin);
router.post('/payouts', requestResellerPayout);

export default router;
