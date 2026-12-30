import mongoose from 'mongoose';
import { Franchise } from '../models/Franchise.js';
import { FranchisePincode } from '../models/FranchisePincode.js';
import { Booking } from '../models/Booking.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { collectedRevenue } from '../services/revenueService.js';
import { PINCODE_RE } from '../services/territoryService.js';

const STATUSES = ['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'];

// Franchise identity always comes from the logged-in user, never from the request.
export const loadFranchise = asyncHandler(async (req, res, next) => {
  const franchise = await Franchise.findOne({ ownerUserId: req.user._id });
  if (!franchise || franchise.status === 'terminated') throw new ApiError(403, 'No active franchise for this account');
  req.franchise = franchise;
  next();
});

const scope = (req) => ({
  franchiseId: req.franchise._id,
  ...(PINCODE_RE.test(req.query.pincode) && { pincode: req.query.pincode }),
});

// Only the fields an owner needs. The phone number is withheld once a job is closed.
const toOwnerView = (b) => ({
  _id: b._id,
  orderId: b.orderId,
  contactName: b.contactName,
  ...(!['completed', 'cancelled'].includes(b.status) && { contactPhone: b.contactPhone }),
  service: b.service,
  address: b.address,
  city: b.city,
  pincode: b.pincode,
  date: b.date,
  timeSlot: b.timeSlot,
  amount: b.amount,
  paymentStatus: b.paymentStatus,
  status: b.status,
});

export const getOverview = asyncHandler(async (req, res) => {
  const filter = scope(req);
  const [bookings, territories, historical, revenue] = await Promise.all([
    Booking.find(filter).select('status amount'),
    FranchisePincode.find({ franchiseId: req.franchise._id }).sort({ pincode: 1 }),
    Booking.find({ franchiseId: req.franchise._id }).distinct('pincode'),
    collectedRevenue(filter),
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, bookings.filter((b) => b.status === s).length]));

  res.json({
    success: true,
    data: {
      franchise: {
        franchiseCode: req.franchise.franchiseCode,
        businessName: req.franchise.businessName,
        status: req.franchise.status,
      },
      pincodes: territories.map(({ pincode, city, status }) => ({ pincode, city, status })),
      filterPincodes: [...new Set([...territories.map((t) => t.pincode), ...historical.filter(Boolean)])].sort(),
      stats: { total: bookings.length, ...counts, revenue },
    },
  });
});

export const getFranchiseBookings = asyncHandler(async (req, res) => {
  const filter = scope(req);
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const bookings = await Booking.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data: bookings.map(toOwnerView) });
});

export const updateFranchiseBookingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) throw new ApiError(400, 'Invalid booking status');
  if (req.franchise.status !== 'active') throw new ApiError(403, 'Your franchise is suspended: bookings are read-only');
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Booking not found');

  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, franchiseId: req.franchise._id },
    { status },
    { new: true, runValidators: true }
  );
  if (!booking) throw new ApiError(404, 'Booking not found');
  res.json({ success: true, data: toOwnerView(booking) });
});
