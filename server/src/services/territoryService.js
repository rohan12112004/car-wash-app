import { Franchise } from '../models/Franchise.js';
import { FranchisePincode } from '../models/FranchisePincode.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const PINCODE_RE = /^[1-9]\d{5}$/;

/** What the public may know about a pincode. Never exposes who owns it. */
export const getPincodeInfo = async (pincode) => {
  if (!PINCODE_RE.test(pincode)) throw new ApiError(400, 'Enter a valid 6-digit pincode');

  const territory = await FranchisePincode.findOne({ pincode });
  if (!territory) {
    return { pincode, status: 'unknown', canApply: false, serviceable: env.UNCONFIGURED_PINCODE_POLICY !== 'reject' };
  }

  let { status } = territory;
  let franchise = null;
  if (territory.franchiseId) {
    franchise = await Franchise.findById(territory.franchiseId);
    if (status === 'active' && franchise?.status !== 'active') status = 'suspended';
  }

  return {
    pincode,
    city: territory.city,
    status,
    canApply: status === 'available' && !territory.franchiseId,
    serviceable: territory.bookingEnabled && !['suspended', 'inactive'].includes(status),
  };
};

/** Decides, on the server, which franchise (if any) receives a new booking. */
export const resolveBookingTerritory = async (pincode) => {
  const info = await getPincodeInfo(pincode);
  if (!info.serviceable) {
    throw new ApiError(400, `Sorry, we do not currently serve pincode ${pincode}.`);
  }
  if (info.status === 'unknown') return {};

  const territory = await FranchisePincode.findOne({ pincode });
  return {
    franchisePincodeId: territory._id,
    ...(info.status === 'active' && { franchiseId: territory.franchiseId }),
  };
};
