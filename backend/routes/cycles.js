import { Router } from "express";
import { RecruitmentCycle } from "../models/RecruitmentCycle.js";
import { Registration } from "../models/Registration.js";
import { ClubSettings } from "../models/ClubSettings.js";
import { requireAdmin } from "../middleware/auth.js";
import { writeAudit } from "../utils/audit.js";

const router = Router();

function normalizeGoogleFormUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    const allowedHost = url.hostname === "forms.gle" ||
      url.hostname === "docs.google.com" ||
      url.hostname.endsWith(".google.com");
    if (url.protocol !== "https:" || !allowedHost) return null;
    return url.toString();
  } catch {
    return null;
  }
}


function isOpenNow(cycle) {
  if (!cycle || cycle.status !== "Open") return false;
  const now = new Date();
  if (cycle.opensAt && new Date(cycle.opensAt) > now) return false;
  if (cycle.closesAt && new Date(cycle.closesAt) < now) return false;
  return true;
}

router.get("/active", async (_req, res, next) => {
  try {
    const settings = await ClubSettings.findOne({ key: "main" }).lean();
    const cycle = settings?.activeCycleId
      ? await RecruitmentCycle.findById(settings.activeCycleId).lean()
      : await RecruitmentCycle.findOne({ status: "Open" }).sort({ createdAt: -1 }).lean();
    if (!cycle) return res.json(null);
    res.json({ ...cycle, registrationOpen: isOpenNow(cycle) });
  } catch (e) { next(e); }
});

router.get("/", requireAdmin, async (_req, res, next) => {
  try { res.json(await RecruitmentCycle.find().sort({ createdAt: -1 })); }
  catch (e) { next(e); }
});

router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!String(body.name || "").trim()) return res.status(400).json({ message: "Cycle name is required." });
    const cycle = await RecruitmentCycle.create({
      name: String(body.name).trim(),
      status: body.status || "Draft",
      registrationTitle: body.registrationTitle,
      registrationMode: ["website", "google", "closed"].includes(body.registrationMode) ? body.registrationMode : "website",
      googleFormUrl: normalizeGoogleFormUrl(body.googleFormUrl) || "",
      registrationDescription: body.registrationDescription,
      confirmationMessage: body.confirmationMessage,
      reportingNote: body.reportingNote,
      availableRoles: body.availableRoles,
      roleAuditions: body.roleAuditions,
      customFields: body.customFields,
      opensAt: body.opensAt || null,
      closesAt: body.closesAt || null
    });
    await writeAudit(req, "CREATE", "RecruitmentCycle", cycle._id, `Created cycle ${cycle.name}`).catch(() => {});
    res.status(201).json(cycle);
  } catch (e) { next(e); }
});

router.patch("/:id", requireAdmin, async (req, res, next) => {
  try {
    const allowed = ["name", "status", "registrationMode", "googleFormUrl", "registrationTitle", "registrationDescription", "confirmationMessage", "reportingNote", "availableRoles", "roleAuditions", "customFields", "opensAt", "closesAt"];
    const update = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowed.includes(key)));
    if ("registrationMode" in update && !["website", "google", "closed"].includes(update.registrationMode)) {
      return res.status(400).json({ message: "Choose Website Form, Google Form, or Closed." });
    }
    if ("googleFormUrl" in update) {
      const normalized = normalizeGoogleFormUrl(update.googleFormUrl);
      if (normalized === null) return res.status(400).json({ message: "Enter a valid HTTPS Google Form link." });
      update.googleFormUrl = normalized;
    }
    if (update.status === "Archived") update.archivedAt = new Date();
    const cycle = await RecruitmentCycle.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!cycle) return res.status(404).json({ message: "Recruitment cycle not found." });
    await writeAudit(req, "UPDATE", "RecruitmentCycle", cycle._id, `Updated cycle ${cycle.name}`, { fields: Object.keys(update) }).catch(() => {});
    res.json(cycle);
  } catch (e) { next(e); }
});


// Permanently delete an empty recruitment cycle. Registrations must be cleared
// first so the database never keeps orphaned applicant records by accident.
router.delete("/:id/permanent", requireAdmin, async (req, res, next) => {
  try {
    const cycle = await RecruitmentCycle.findById(req.params.id);
    if (!cycle) return res.status(404).json({ message: "Recruitment cycle not found." });

    const registrationCount = await Registration.countDocuments({
      $or: [{ cycleId: cycle._id }, { cycle: cycle.name }]
    });
    if (registrationCount > 0) {
      return res.status(409).json({
        message: `This cycle still has ${registrationCount} registration(s). Delete its registrations first.`
      });
    }

    const settings = await ClubSettings.findOne({ key: "main" });
    if (settings?.activeCycleId && String(settings.activeCycleId) === String(cycle._id)) {
      settings.activeCycleId = null;
      settings.activeCycle = "";
      settings.registrationOpen = false;
      await settings.save();
    }

    await RecruitmentCycle.deleteOne({ _id: cycle._id });
    await writeAudit(req, "DELETE", "RecruitmentCycle", cycle._id, `Permanently deleted cycle ${cycle.name}`).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.post("/:id/activate", requireAdmin, async (req, res, next) => {
  try {
    const cycle = await RecruitmentCycle.findById(req.params.id);
    if (!cycle) return res.status(404).json({ message: "Recruitment cycle not found." });
    if (cycle.status === "Archived") return res.status(400).json({ message: "Archived cycles cannot be activated." });
    if (cycle.registrationMode === "google" && !cycle.googleFormUrl) {
      return res.status(400).json({ message: "Add the Google Form link before activating this cycle in Google Form mode." });
    }
    await ClubSettings.findOneAndUpdate(
      { key: "main" },
      { $set: { activeCycleId: cycle._id, activeCycle: cycle.name, registrationOpen: cycle.status === "Open" }, $setOnInsert: { key: "main" } },
      { upsert: true, new: true }
    );
    await writeAudit(req, "ACTIVATE", "RecruitmentCycle", cycle._id, `Activated ${cycle.name}`).catch(() => {});
    res.json(cycle);
  } catch (e) { next(e); }
});

export default router;
