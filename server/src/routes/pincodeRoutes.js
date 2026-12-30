import express from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getPincodeInfo } from '../services/territoryService.js';

const router = express.Router();

router.get('/:pincode', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getPincodeInfo(req.params.pincode) });
}));

export default router;
