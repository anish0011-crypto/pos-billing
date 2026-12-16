import express from 'express';
import ShopSettings from '../models/ShopSettings.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    let settings = await ShopSettings.findOne().lean();
    if (!settings) {
      settings = await ShopSettings.create({});
    }
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

router.put('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    let settings = await ShopSettings.findOne();
    if (!settings) {
      settings = new ShopSettings(req.body);
    } else {
      Object.assign(settings, req.body);
    }
    await settings.save();
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

export default router;
