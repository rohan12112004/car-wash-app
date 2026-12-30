import express from 'express';
import {
  createInquiry,
  getAllInquiries,
  updateInquiryStatus,
  deleteInquiry,
} from '../controllers/inquiryController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createInquirySchema } from '../validators/inquiryValidators.js';
import { generalFormLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();
const adminOnly = [protect, authorize('admin')];

router.post('/', generalFormLimiter, validate(createInquirySchema), createInquiry);
router.get('/', adminOnly, getAllInquiries);
router.patch('/:id', adminOnly, updateInquiryStatus);
router.delete('/:id', adminOnly, deleteInquiry);

export default router;
