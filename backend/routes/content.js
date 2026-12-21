
import { Router } from "express";
import multer from "multer";
import { SiteItem } from "../models/SiteItem.js";
import { requireAdmin } from "../middleware/auth.js";
import {
  configureCloudinary,
  deleteCloudinaryImage,
  saveBufferLocally,
  uploadBuffer
} from "../utils/cloudinary.js";
import { isSupportedImageBuffer } from "../utils/images.js";
import { writeAudit } from "../utils/audit.js";
import { sortTeamMembers } from "../utils/teamSorting.js";

const router = Router();

const TYPES = [
  "hero",
  "event",
  "team",
  "alumni",
  "achievement",
  "coordinator"
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    ["image/jpeg", "image/png"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("Only PNG, JPG and JPEG files are allowed"))
});

const clean = (value, max = 1500) =>
  String(value ?? "").trim().replace(/[<>]/g, "").slice(0, max);

// Existing public-site people that originally lived only in JSX.
// Admin can import these once into MongoDB. After import, Team/Coordinator
// components treat MongoDB as the source of truth.
const CURRENT_COORDINATOR_SEED = [
  {
    name: "Dr. Aarti Deveshwar",
    role: "Assistant Professor",
    department: "Department of Management Studies",
    imageUrl: "/cms-seed/aarti.png",
    order: 1,
    description: "The hard work, dedication, and continuous support of our teachers have played a very important role in shaping and strengthening our society. Their guidance and encouragement have helped us grow, learn, and move forward with confidence, making our society what it is today."
  },
  {
    name: "Dr. Kavita Rathi",
    role: "Associate Professor",
    department: "Department of Computer Science Engineering",
    imageUrl: "/cms-seed/kavita.png",
    order: 2,
    description: "The constant efforts, mentorship, and support of our teachers have been instrumental in the development of our society. Their guidance has encouraged us to improve, evolve, and work together, laying a strong foundation for everything we achieve today."
  }
];

router.get("/admin/all", requireAdmin, async (_req, res, next) => {
  try {
    res.json(
      await SiteItem.find({ archivedAt: null })
        .sort({ type: 1, order: 1, createdAt: -1 })
    );
  } catch (e) {
    next(e);
  }
});

// Public components use this endpoint to know whether a content type
// has been migrated to the CMS.
router.get("/managed/:type", async (req, res, next) => {
  try {
    if (!TYPES.includes(req.params.type)) {
      return res.status(400).json({ message: "Unknown content type." });
    }

    const managed = await SiteItem.exists({
      type: req.params.type
    });

    let items = await SiteItem.find({
      type: req.params.type,
      active: true,
      archivedAt: null
    }).sort({ order: 1, createdAt: -1 });

    if (req.params.type === "team") {
      items = sortTeamMembers(items);
    }

    res.json({
      managed: Boolean(managed),
      items
    });
  } catch (e) {
    next(e);
  }
});

// One-time migration helper for existing people.
router.post("/seed-current-people", requireAdmin, async (req, res, next) => {
  try {
    let created = 0;

    for (const [type, list] of [
      ["coordinator", CURRENT_COORDINATOR_SEED]
    ]) {
      for (const seed of list) {
        const exists = await SiteItem.findOne({
          type,
          name: {
            $regex: `^${seed.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
            $options: "i"
          }
        });

        if (exists) continue;

        await SiteItem.create({
          type,
          active: true,
          archivedAt: null,
          ...seed
        });

        created += 1;
      }
    }

    await writeAudit(
      req,
      "IMPORT",
      "SiteItem",
      null,
      `Imported ${created} existing coordinator records into CMS`
    ).catch(() => {});

    res.json({ ok: true, created });
  } catch (e) {
    next(e);
  }
});

router.get("/:type", async (req, res, next) => {
  try {
    if (!TYPES.includes(req.params.type)) {
      return res.status(400).json({ message: "Unknown content type." });
    }

    let items = await SiteItem.find({
      type: req.params.type,
      active: true,
      archivedAt: null
    }).sort({ order: 1, createdAt: -1 });

    if (req.params.type === "team") {
      items = sortTeamMembers(items);
    }

    res.json(items);
  } catch (e) {
    next(e);
  }
});

router.post("/", requireAdmin, upload.single("image"), async (req, res, next) => {
  try {
    const type = clean(req.body.type, 30).toLowerCase();

    if (!TYPES.includes(type)) {
      return res.status(400).json({ message: "Choose a valid content type." });
    }

    if (req.file && !isSupportedImageBuffer(req.file.buffer)) {
      return res.status(400).json({
        message: "The uploaded file is not a valid PNG/JPG/JPEG image."
      });
    }

    let imageUrl = "";
    let imagePublicId = "";

    if (req.file) {
      if (configureCloudinary()) {
        const result = await uploadBuffer(req.file.buffer, `goonj/${type}`);
        imageUrl = result.secure_url;
        imagePublicId = result.public_id;
      } else {
        const localPath = await saveBufferLocally(
          req.file.buffer,
          req.file.originalname,
          type
        );

        imageUrl = `${req.protocol}://${req.get("host")}${localPath}`;
      }
    }

    const fields = [
      "title",
      "name",
      "subtitle",
      "description",
      "date",
      "venue",
      "year",
      "role",
      "instrument",
      "department",
      "category",
      "batch"
    ];

    const payload = {
      type,
      imageUrl,
      imagePublicId,
      active: req.body.active === undefined
        ? true
        : String(req.body.active) === "true",
      order: Number(req.body.order) || 0
    };

    fields.forEach(key => {
      payload[key] = clean(
        req.body[key],
        key === "description" ? 5000 : 500
      );
    });

    // A new team member without an explicit position goes to the end.
    if (type === "team" && !(payload.order > 0)) {
      const last = await SiteItem.findOne({ type: "team" }).sort({ order: -1 });
      payload.order = (last?.order > 0 ? last.order : 0) + 1;
    }

    const item = await SiteItem.create(payload);

    await writeAudit(
      req,
      "CREATE",
      "SiteItem",
      item._id,
      `Added ${type} content`
    ).catch(() => {});

    res.status(201).json(item);
  } catch (e) {
    next(e);
  }
});

router.patch("/:id", requireAdmin, upload.single("image"), async (req, res, next) => {
  try {
    const item = await SiteItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Content item not found." });
    }

    const allowed = [
      "title",
      "name",
      "subtitle",
      "description",
      "date",
      "venue",
      "year",
      "role",
      "instrument",
      "department",
      "category",
      "batch",
      "active",
      "order"
    ];

    for (const key of allowed) {
      if (req.body?.[key] === undefined) continue;

      if (key === "active") {
        item.active =
          String(req.body[key]) === "true" || req.body[key] === true;
      } else if (key === "order") {
        item.order = Number(req.body[key]) || 0;
      } else {
        item[key] = clean(
          req.body[key],
          key === "description" ? 5000 : 500
        );
      }
    }

    // Replace the image only after the new image is safely stored.
    if (req.file) {
      if (!isSupportedImageBuffer(req.file.buffer)) {
        return res.status(400).json({
          message: "The uploaded file is not a valid PNG/JPG/JPEG image."
        });
      }

      const oldPublicId = item.imagePublicId;

      if (configureCloudinary()) {
        const result = await uploadBuffer(req.file.buffer, `goonj/${item.type}`);
        item.imageUrl = result.secure_url;
        item.imagePublicId = result.public_id;
      } else {
        const localPath = await saveBufferLocally(
          req.file.buffer,
          req.file.originalname,
          item.type
        );

        item.imageUrl = `${req.protocol}://${req.get("host")}${localPath}`;
        item.imagePublicId = "";
      }

      if (oldPublicId) {
        await deleteCloudinaryImage(oldPublicId).catch(() => {});
      }
    }

    await item.save();

    await writeAudit(
      req,
      "UPDATE",
      "SiteItem",
      item._id,
      `Updated ${item.type} content`,
      {
        fields: Object.keys(req.body || {}),
        imageReplaced: Boolean(req.file)
      }
    ).catch(() => {});

    res.json(item);
  } catch (e) {
    next(e);
  }
});

router.post("/:id/move-to-alumni", requireAdmin, async (req, res, next) => {
  try {
    const batch = clean(req.body?.batch, 80);
    const item = await SiteItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Content item not found." });
    }

    if (item.type !== "team") {
      return res.status(400).json({
        message: "Only team members can be moved to alumni."
      });
    }

    item.type = "alumni";
    item.batch = batch || item.batch || item.year || "";
    item.role = "";

    await item.save();

    await writeAudit(
      req,
      "MOVE",
      "SiteItem",
      item._id,
      `Moved ${item.name || item.title} from team to alumni`
    ).catch(() => {});

    res.json(item);
  } catch (e) {
    next(e);
  }
});

router.delete("/:id/permanent", requireAdmin, async (req, res, next) => {
  try {
    const item = await SiteItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Content item not found." });
    }

    if (item.imagePublicId) {
      await deleteCloudinaryImage(item.imagePublicId).catch(() => {});
    }

    await SiteItem.deleteOne({ _id: item._id });

    await writeAudit(
      req,
      "DELETE",
      "SiteItem",
      item._id,
      `Permanently deleted ${item.type} content`
    ).catch(() => {});

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const item = await SiteItem.findByIdAndUpdate(
      req.params.id,
      {
        active: false,
        archivedAt: new Date()
      },
      { new: true }
    );

    if (!item) {
      return res.status(404).json({ message: "Content item not found." });
    }

    await writeAudit(
      req,
      "ARCHIVE",
      "SiteItem",
      item._id,
      `Archived ${item.type} content`
    ).catch(() => {});

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
