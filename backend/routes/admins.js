import { Router } from "express";
import bcrypt from "bcryptjs";
import { Admin } from "../models/Admin.js";
import { requireAdmin } from "../middleware/auth.js";
import { writeAudit } from "../utils/audit.js";

const router = Router();
router.use(requireAdmin);

router.get("/", async (_req, res, next) => {
  try { res.json(await Admin.find().select("name email role active lastLoginAt createdAt").sort({ createdAt: 1 })); }
  catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    if (req.admin.role !== "owner") return res.status(403).json({ message: "Only the owner can add admins." });
    const name = String(req.body?.name || "Goonj Admin").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || password.length < 8) return res.status(400).json({ message: "Use a valid email and a password of at least 8 characters." });
    const created = await Admin.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: "admin" });
    await writeAudit(req, "CREATE", "Admin", created._id, `Added admin ${email}`).catch(() => {});
    res.status(201).json({ _id: created._id, name: created.name, email: created.email, role: created.role, active: created.active });
  } catch (e) {
    if (e?.code === 11000) return res.status(409).json({ message: "An admin with that email already exists." });
    next(e);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    if (req.admin.role !== "owner") return res.status(403).json({ message: "Only the owner can change admin access." });
    if (String(req.params.id) === String(req.admin.sub) && req.body.active === false) return res.status(400).json({ message: "You cannot deactivate your own account." });
    const update = {};
    if (typeof req.body.active === "boolean") update.active = req.body.active;
    if (req.body.name) update.name = String(req.body.name).trim();
    if (req.body.password) {
      if (String(req.body.password).length < 8) return res.status(400).json({ message: "Password must be at least 8 characters." });
      update.passwordHash = await bcrypt.hash(String(req.body.password), 12);
    }
    const doc = await Admin.findByIdAndUpdate(req.params.id, { $set: update }, { new: true }).select("name email role active lastLoginAt createdAt");
    if (!doc) return res.status(404).json({ message: "Admin not found." });
    await writeAudit(req, "UPDATE", "Admin", doc._id, `Updated admin ${doc.email}`, { fields: Object.keys(update) }).catch(() => {});
    res.json(doc);
  } catch (e) { next(e); }
});

export default router;
