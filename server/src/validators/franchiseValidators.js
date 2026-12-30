import { z } from 'zod';

const pincode = z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const password = z.string().min(8, 'Password must be at least 8 characters');
const territoryStatus = z.enum(['available', 'reserved', 'active', 'suspended', 'inactive']);

export const convertInquirySchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required'),
  password,
  pincodes: z.array(pincode).min(1, 'Add at least one pincode').max(100),
});

export const addPincodesSchema = z.object({
  pincodes: z.array(pincode).min(1, 'Add at least one pincode').max(200),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  bookingEnabled: z.boolean().optional(),
  status: z.enum(['available', 'reserved', 'inactive']).optional(),
  franchiseId: objectId.optional(),
});

export const updatePincodeSchema = z.object({
  franchiseId: objectId.nullable().optional(),
  status: territoryStatus.optional(),
  bookingEnabled: z.boolean().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
});

export const updateFranchiseSchema = z.object({
  businessName: z.string().trim().min(2).optional(),
  status: z.enum(['active', 'suspended', 'terminated']).optional(),
  owner: z
    .object({
      name: z.string().trim().min(2).optional(),
      phone: z.string().trim().optional(),
      isActive: z.boolean().optional(),
      password: password.optional(),
    })
    .optional(),
});

export const assignBookingSchema = z.object({ franchiseId: objectId.nullable() });
