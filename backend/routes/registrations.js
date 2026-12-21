/**
 * Registration API.
 * Server-side checks are the source of truth: closing registrations in the CMS
 * blocks direct API submissions too. Historical form/audition details are copied
 * into each registration so later admin edits do not rewrite old records.
 */
import { Router } from "express";
import PDFDocument from "pdfkit";
import { Registration } from "../models/Registration.js";
import { ClubSettings } from "../models/ClubSettings.js";
import { RecruitmentCycle } from "../models/RecruitmentCycle.js";
import { createRegistrationIdCandidate } from "../utils/id.js";
import { requireAdmin } from "../middleware/auth.js";
import { writeAudit } from "../utils/audit.js";

const router = Router();

function cleanText(value, max = 500) {
  return String(value ?? "").trim().replace(/[<>]/g, "").slice(0, max);
}

function cycleIsOpen(cycle) {
  if (!cycle || cycle.status !== "Open") return false;
  const now = new Date();
  if (cycle.opensAt && new Date(cycle.opensAt) > now) return false;
  if (cycle.closesAt && new Date(cycle.closesAt) < now) return false;
  return true;
}

async function getActiveConfig() {
  const settings = await ClubSettings.findOne({ key: "main" }).lean();
  let cycle = null;
  if (settings?.activeCycleId) cycle = await RecruitmentCycle.findById(settings.activeCycleId).lean();
  if (!cycle) cycle = await RecruitmentCycle.findOne({ status: "Open" }).sort({ createdAt: -1 }).lean();
  if (cycle) {
    return {
      settings,
      cycle,
      isOpen: cycleIsOpen(cycle),
      registrationMode: cycle.registrationMode || settings?.registrationMode || "website"
    };
  }
  return {
    settings,
    cycle: null,
    isOpen: !!settings?.registrationOpen,
    registrationMode: settings?.registrationMode || "website"
  };
}

function buildFilter(query) {
  const filter = { archivedAt: null };
  if (query.cycle) filter.cycle = String(query.cycle);
  if (query.role) filter.role = String(query.role);
  if (query.status) filter.status = String(query.status);
  if (query.q) {
    const rx = new RegExp(String(query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { rollNo: rx }, { registrationId: rx }, { email: rx }, { phone: rx }];
  }
  return filter;
}

router.post("/", async (req, res, next) => {
  try {
    const { settings, cycle, isOpen, registrationMode } = await getActiveConfig();
    if (!isOpen || registrationMode === "closed") {
      return res.status(403).json({ message: "Registrations are currently closed." });
    }
    if (registrationMode === "google") {
      return res.status(403).json({ message: "This audition cycle is accepting registrations through Google Forms." });
    }

    const body = req.body || {};
    const name = cleanText(body.name, 120);
    const course = cleanText(body.course, 100);
    const department = cleanText(body.department, 120);
    const year = cleanText(body.year, 20);
    const rollNo = cleanText(body.rollNo, 60).toUpperCase();
    const email = cleanText(body.email, 160).toLowerCase();
    const phone = cleanText(body.phone, 30).replace(/[^0-9+ -]/g, "");
    const role = cleanText(body.role, 80);
    const instrument = cleanText(body.instrument, 100);
    const experience = cleanText(body.experience, 2000);

    if (!name || !course || !department || !year || !rollNo || !role) return res.status(400).json({ message: "Please complete all required fields." });
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: "Enter a valid email address." });

    const cycleName = cycle?.name || settings?.activeCycle || "Auditions";
    const availableRoles = cycle?.availableRoles?.length ? cycle.availableRoles : settings?.availableRoles || [];
    const customFields = cycle?.customFields?.length ? cycle.customFields : settings?.customFields || [];
    if (!availableRoles.includes(role)) return res.status(400).json({ message: "Selected role is not currently available." });
    if (role === "Instrumentalist" && !instrument) return res.status(400).json({ message: "Please enter your instrument." });

    const customAnswers = {};
    for (const field of customFields) {
      const answer = cleanText(body.customAnswers?.[field.label], field.type === "textarea" ? 2000 : 300);
      if (field.required && !answer) return res.status(400).json({ message: `${field.label} is required.` });
      if (field.type === "select" && answer && field.options?.length && !field.options.includes(answer)) {
        return res.status(400).json({ message: `Invalid answer for ${field.label}.` });
      }
      customAnswers[field.label] = answer;
    }

    // Roll number is the primary duplicate key. Email/phone checks catch most
    // accidental repeat submissions without making shared family numbers unique.
    const duplicateOr = [{ rollNo }];
    if (email) duplicateOr.push({ email });
    if (phone) duplicateOr.push({ phone });
    const duplicate = await Registration.findOne({ cycle: cycleName, archivedAt: null, $or: duplicateOr }).lean();
    if (duplicate) return res.status(409).json({ message: `You already registered for ${cycleName}. Your registration ID is ${duplicate.registrationId}.` });

    const roleAudition = cycle?.roleAuditions?.find(item => item.role === role);
    const auditionSnapshot = {
      date: roleAudition?.date || settings?.auditionDate || "",
      time: roleAudition?.time || settings?.auditionTime || "",
      venue: roleAudition?.venue || settings?.auditionVenue || "",
      reportingNote: roleAudition?.reportingNote || cycle?.reportingNote || settings?.reportingNote || "",
      confirmationMessage: cycle?.confirmationMessage || settings?.confirmationMessage || ""
    };

    let doc = null;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        doc = await Registration.create({
          registrationId: createRegistrationIdCandidate(),
          cycle: cycleName,
          cycleId: cycle?._id || null,
          name, course, department, year, rollNo, email, phone, role,
          instrument: role === "Instrumentalist" ? instrument : "",
          experience,
          customAnswers,
          formSchemaSnapshot: customFields.map(field => ({ label: field.label, type: field.type, required: field.required, options: field.options || [] })),
          auditionSnapshot
        });
        break;
      } catch (e) {
        // Retry only short-code collisions. Duplicate roll-number index errors
        // should surface as a normal conflict instead of creating another entry.
        if (e?.code === 11000 && e?.keyPattern?.registrationId) continue;
        throw e;
      }
    }
    if (!doc) throw new Error("Could not generate a unique registration ID. Please submit again.");
    res.status(201).json(doc);
  } catch (e) {
    if (e?.code === 11000) return res.status(409).json({ message: "A registration already exists for this roll number in the active audition cycle." });
    next(e);
  }
});

// Recovery endpoint: applicants can recover confirmation details only when they
// know both the short registration ID and their roll number.
router.post("/lookup", async (req, res, next) => {
  try {
    const registrationId = cleanText(req.body?.registrationId, 4).toUpperCase();
    const rollNo = cleanText(req.body?.rollNo, 60).toUpperCase();
    const doc = await Registration.findOne({ registrationId, rollNo, archivedAt: null }).select("registrationId cycle name role auditionSnapshot createdAt").lean();
    if (!doc) return res.status(404).json({ message: "Registration not found. Check the registration ID and roll number." });
    res.json(doc);
  } catch (e) { next(e); }
});

router.get("/", requireAdmin, async (req, res, next) => {
  try { res.json(await Registration.find(buildFilter(req.query)).sort({ createdAt: -1 })); }
  catch (e) { next(e); }
});

router.patch("/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const allowed = ["Registered", "Appeared", "Shortlisted", "Selected", "Rejected", "Absent"];
    if (!allowed.includes(req.body?.status)) return res.status(400).json({ message: "Invalid registration status." });
    const doc = await Registration.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ message: "Registration not found" });
    await writeAudit(req, "STATUS", "Registration", doc._id, `${doc.registrationId} → ${doc.status}`).catch(() => {});
    res.json(doc);
  } catch (e) { next(e); }
});


// Permanently remove one registration. This is different from Archive and is
// useful after the audition/recruitment retention period is over.
router.delete("/:id/permanent", requireAdmin, async (req, res, next) => {
  try {
    const doc = await Registration.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: "Registration not found." });
    await writeAudit(req, "DELETE", "Registration", doc._id, `Permanently deleted ${doc.registrationId}`).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Clear every registration belonging to one recruitment cycle, including
// previously archived records. The cycle itself is kept until the admin deletes it.
router.delete("/cycle/:cycleId/permanent", requireAdmin, async (req, res, next) => {
  try {
    const cycle = await RecruitmentCycle.findById(req.params.cycleId).lean();
    if (!cycle) return res.status(404).json({ message: "Recruitment cycle not found." });
    const result = await Registration.deleteMany({
      $or: [{ cycleId: cycle._id }, { cycle: cycle.name }]
    });
    await writeAudit(req, "DELETE_MANY", "Registration", cycle._id, `Deleted ${result.deletedCount} registration(s) from ${cycle.name}`).catch(() => {});
    res.json({ ok: true, deletedCount: result.deletedCount });
  } catch (e) { next(e); }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const doc = await Registration.findByIdAndUpdate(req.params.id, { archivedAt: new Date() }, { new: true });
    if (!doc) return res.status(404).json({ message: "Registration not found." });
    await writeAudit(req, "ARCHIVE", "Registration", doc._id, `Archived ${doc.registrationId}`).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get("/export/csv", requireAdmin, async (req, res, next) => {
  try {
    const rows = await Registration.find(buildFilter(req.query)).sort({ createdAt: 1 }).lean();
    const esc = (v = "") => `"${String(v).replaceAll('"', '""')}"`;
    const header = ["Registration ID", "Cycle", "Name", "Course", "Department", "Year", "Roll No", "Email", "Phone", "Role", "Instrument", "Status", "Registered At"];
    const lines = [header.map(esc).join(","), ...rows.map(r => [r.registrationId, r.cycle, r.name, r.course, r.department, r.year, r.rollNo, r.email, r.phone, r.role, r.instrument, r.status, new Date(r.createdAt).toLocaleString()].map(esc).join(","))];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=goonj-registrations.csv");
    res.send(lines.join("\n"));
  } catch (e) { next(e); }
});

router.get("/export/pdf", requireAdmin, async (req, res, next) => {
  try {
    const rows = await Registration.find(buildFilter(req.query)).sort({ createdAt: 1 }).lean();
    const pdf = new PDFDocument({ margin: 36, size: "A4" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=goonj-registrations.pdf");
    pdf.pipe(res);
    pdf.fontSize(20).text("GOONJ — Audition Registrations", { align: "center" });
    pdf.moveDown(0.4).fontSize(10).fillColor("#555").text(`Total registrations: ${rows.length}`, { align: "center" });
    pdf.moveDown();
    rows.forEach((r, i) => {
      if (pdf.y > 720) pdf.addPage();
      pdf.fillColor("#111").fontSize(11).text(`${i + 1}. ${r.registrationId} — ${r.name}`);
      pdf.fontSize(9).fillColor("#444").text(`${r.cycle} | ${r.course} | ${r.department || "Department —"} | Year ${r.year} | Roll No: ${r.rollNo}`);
      pdf.text(`Role: ${r.role}${r.instrument ? ` (${r.instrument})` : ""} | Status: ${r.status}`);
      pdf.text(`Email: ${r.email || "—"} | Phone: ${r.phone || "—"}`);
      pdf.moveDown(0.6);
    });
    pdf.end();
  } catch (e) { next(e); }
});

router.get("/:id/pdf", requireAdmin, async (req, res, next) => {
  try {
    const r = await Registration.findById(req.params.id).lean();
    if (!r) return res.status(404).json({ message: "Registration not found." });
    const pdf = new PDFDocument({ margin: 44, size: "A4" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=${r.registrationId}-registration.pdf`);
    pdf.pipe(res);
    pdf.fontSize(22).text("GOONJ", { align: "center" });
    pdf.fontSize(12).text("Audition Registration Form", { align: "center" }).moveDown();
    const line = (label, value) => pdf.fontSize(10).fillColor("#555").text(`${label}: `, { continued: true }).fillColor("#111").text(value || "—");
    line("Registration ID", r.registrationId); line("Cycle", r.cycle); line("Name", r.name); line("Course", r.course); line("Year", r.year); line("Roll No", r.rollNo); line("Email", r.email); line("Phone", r.phone); line("Role", r.role); line("Instrument", r.instrument); line("Status", r.status);
    if (r.experience) { pdf.moveDown().fontSize(10).text("Experience:").fontSize(9).text(r.experience); }
    if (r.customAnswers && Object.keys(r.customAnswers).length) {
      pdf.moveDown().fontSize(10).text("Additional Answers:");
      Object.entries(r.customAnswers).forEach(([k, v]) => pdf.fontSize(9).text(`${k}: ${v || "—"}`));
    }
    pdf.moveDown(); line("Audition Date", r.auditionSnapshot?.date); line("Audition Time", r.auditionSnapshot?.time); line("Venue", r.auditionSnapshot?.venue);
    pdf.end();
  } catch (e) { next(e); }
});

export default router;
