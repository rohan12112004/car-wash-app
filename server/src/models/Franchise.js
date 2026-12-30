import mongoose from 'mongoose';

const franchiseSchema = new mongoose.Schema(
  {
    franchiseCode: { type: String, required: true, unique: true },
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'suspended', 'terminated'], default: 'active' },
    sourceInquiryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Inquiry' },
    approvedAt: Date,
  },
  { timestamps: true }
);

export const Franchise = mongoose.model('Franchise', franchiseSchema);
