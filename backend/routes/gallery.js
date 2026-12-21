/** Gallery upload API with safer file validation and soft archive. */
import { Router } from "express";
import multer from "multer";
import { GalleryImage } from "../models/GalleryImage.js";
import { requireAdmin } from "../middleware/auth.js";
import { configureCloudinary, deleteCloudinaryImage, saveBufferLocally, uploadBuffer } from "../utils/cloudinary.js";
import { isSupportedImageBuffer } from "../utils/images.js";
import { writeAudit } from "../utils/audit.js";
const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => ["image/jpeg", "image/png"].includes(file.mimetype) ? cb(null, true) : cb(new Error("Only PNG, JPG and JPEG files are allowed"))
});

router.get("/", async (_req, res, next) => {
  try { res.json(await GalleryImage.find({ archivedAt: null }).sort({ order: 1, createdAt: -1 })); }
  catch (e) { next(e); }
});
router.get("/admin", requireAdmin, async (_req, res, next) => {
  try { res.json(await GalleryImage.find({ archivedAt: null }).sort({ order: 1, createdAt: -1 })); }
  catch (e) { next(e); }
});
router.post("/upload", requireAdmin, upload.array("images", 20), async (req, res, next) => {
  try {
    if (!req.files?.length) return res.status(400).json({ message: "Choose at least one PNG/JPG/JPEG image." });
    if (req.files.some(file => !isSupportedImageBuffer(file.buffer))) return res.status(400).json({ message: "One or more files are not valid PNG/JPG/JPEG images." });
    const caption = String(req.body.caption || "").trim().replace(/[<>]/g, "").slice(0, 500);
    const event = String(req.body.event || "").trim().replace(/[<>]/g, "").slice(0, 120);
    const year = String(req.body.year || "").trim().slice(0, 20);
    const created = [], cloudinaryReady = configureCloudinary();
    for (const file of req.files) {
      if (cloudinaryReady) {
        const result = await uploadBuffer(file.buffer, "goonj/gallery");
        created.push(await GalleryImage.create({ url: result.secure_url, publicId: result.public_id, caption, event, year }));
      } else {
        const localPath = await saveBufferLocally(file.buffer, file.originalname, "gallery");
        created.push(await GalleryImage.create({ url: `${req.protocol}://${req.get("host")}${localPath}`, caption, event, year }));
      }
    }
    await writeAudit(req, "UPLOAD", "GalleryImage", created.map(x => x._id).join(","), `Uploaded ${created.length} gallery image(s)`).catch(() => {});
    res.status(201).json(created);
  } catch (e) { next(e); }
});
router.patch("/:id", requireAdmin, async (req, res, next) => {
  try {
    const allowed = ["caption", "event", "year", "featured", "order"];
    const update = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => allowed.includes(k)));
    const item = await GalleryImage.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!item) return res.status(404).json({ message: "Gallery image not found." });
    await writeAudit(req, "UPDATE", "GalleryImage", item._id, "Updated gallery image", { fields: Object.keys(update) }).catch(() => {});
    res.json(item);
  } catch (e) { next(e); }
});

router.delete("/:id/permanent", requireAdmin, async (req, res, next) => {
  try {
    const item = await GalleryImage.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Gallery image not found." });
    if (item.publicId) await deleteCloudinaryImage(item.publicId).catch(() => {});
    await GalleryImage.deleteOne({ _id: item._id });
    await writeAudit(req, "DELETE", "GalleryImage", item._id, "Permanently deleted gallery image").catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const item = await GalleryImage.findByIdAndUpdate(req.params.id, { archivedAt: new Date() }, { new: true });
    if (!item) return res.status(404).json({ message: "Gallery image not found." });
    await writeAudit(req, "ARCHIVE", "GalleryImage", item._id, "Archived gallery image").catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});
export default router;
