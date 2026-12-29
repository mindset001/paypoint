const express = require('express');
const router = express.Router();
const ctrl = require('./auth.controller');
const { validate } = require('../../middlewares/validate.middleware');
const { authenticate } = require('../../middlewares/auth.middleware');
const {
  registerValidator,
  loginValidator,
  verifyOtpValidator,
  setPinValidator,
  refreshValidator,
} = require('./auth.validator');
const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many attempts, try again later.' },
});

// verify-otp/resend-otp were sharing authLimiter's 10-per-15min budget with
// register/login/password-reset. One normal signup (register -> mistype ->
// resend -> verify) could burn through the whole budget, so genuine OTP
// attempts right after started getting a generic 429 that looked like a
// broken OTP flow. A 6-digit single-use code doesn't need as tight a cap.
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many attempts, try again later.' },
});

router.post('/register', authLimiter, registerValidator, validate, ctrl.register);
router.post('/verify-otp', otpLimiter, verifyOtpValidator, validate, ctrl.verifyOtp);
router.post('/resend-otp', otpLimiter, ctrl.resendOtp);
router.post('/login', authLimiter, loginValidator, validate, ctrl.login);
router.post('/staff-login/verify', authLimiter, ctrl.verifyStaffLogin);
router.post('/google', authLimiter, ctrl.googleAuth);
router.post('/apple', authLimiter, ctrl.appleAuth);
router.post('/add-phone', authenticate, ctrl.addPhone);
router.post('/refresh', refreshValidator, validate, ctrl.refresh);
// Checked when turning on fingerprint payments. Keyed by user, and tight:
// short PINs must not be guessable through this.
const verifyPinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => String(req.user._id),
  message: { success: false, message: 'Too many attempts, try again later.' },
});
router.post('/verify-pin', authenticate, verifyPinLimiter, ctrl.verifyPin);
router.post('/set-pin', authenticate, setPinValidator, validate, ctrl.setPin);
router.post('/logout', authenticate, ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.post('/forgot-password', authLimiter, ctrl.forgotPassword);
router.post('/reset-password', otpLimiter, ctrl.resetPassword);
router.patch('/change-password', authenticate, ctrl.changePassword);
router.post('/change-password/confirm', otpLimiter, authenticate, ctrl.confirmChangePassword);
router.patch('/change-pin', authenticate, ctrl.changePin);
router.post('/change-pin/confirm', otpLimiter, authenticate, ctrl.confirmChangePin);
router.post('/forgot-pin', authLimiter, authenticate, ctrl.forgotPin);
router.post('/reset-pin', otpLimiter, authenticate, ctrl.resetPin);
router.get('/avatar', authenticate, ctrl.getAvatar);
router.put('/avatar', authenticate, ctrl.setAvatar);
router.delete('/avatar', authenticate, ctrl.removeAvatar);
router.patch('/profile', authenticate, ctrl.updateProfile);
router.post('/delete-account', authLimiter, authenticate, ctrl.requestAccountDeletion);
router.post('/delete-account/cancel', authenticate, ctrl.cancelAccountDeletion);
// Every face check is a paid Dojah call.
const faceLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => String(req.user._id),
  skip: (req) => !req.body?.selfie,
  message: { success: false, message: 'Too many face checks. Try again in an hour.' },
});
router.get('/face-status', authenticate, ctrl.getFaceStatus);
router.post('/face-verify', authenticate, faceLimiter, ctrl.faceVerify);
router.post('/kyc', authenticate, faceLimiter, ctrl.submitKyc);

module.exports = router;
