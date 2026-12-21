import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { Admin } from "../models/Admin.js";
import { requireAdmin } from "../middleware/auth.js";
import { writeAudit } from "../utils/audit.js";

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

export async function ensureBootstrapAdmin() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "");
  if (!email || !password) return;
  if (await Admin.exists({ email })) return;
  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.create({ name: "Goonj Owner", email, passwordHash, role: "owner" });
  console.log(`Bootstrap admin created for ${email}`);
}

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const admin = await Admin.findOne({ email, active: true });
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ message: "Invalid admin credentials" });
    }
    admin.lastLoginAt = new Date();
    await admin.save();
    const token = jwt.sign({ sub: admin._id.toString(), email: admin.email, role: admin.role }, process.env.JWT_SECRET, { expiresIn: "8h" });
    await writeAudit({ admin: { email: admin.email } }, "LOGIN", "Admin", admin._id, "Admin signed in").catch(() => {});
    res.json({ token, admin: { id: admin._id, email: admin.email, name: admin.name, role: admin.role } });
  } catch (e) { next(e); }
});

router.get("/me", requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.sub).select("name email role active lastLoginAt").lean();
    if (!admin?.active) return res.status(401).json({ message: "Admin account is inactive." });
    res.json(admin);
  } catch (e) { next(e); }
});

export default router;
