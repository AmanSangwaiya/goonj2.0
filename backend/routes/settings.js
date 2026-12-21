import { Router } from "express";
import { ClubSettings } from "../models/ClubSettings.js";
import { RecruitmentCycle } from "../models/RecruitmentCycle.js";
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


async function getSettings() {
  const settings = await ClubSettings.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
  let cycle = settings.activeCycleId ? await RecruitmentCycle.findById(settings.activeCycleId).lean() : null;
  if (!cycle) cycle = await RecruitmentCycle.findOne({ status: "Open" }).sort({ createdAt: -1 }).lean();
  if (!cycle) return settings;
  const now = new Date();
  const registrationOpen = cycle.status === "Open" && (!cycle.opensAt || new Date(cycle.opensAt) <= now) && (!cycle.closesAt || new Date(cycle.closesAt) >= now);
  return {
    ...settings,
    registrationOpen: registrationOpen && cycle.registrationMode !== "closed",
    registrationMode: cycle.registrationMode || settings.registrationMode || "website",
    googleFormUrl: cycle.googleFormUrl || settings.googleFormUrl || "",
    activeCycle: cycle.name,
    registrationTitle: cycle.registrationTitle,
    registrationDescription: cycle.registrationDescription,
    confirmationMessage: cycle.confirmationMessage,
    reportingNote: cycle.reportingNote,
    availableRoles: cycle.availableRoles,
    customFields: cycle.customFields,
    roleAuditions: cycle.roleAuditions,
    opensAt: cycle.opensAt,
    closesAt: cycle.closesAt,
    cycleStatus: cycle.status
  };
}

router.get("/", async (_req, res, next) => {
  try { res.json(await getSettings()); }
  catch (e) { next(e); }
});

router.put("/", requireAdmin, async (req, res, next) => {
  try {
    const allowed = ["registrationOpen", "registrationMode", "googleFormUrl", "registrationTitle", "registrationDescription", "auditionDate", "auditionTime", "auditionVenue", "reportingNote", "confirmationMessage", "availableRoles", "customFields", "activeCycle", "contactEmail"];
    const update = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => allowed.includes(k)));
    if ("registrationMode" in update && !["website", "google", "closed"].includes(update.registrationMode)) {
      return res.status(400).json({ message: "Choose Website Form, Google Form, or Closed." });
    }
    if ("contactEmail" in update) {
      update.contactEmail = String(update.contactEmail || "").trim().toLowerCase();
      if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(update.contactEmail)) {
        return res.status(400).json({ message: "Enter a valid Gmail address ending in @gmail.com." });
      }
    }
    if ("googleFormUrl" in update) {
      const normalized = normalizeGoogleFormUrl(update.googleFormUrl);
      if (normalized === null) return res.status(400).json({ message: "Enter a valid HTTPS Google Form link." });
      update.googleFormUrl = normalized;
    }
    if (update.registrationMode === "google" && !update.googleFormUrl && !req.body?.googleFormUrl) {
      const existing = await ClubSettings.findOne({ key: "main" }).lean();
      if (!existing?.googleFormUrl) return res.status(400).json({ message: "Add your Google Form link before selecting Google Form mode." });
    }
    const doc = await ClubSettings.findOneAndUpdate({ key: "main" }, { $set: update, $setOnInsert: { key: "main" } }, { new: true, upsert: true, setDefaultsOnInsert: true });

    // Keep the active recruitment cycle synchronized with the legacy/simple
    // settings editor, so the familiar toggle remains useful.
    if (doc.activeCycleId) {
      const cycleUpdate = {};
      if ("registrationOpen" in update) cycleUpdate.status = update.registrationOpen ? "Open" : "Closed";
      for (const key of ["registrationMode", "googleFormUrl", "registrationTitle", "registrationDescription", "reportingNote", "confirmationMessage", "availableRoles", "customFields"]) {
        if (key in update) cycleUpdate[key] = update[key];
      }
      if (Object.keys(cycleUpdate).length) await RecruitmentCycle.findByIdAndUpdate(doc.activeCycleId, { $set: cycleUpdate });
    }
    await writeAudit(req, "UPDATE", "ClubSettings", doc._id, "Updated registration settings", { fields: Object.keys(update) }).catch(() => {});
    res.json(await getSettings());
  } catch (e) { next(e); }
});

export default router;
