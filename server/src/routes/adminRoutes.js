import express from 'express';
import { getDashboardStats, getAllUsers } from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

import {
  listFranchises,
  convertInquiry,
  addPincodes,
  updatePincode,
  updateFranchise,
  assignBooking,
} from '../controllers/franchiseAdminController.js';
import { validate } from '../middleware/validate.js';
import {
  convertInquirySchema,
  addPincodesSchema,
  updatePincodeSchema,
  updateFranchiseSchema,
  assignBookingSchema,
} from '../validators/franchiseValidators.js';

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/users', getAllUsers);
router.get('/franchises', listFranchises);
router.patch('/franchises/:id', validate(updateFranchiseSchema), updateFranchise);
router.post('/inquiries/:id/convert', validate(convertInquirySchema), convertInquiry);
router.post('/pincodes', validate(addPincodesSchema), addPincodes);
router.patch('/pincodes/:pincode', validate(updatePincodeSchema), updatePincode);
router.patch('/bookings/:id/franchise', validate(assignBookingSchema), assignBooking);

export default router;
