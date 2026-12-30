import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, sparse: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    service: { type: String, required: true },
    category: { type: String, required: true },
    subType: { type: String },
    vehicleType: { type: String },
    date: { type: String, required: true },
    timeSlot: { type: String, required: true },
    city: { type: String },
    address: { type: String, required: true },
    // Optional so that bookings made before the franchise system stay valid.
    pincode: { type: String },
    franchiseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise' },
    franchisePincodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'FranchisePincode' },
    assignmentHistory: {
      type: [{ _id: false, fromFranchiseId: mongoose.Schema.Types.ObjectId, toFranchiseId: mongoose.Schema.Types.ObjectId, by: mongoose.Schema.Types.ObjectId, at: Date }],
      default: undefined,
    },
    specialInstructions: { type: String },
    contactName: { type: String, required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    amount: { type: Number, default: 499 },
  },
  { timestamps: true }
);

bookingSchema.index({ franchiseId: 1, createdAt: -1 });
bookingSchema.index({ pincode: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
