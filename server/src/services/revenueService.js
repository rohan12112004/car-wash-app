import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';

/** Money actually collected: payments with status "paid". Refunded and failed payments are excluded. */
export const collectedRevenue = async (bookingFilter) => {
  const ids = await Booking.find(bookingFilter).distinct('_id');
  if (!ids.length) return 0;
  const [row] = await Payment.aggregate([
    { $match: { status: 'paid', booking: { $in: ids } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return row?.total || 0;
};
