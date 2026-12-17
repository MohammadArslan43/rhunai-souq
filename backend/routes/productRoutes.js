import { Router } from 'express';
import {
  getProductById,
  listProductReviews,
  listProducts,
} from '../controllers/productController.js';

const router = Router();

router.get('/', listProducts);
router.get('/:id/reviews', listProductReviews);
router.get('/:id', getProductById);

export default router;
