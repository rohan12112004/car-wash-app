import mongoose from 'mongoose';

// Territory ownership (not booking data). One document per pincode, so a pincode can have only one owner.
const franchisePincodeSchema = new mongoose.Schema(
  {
    pincode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
    city: String,
    state: String,
    franchiseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null },
    status: { type: String, enum: ['available', 'reserved', 'active', 'suspended', 'inactive'], default: 'available' },
    bookingEnabled: { type: Boolean, default: true },
    assignedAt: Date,
    history: [
      {
        _id: false,
        action: String,
        fromFranchiseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise' },
        toFranchiseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise' },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, optimisticConcurrency: true }
);

franchisePincodeSchema.index({ pincode: 1 }, { unique: true });
franchisePincodeSchema.index({ franchiseId: 1 });

franchisePincodeSchema.pre('validate', function () {
  if (this.status === 'active' && !this.franchiseId) this.invalidate('franchiseId', 'An active pincode needs a franchise');
  if (['available', 'reserved'].includes(this.status) && this.franchiseId) {
    this.invalidate('status', `A pincode owned by a franchise cannot be ${this.status}`);
  }
});

export const FranchisePincode = mongoose.model('FranchisePincode', franchisePincodeSchema);
