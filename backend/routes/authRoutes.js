import { Router } from 'express';
import {
  firebaseLogin,
  getMe,
  login,
  resetPasswordWithToken,
  sendForgotPasswordOtp,
  signup,
  updateMe,
  verifyForgotPasswordOtp,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/firebase', firebaseLogin);
router.post('/forgot-password/send-otp', sendForgotPasswordOtp);
router.post('/forgot-password/verify-otp', verifyForgotPasswordOtp);
router.post('/forgot-password/reset', resetPasswordWithToken);
router.get('/me', requireAuth, getMe);
router.put('/me', requireAuth, updateMe);

export default router;
