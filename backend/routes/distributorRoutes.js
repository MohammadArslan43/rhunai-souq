import { Router } from 'express';
import {
  getDistributorDashboard,
  placeDistributorOrder,
  registerOrUpdateDistributor,
  updateDistributorOrderStatus,
} from '../controllers/distributorController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/dashboard', getDistributorDashboard);
router.post('/register', registerOrUpdateDistributor);
router.post('/orders', placeDistributorOrder);
router.patch('/orders/:id/status', updateDistributorOrderStatus);

export default router;
