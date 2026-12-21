import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ContactMessage } from "../models/ContactMessage.js";
import { requireAdmin } from "../middleware/auth.js";
import { writeAudit } from "../utils/audit.js";
import { sendContactMail } from "../utils/mail.js";

const router = Router();
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many messages. Please wait before trying again." }
});
const clean = (v, max) => String(v ?? "").trim().replace(/[<>]/g, "").slice(0, max);

router.post("/", contactLimiter, async (req, res, next) => {
  try {
    if (req.body?.website) return res.status(400).json({ message: "Invalid submission." });
    const payload = {
      name: clean(req.body?.name, 120),
      email: clean(req.body?.email, 160).toLowerCase(),
      message: clean(req.body?.message, 5000)
    };
    if (!payload.name || !payload.email || !payload.message) {
      return res.status(400).json({ message: "Name, email and message are required." });
    }
    if (!/^\S+@\S+\.\S+$/.test(payload.email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (payload.name.length < 2 || payload.message.length < 5) {
      return res.status(400).json({ message: "Please enter a valid name and a message of at least 5 characters." });
    }
    // Do not report success unless the provider accepts the email.
    await sendContactMail(payload);
    await ContactMessage.create(payload);
    res.status(201).json({ ok: true, message: "Your message was accepted for delivery. Thank you for contacting Goonj Society." });
  } catch (e) {
    if (/not been configured|not configured|Email delivery is not configured|Email provider rejected/.test(e.message || "")) {
      return res.status(503).json({ message: "We couldn't send your message right now. Please try again later." });
    }
    next(e);
  }
});

router.get("/", requireAdmin, async (_req, res, next) => {
  try { res.json(await ContactMessage.find().sort({ createdAt: -1 })); }
  catch (e) { next(e); }
});
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    await ContactMessage.findByIdAndDelete(req.params.id);
    await writeAudit(req, "DELETE", "ContactMessage", req.params.id, "Deleted contact message").catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});
export default router;
