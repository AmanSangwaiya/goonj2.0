import mongoose from "mongoose";

// Generic CMS collection for the parts of the public site that change every
// academic year. Existing hard-coded content remains a visual fallback; new
// coordinators can add current content without editing React files.
const siteItemSchema = new mongoose.Schema({
  type: { type: String, enum: ["hero", "event", "team", "alumni", "achievement", "coordinator"], required: true, index: true },
  title: { type: String, default: "", trim: true },
  name: { type: String, default: "", trim: true },
  subtitle: { type: String, default: "", trim: true },
  description: { type: String, default: "", trim: true },
  date: { type: String, default: "" },
  venue: { type: String, default: "" },
  year: { type: String, default: "" },
  role: { type: String, default: "" },
  instrument: { type: String, default: "" },
  department: { type: String, default: "" },
  category: { type: String, default: "" },
  batch: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  imagePublicId: { type: String, default: "" },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  extra: { type: mongoose.Schema.Types.Mixed, default: {} },
  archivedAt: Date
}, { timestamps: true });

siteItemSchema.index({ type: 1, active: 1, archivedAt: 1, order: 1 });
export const SiteItem = mongoose.model("SiteItem", siteItemSchema);
