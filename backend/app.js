import express from "express";
import path from "node:path";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admins.js";
import auditRoutes from "./routes/audit.js";
import cycleRoutes from "./routes/cycles.js";
import settingsRoutes from "./routes/settings.js";
import registrationRoutes from "./routes/registrations.js";
import galleryRoutes from "./routes/gallery.js";
import announcementRoutes from "./routes/announcements.js";
import messageRoutes from "./routes/messages.js";
import backupRoutes from "./routes/backup.js";
import contentRoutes from "./routes/content.js";

export function createApp() {
  const app = express();
  const allowed = (process.env.FRONTEND_URL || "http://localhost:5173").split(",").map(v => v.trim()).filter(Boolean);

  // Security defaults: CSP is disabled because the existing public site loads
  // remote/social media assets. Other Helmet protections remain enabled.
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  app.disable("x-powered-by");
  app.use(cors({
    origin(origin, cb) {
      if (!origin || allowed.includes(origin)) return cb(null, true);
      cb(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Access-Code"]
  }));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  // General API abuse protection. Login has its own stricter limiter.
  app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 2000, standardHeaders: true, legacyHeaders: false }));

  // Local-development image fallback. Production uploads should use Cloudinary.
  app.use("/uploads", express.static(path.resolve("uploads"), { maxAge: "1d" }));
  app.get("/api/health", (_req, res) => res.json({
    ok: true,
    service: "Goonj API",
    apiVersion: "2026-12-21-hardcoded-landing-photos",
  }));
  app.use("/api/auth", authRoutes);
  app.use("/api/admins", adminRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/cycles", cycleRoutes);
  app.use("/api/settings", settingsRoutes);
  app.use("/api/registrations", registrationRoutes);
  app.use("/api/gallery", galleryRoutes);
  app.use("/api/announcements", announcementRoutes);
  app.use("/api/messages", messageRoutes);
  app.use("/api/backup", backupRoutes);
  app.use("/api/content", contentRoutes);

  // Return JSON for unknown API paths so deployment/path mismatches are easy to diagnose.
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({
        message: "API endpoint not found.",
        path: req.path,
        hint: "Confirm the latest backend revision is deployed and the Render service root directory is backend.",
      });
    }
    next();
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    if (err?.name === "MulterError") return res.status(400).json({ message: err.message });
    if (err?.message === "Only PNG, JPG and JPEG files are allowed") return res.status(400).json({ message: err.message });
    if (err?.message === "Origin not allowed by CORS") return res.status(403).json({ message: err.message });
    res.status(err?.status || 500).json({ message: err.message || "Server error" });
  });
  return app;
}
