import mongoose from 'mongoose';
import { Franchise } from '../models/Franchise.js';
import { FranchisePincode } from '../models/FranchisePincode.js';
import { Booking } from '../models/Booking.js';
import { Inquiry } from '../models/Inquiry.js';
import { User } from '../models/User.js';
import { Counter } from '../models/Counter.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { atomically } from '../utils/atomically.js';
import { collectedRevenue } from '../services/revenueService.js';

const unique = (list) => [...new Set(list)];

const getActiveFranchise = async (id) => {
  const franchise = await Franchise.findById(id);
  if (!franchise) throw new ApiError(404, 'Franchise not found');
  if (franchise.status !== 'active') throw new ApiError(409, 'Franchise is not active');
  return franchise;
};

export const listFranchises = asyncHandler(async (req, res) => {
  const [franchises, pincodes] = await Promise.all([
    Franchise.find({}).populate('ownerUserId', 'name email phone isActive').sort({ createdAt: -1 }),
    FranchisePincode.find({}).sort({ pincode: 1 }),
  ]);

  const data = await Promise.all(
    franchises.map(async (f) => ({
      ...f.toObject(),
      bookingCount: await Booking.countDocuments({ franchiseId: f._id }),
      revenue: await collectedRevenue({ franchiseId: f._id }),
    }))
  );

  res.json({ success: true, data: { franchises: data, pincodes } });
});

// Approve + convert: one inquiry -> one owner login -> one franchise -> many pincodes, all or nothing.
export const convertInquiry = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Inquiry not found');
  const { businessName, password } = req.body;
  const pincodes = unique(req.body.pincodes);

  // The unique indexes must exist before ownership is claimed.
  await Promise.all([User.init(), Franchise.init(), FranchisePincode.init()]);

  const result = await atomically(async (session, undo) => {
    const inquiry = await Inquiry.findById(req.params.id).session(session);
    if (!inquiry) throw new ApiError(404, 'Inquiry not found');
    if (inquiry.status === 'rejected') throw new ApiError(409, 'This inquiry was rejected');
    if (await Franchise.findOne({ sourceInquiryId: inquiry._id }).session(session)) {
      throw new ApiError(409, 'This inquiry has already been converted');
    }

    const taken = await FranchisePincode.find({
      pincode: { $in: pincodes },
      $or: [{ franchiseId: { $ne: null } }, { status: { $in: ['suspended', 'inactive'] } }],
    }).session(session);
    if (taken.length) throw new ApiError(409, `Not available: ${taken.map((t) => t.pincode).join(', ')}`);

    const email = inquiry.email.trim();
    let owner = await User.findOne({ email: { $in: [email, email.toLowerCase()] } }).session(session);
    if (owner) {
      if (owner.role !== 'user') throw new ApiError(409, `${email} already belongs to an ${owner.role} account`);
      // An existing customer account is upgraded. Its password is replaced, so that whoever
      // registered the address earlier does not automatically receive franchise access.
      const before = { role: owner.role, passwordHash: owner.passwordHash };
      const ownerId = owner._id;
      owner.role = 'franchise_owner';
      owner.passwordHash = password;
      owner.passwordChangedAt = new Date();
      owner.isActive = true;
      await owner.save({ session });
      undo.push(() => User.updateOne({ _id: ownerId }, { $set: before }));
    } else {
      owner = new User({ name: inquiry.name, email, phone: inquiry.phone, passwordHash: password, role: 'franchise_owner' });
      await owner.save({ session });
      undo.push(() => User.deleteOne({ _id: owner._id }));
    }

    const counter = await Counter.findByIdAndUpdate(
      'franchiseCode',
      { $inc: { seq: 1 } },
      { new: true, upsert: true, session }
    );
    const franchise = new Franchise({
      franchiseCode: `PRM-F${String(counter.seq).padStart(4, '0')}`,
      ownerUserId: owner._id,
      businessName,
      sourceInquiryId: inquiry._id,
      approvedAt: new Date(),
    });
    await franchise.save({ session });
    undo.push(() => Franchise.deleteOne({ _id: franchise._id }));

    for (const pincode of pincodes) {
      const entry = { action: 'assigned', toFranchiseId: franchise._id, by: req.user._id, at: new Date() };
      const existing = await FranchisePincode.findOne({ pincode }).session(session);
      if (!existing) {
        const created = new FranchisePincode({
          pincode, city: inquiry.city, state: inquiry.state, franchiseId: franchise._id,
          status: 'active', assignedAt: new Date(), history: [entry],
        });
        await created.save({ session });
        undo.push(() => FranchisePincode.deleteOne({ _id: created._id }));
        continue;
      }
      // Conditional update: fails if someone else took the pincode in the meantime.
      const claimed = await FranchisePincode.findOneAndUpdate(
        { _id: existing._id, franchiseId: null, status: { $in: ['available', 'reserved'] } },
        { $set: { franchiseId: franchise._id, status: 'active', assignedAt: new Date() }, $push: { history: entry }, $inc: { __v: 1 } },
        { new: true, session }
      );
      if (!claimed) throw new ApiError(409, `Not available: ${pincode}`);
      undo.push(() =>
        FranchisePincode.updateOne(
          { _id: existing._id },
          { $set: { franchiseId: null, status: existing.status }, $pull: { history: { toFranchiseId: franchise._id } } }
        )
      );
    }

    inquiry.status = 'converted';
    await inquiry.save({ session, validateModifiedOnly: true });
    return { franchise, ownerEmail: owner.email };
  });

  res.status(201).json({ success: true, data: result });
});

const changeTerritory = async (territory, changes, adminId) => {
  const { franchiseId, status, bookingEnabled, city, state } = changes;
  const from = territory.franchiseId;
  const log = (action, to) => territory.history.push({ action, fromFranchiseId: from, toFranchiseId: to, by: adminId });

  if (franchiseId !== undefined && String(franchiseId) !== String(from)) {
    if (franchiseId === null) {
      territory.franchiseId = null;
      territory.assignedAt = undefined;
      territory.status = 'available';
      log('released');
    } else {
      await getActiveFranchise(franchiseId);
      if (!from && !['available', 'reserved'].includes(territory.status)) {
        throw new ApiError(409, `Pincode ${territory.pincode} is ${territory.status}`);
      }
      territory.franchiseId = franchiseId;
      territory.assignedAt = new Date();
      territory.status = 'active';
      log(from ? 'transferred' : 'assigned', franchiseId);
    }
  }
  if (status && status !== territory.status) {
    territory.status = status;
    log(status, territory.franchiseId);
  }
  if (bookingEnabled !== undefined) territory.bookingEnabled = bookingEnabled;
  if (city !== undefined) territory.city = city;
  if (state !== undefined) territory.state = state;
  await territory.save();
};

// Adds pincodes, or assigns free ones to a franchise. Never takes a pincode away from an owner.
export const addPincodes = asyncHandler(async (req, res) => {
  const { pincodes, franchiseId, ...fields } = req.body;
  if (franchiseId) await getActiveFranchise(franchiseId);
  await FranchisePincode.init();

  const saved = [];
  const skipped = [];
  for (const pincode of unique(pincodes)) {
    let territory = await FranchisePincode.findOne({ pincode });
    if (territory && (!franchiseId || territory.franchiseId || !['available', 'reserved'].includes(territory.status))) {
      skipped.push(pincode);
      continue;
    }
    territory ||= new FranchisePincode({ pincode });
    await changeTerritory(
      territory,
      { ...fields, ...(franchiseId && { franchiseId, status: undefined }) },
      req.user._id
    );
    saved.push(pincode);
  }
  res.status(201).json({ success: true, data: { saved, skipped } });
});

export const updatePincode = asyncHandler(async (req, res) => {
  const territory = await FranchisePincode.findOne({ pincode: req.params.pincode });
  if (!territory) throw new ApiError(404, 'Pincode not configured');
  await changeTerritory(territory, req.body, req.user._id);
  res.json({ success: true, data: territory });
});

export const updateFranchise = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Franchise not found');
  const franchise = await Franchise.findById(req.params.id);
  if (!franchise) throw new ApiError(404, 'Franchise not found');
  const { businessName, status, owner } = req.body;

  if (owner) {
    const user = await User.findById(franchise.ownerUserId);
    if (!user) throw new ApiError(404, 'Owner account not found');
    if (owner.name) user.name = owner.name;
    if (owner.phone !== undefined) user.phone = owner.phone;
    if (owner.isActive !== undefined) user.isActive = owner.isActive;
    if (owner.password) {
      user.passwordHash = owner.password;
      user.passwordChangedAt = new Date();
    }
    await user.save();
  }

  if (businessName) franchise.businessName = businessName;
  if (status) franchise.status = status;
  await franchise.save();

  // Termination frees the territories. Past bookings keep their franchiseId.
  if (status === 'terminated') {
    for (const territory of await FranchisePincode.find({ franchiseId: franchise._id })) {
      await changeTerritory(territory, { franchiseId: null }, req.user._id);
    }
  }
  res.json({ success: true, data: franchise });
});

// Explicit admin (re)assignment of an unassigned or still-open booking.
export const assignBooking = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Booking not found');
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (booking.franchiseId && ['completed', 'cancelled'].includes(booking.status)) {
    throw new ApiError(409, 'A completed or cancelled booking keeps its original franchise');
  }

  const { franchiseId } = req.body;
  if (franchiseId) await getActiveFranchise(franchiseId);
  const territory = franchiseId && booking.pincode
    ? await FranchisePincode.findOne({ pincode: booking.pincode, franchiseId })
    : null;

  const set = { franchiseId: franchiseId || null, franchisePincodeId: territory?._id || null };
  const updated = await Booking.findByIdAndUpdate(
    booking._id,
    { $set: set, $push: { assignmentHistory: { fromFranchiseId: booking.franchiseId, toFranchiseId: franchiseId, by: req.user._id, at: new Date() } } },
    { new: true }
  );
  res.json({ success: true, data: updated });
});
