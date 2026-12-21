import mongoose from "mongoose";

const customFieldSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  type: { type: String, enum: ["text", "textarea", "select"], default: "text" },
  required: { type: Boolean, default: false },
  options: { type: [String], default: [] }
}, { _id: true });

const clubSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "main", unique: true },
  // Legacy/current-cycle fields are kept so existing admin screens continue to
  // work. New deployments should also use RecruitmentCycle records.
  // Contact-form messages go here; also shown on the website.
  contactEmail: { type: String, default: "", trim: true, lowercase: true },
  landingPagePhotos: { type: Map, of: new mongoose.Schema({ url: String, publicId: String }, { _id: false }), default: {} },
  registrationOpen: { type: Boolean, default: false },

  // Admin chooses where applicants register:
  // "website" saves applications in MongoDB, while "google" sends visitors
  // to an external Google Form. "closed" disables registration completely.
  registrationMode: { type: String, enum: ["website", "google", "closed"], default: "website" },
  googleFormUrl: { type: String, default: "", trim: true },
  registrationTitle: { type: String, default: "Goonj Auditions Registration" },
  registrationDescription: { type: String, default: "Register to audition for Goonj — Feel Your Soul." },
  auditionDate: { type: String, default: "" },
  auditionTime: { type: String, default: "" },
  auditionVenue: { type: String, default: "" },
  reportingNote: { type: String, default: "Please arrive 15 minutes before your reporting time." },
  confirmationMessage: { type: String, default: "We are excited to meet you and hear your talent. We'll be waiting for you at the audition." },
  availableRoles: { type: [String], default: ["Vocalist", "Instrumentalist", "Management"] },
  customFields: { type: [customFieldSchema], default: [] },
  activeCycle: { type: String, default: "2026 Auditions" },
  activeCycleId: { type: mongoose.Schema.Types.ObjectId, ref: "RecruitmentCycle", default: null }
}, { timestamps: true });

export const ClubSettings = mongoose.model("ClubSettings", clubSettingsSchema);
