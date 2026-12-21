import mongoose from "mongoose";

const customFieldSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  type: { type: String, enum: ["text", "textarea", "select"], default: "text" },
  required: { type: Boolean, default: false },
  options: { type: [String], default: [] }
}, { _id: true });

const roleAuditionSchema = new mongoose.Schema({
  role: { type: String, required: true, trim: true },
  date: { type: String, default: "" },
  time: { type: String, default: "" },
  venue: { type: String, default: "" },
  reportingNote: { type: String, default: "" }
}, { _id: false });

// Each academic recruitment is a separate cycle. Old cycles can be archived
// without deleting their applicants, PDFs or historical form configuration.
const recruitmentCycleSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  status: { type: String, enum: ["Draft", "Open", "Closed", "Archived"], default: "Draft" },
  registrationTitle: { type: String, default: "Goonj Auditions Registration" },
  registrationMode: { type: String, enum: ["website", "google", "closed"], default: "website" },
  googleFormUrl: { type: String, default: "", trim: true },
  registrationDescription: { type: String, default: "Register to audition for Goonj — Feel Your Soul." },
  confirmationMessage: { type: String, default: "We are excited to meet you and hear your talent. We'll be waiting for you at the audition." },
  reportingNote: { type: String, default: "Please arrive 15 minutes before your reporting time." },
  availableRoles: { type: [String], default: ["Vocalist", "Instrumentalist", "Management"] },
  roleAuditions: { type: [roleAuditionSchema], default: [] },
  customFields: { type: [customFieldSchema], default: [] },
  opensAt: Date,
  closesAt: Date,
  archivedAt: Date
}, { timestamps: true });

recruitmentCycleSchema.index({ status: 1, createdAt: -1 });
export const RecruitmentCycle = mongoose.model("RecruitmentCycle", recruitmentCycleSchema);
