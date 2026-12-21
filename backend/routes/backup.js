import { Router } from "express";
import { requireAdmin } from "../middleware/auth.js";
import { RecruitmentCycle } from "../models/RecruitmentCycle.js";
import { Registration } from "../models/Registration.js";
import { Announcement } from "../models/Announcement.js";
import { GalleryImage } from "../models/GalleryImage.js";
import { ContactMessage } from "../models/ContactMessage.js";
import { ClubSettings } from "../models/ClubSettings.js";
import { SiteItem } from "../models/SiteItem.js";
import { writeAudit } from "../utils/audit.js";

const router = Router();
router.get("/export", requireAdmin, async (req, res, next) => {
  try {
    const [settings, cycles, registrations, announcements, gallery, messages, content] = await Promise.all([
      ClubSettings.find().lean(), RecruitmentCycle.find().lean(), Registration.find().lean(),
      Announcement.find().lean(), GalleryImage.find().lean(), ContactMessage.find().lean(), SiteItem.find().lean()
    ]);
    await writeAudit(req, "EXPORT", "Backup", "", "Exported CMS backup").catch(() => {});
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename=goonj-backup-${new Date().toISOString().slice(0, 10)}.json`);
    res.send(JSON.stringify({ exportedAt: new Date().toISOString(), settings, cycles, registrations, announcements, gallery, messages, content }, null, 2));
  } catch (e) { next(e); }
});
export default router;
