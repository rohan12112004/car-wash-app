import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  loadFranchise,
  getOverview,
  getFranchiseBookings,
  updateFranchiseBookingStatus,
} from '../controllers/franchisePortalController.js';

const router = express.Router();

router.use(protect, authorize('franchise_owner'), loadFranchise);

router.get('/dashboard', getOverview);
router.get('/bookings', getFranchiseBookings);
router.patch('/bookings/:id/status', updateFranchiseBookingStatus);

export default router;
