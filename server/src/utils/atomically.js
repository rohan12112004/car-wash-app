import mongoose from 'mongoose';
import { logger } from './logger.js';

/**
 * Runs `work(session, undo)` in a MongoDB transaction. Standalone servers have no
 * transactions, so there the work runs without one and the `undo` steps are
 * executed in reverse order if it fails.
 */
export const atomically = async (work) => {
  let session;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await work(session, []);
    });
    return result;
  } catch (err) {
    if (err.code !== 20 && !/Transaction numbers are only allowed/i.test(err.message)) throw err;
    const undo = [];
    try {
      return await work(null, undo);
    } catch (workErr) {
      for (const step of undo.reverse()) {
        await step().catch((e) => logger.error(`Rollback step failed: ${e.message}`));
      }
      throw workErr;
    }
  } finally {
    await session?.endSession();
  }
};
