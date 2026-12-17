import { Router } from 'express';
import {
  fetchUserData,
  updateAddresses,
  updateCart,
  updateWishlist,
} from '../controllers/userDataController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', fetchUserData);
router.put('/cart', updateCart);
router.put('/wishlist', updateWishlist);
router.put('/addresses', updateAddresses);

export default router;
