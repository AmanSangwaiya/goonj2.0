import { Router } from "express";
import { AuditLog } from "../models/AuditLog.js";
import { requireAdmin } from "../middleware/auth.js";
const router = Router();
router.get("/", requireAdmin, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    res.json(await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean());
  } catch (e) { next(e); }
});
export default router;
