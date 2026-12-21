/**
 * Announcement API with scheduled publishing, pinning and soft archive.
 * Supports JPG, JPEG, PNG, WebP, HEIC, HEIF and PDF uploads up to 20 MB.
 */

import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { audiencesFor } from "../utils/audience.js";

import { Announcement } from "../models/Announcement.js";
import { requireAdmin } from "../middleware/auth.js";

import {
  configureCloudinary,
  deleteCloudinaryImage,
  uploadBuffer,
} from "../utils/cloudinary.js";

import { writeAudit } from "../utils/audit.js";

const router = Router();

/**
 * Allowed upload types.
 */
const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
];

/**
 * Multer upload configuration.
 *
 * Files are kept in memory because we send req.file.buffer
 * directly to Cloudinary.
 */
const posterUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB
  },

  fileFilter: (_req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(
        new Error(
          "Only JPG, JPEG, PNG, WebP, HEIC, HEIF and PDF files are allowed."
        )
      );
    }

    cb(null, true);
  },
});

/**
 * PUBLIC
 * Get currently published announcements.
 */
// Only failed attempts count, so normal polling is never blocked.
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  skip: (req) => !req.get("x-access-code"),
});

router.get("/", codeLimiter, async (req, res, next) => {
  try {
    const now = new Date();

    const audiences = audiencesFor(req.get("x-access-code"));
    if (!audiences) {
      return res.status(401).json({ message: "Wrong access code." });
    }
    res.set("Cache-Control", "no-store");

    const announcements = await Announcement.find({
      // null also matches older announcements that have no audience field.
      audience: { $in: audiences },
      active: true,
      status: "Published",
      archivedAt: null,

      $and: [
        {
          $or: [
            { startsAt: null },
            { startsAt: { $lte: now } },
          ],
        },

        {
          $or: [
            { endsAt: null },
            { endsAt: { $gte: now } },
          ],
        },
      ],
    }).sort({
      pinned: -1,
      startsAt: -1,
      createdAt: -1,
    });

    res.json(announcements);
  } catch (error) {
    next(error);
  }
});

/**
 * ADMIN
 * Get all non-archived announcements.
 */
router.get(
  "/admin",
  requireAdmin,
  async (_req, res, next) => {
    try {
      const announcements = await Announcement.find({
        archivedAt: null,
      }).sort({
        pinned: -1,
        createdAt: -1,
      });

      res.json(announcements);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * ADMIN
 * Create a new announcement.
 */
router.post(
  "/",
  requireAdmin,
  posterUpload.single("image"),
  async (req, res, next) => {
    try {
      const title = String(req.body.title || "")
        .trim()
        .replace(/[<>]/g, "")
        .slice(0, 180);

      const message = String(req.body.message || "")
        .trim()
        .replace(/[<>]/g, "")
        .slice(0, 5000);

      /**
       * Validate required fields.
       */
      if (!title || !message) {
        return res.status(400).json({
          message: "Title and caption are required.",
        });
      }

      let imageUrl = "";
      let imagePublicId = "";

      /**
       * Upload attachment to Cloudinary.
       */
      if (req.file) {
        console.log("Announcement attachment received:", {
          name: req.file.originalname,
          type: req.file.mimetype,
          size: req.file.size,
          hasBuffer: Boolean(req.file.buffer),
          bufferSize: req.file.buffer?.length,
        });

        /**
         * Extra MIME validation.
         */
        if (!allowedMimeTypes.includes(req.file.mimetype)) {
          return res.status(400).json({
            message:
              "Only JPG, JPEG, PNG, WebP, HEIC, HEIF and PDF files are allowed.",
          });
        }

        /**
         * Make sure Cloudinary is configured.
         */
        if (!configureCloudinary()) {
          console.error(
            "Cloudinary is not configured correctly."
          );

          return res.status(500).json({
            message:
              "Image/file upload service is not configured correctly.",
          });
        }

        try {
          console.log("Starting Cloudinary upload...");

          const result = await uploadBuffer(
            req.file.buffer,
            "goonj/announcements"
          );

          if (!result?.secure_url || !result?.public_id) {
            console.error(
              "Cloudinary returned an invalid result:",
              result
            );

            return res.status(500).json({
              message:
                "Cloudinary did not return a valid file URL.",
            });
          }

          imageUrl = result.secure_url;
          imagePublicId = result.public_id;

          console.log(
            "Announcement attachment uploaded successfully:",
            {
              url: imageUrl,
              publicId: imagePublicId,
              resourceType: result.resource_type,
              format: result.format,
            }
          );
        } catch (uploadError) {
          console.error(
            "Announcement Cloudinary upload failed:",
            {
              message: uploadError?.message,
              httpCode: uploadError?.http_code,
              name: uploadError?.name,
            }
          );

          return res.status(500).json({
            message:
              "Failed to upload announcement attachment.",
            error:
              uploadError?.message ||
              "Unknown Cloudinary error",
          });
        }
      }

      /**
       * Announcement status.
       */
      const status = [
        "Draft",
        "Published",
      ].includes(req.body.status)
        ? req.body.status
        : "Published";

      /**
       * Create announcement in MongoDB.
       */
      const created =
        await Announcement.create({
          title,
          message,

          imageUrl,
          imagePublicId,

          active:
            req.body.active === undefined
              ? true
              : String(req.body.active) === "true",

          status,

          audience: req.body.audience || "public",

          pinned:
            String(req.body.pinned) === "true",

          startsAt:
            req.body.startsAt || null,

          endsAt:
            req.body.endsAt || null,
        });

      /**
       * Audit log.
       */
      await writeAudit(
        req,
        "CREATE",
        "Announcement",
        created._id,
        `Published ${created.title}`
      ).catch(() => {});

      res.status(201).json(created);
    } catch (error) {
      console.error(
        "Announcement creation error:",
        error
      );

      next(error);
    }
  }
);

/**
 * ADMIN
 * Update announcement fields.
 */
router.patch(
  "/:id",
  requireAdmin,
  async (req, res, next) => {
    try {
      const allowed = [
        "title",
        "message",
        "active",
        "status",
        "pinned",
        "audience",
        "startsAt",
        "endsAt",
        "type",
      ];

      const update = Object.fromEntries(
        Object.entries(
          req.body || {}
        ).filter(([key]) =>
          allowed.includes(key)
        )
      );

      const doc =
        await Announcement.findByIdAndUpdate(
          req.params.id,
          {
            $set: update,
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!doc) {
        return res.status(404).json({
          message: "Announcement not found.",
        });
      }

      await writeAudit(
        req,
        "UPDATE",
        "Announcement",
        doc._id,
        `Updated ${doc.title}`,
        {
          fields: Object.keys(update),
        }
      ).catch(() => {});

      res.json(doc);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * ADMIN
 * Permanently delete an announcement.
 *
 * Also deletes its Cloudinary attachment.
 */
router.delete(
  "/:id/permanent",
  requireAdmin,
  async (req, res, next) => {
    try {
      const item =
        await Announcement.findById(
          req.params.id
        );

      if (!item) {
        return res.status(404).json({
          message: "Announcement not found.",
        });
      }

      /**
       * Delete Cloudinary file if present.
       */
      if (item.imagePublicId) {
        try {
          await deleteCloudinaryImage(
            item.imagePublicId
          );
        } catch (error) {
          console.error(
            "Failed to delete announcement attachment:",
            error
          );
        }
      }

      await Announcement.deleteOne({
        _id: item._id,
      });

      await writeAudit(
        req,
        "DELETE",
        "Announcement",
        item._id,
        `Permanently deleted ${item.title}`
      ).catch(() => {});

      res.json({
        ok: true,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * ADMIN
 * Soft archive announcement.
 */
router.delete(
  "/:id",
  requireAdmin,
  async (req, res, next) => {
    try {
      const item =
        await Announcement.findByIdAndUpdate(
          req.params.id,
          {
            status: "Archived",
            active: false,
            archivedAt: new Date(),
          },
          {
            new: true,
          }
        );

      if (!item) {
        return res.status(404).json({
          message: "Announcement not found.",
        });
      }

      await writeAudit(
        req,
        "ARCHIVE",
        "Announcement",
        item._id,
        `Archived ${item.title}`
      ).catch(() => {});

      res.json({
        ok: true,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Multer-specific error handler.
 *
 * This gives the frontend a useful message instead of
 * a generic server error.
 */
router.use((error, _req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message:
          "File is too large. Maximum allowed size is 20 MB.",
      });
    }

    return res.status(400).json({
      message: error.message,
    });
  }

  if (
    error?.message?.includes(
      "Only JPG, JPEG, PNG, WebP, HEIC, HEIF and PDF"
    )
  ) {
    return res.status(400).json({
      message: error.message,
    });
  }

  next(error);
});

export default router;