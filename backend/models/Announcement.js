import mongoose from "mongoose";

// Announcements support drafts, scheduled publishing, pinned notices and
// archiving. Archiving is used instead of destructive deletion by default.
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  imageUrl: { type: String, default: "" },
  imagePublicId: { type: String, default: "" },
  active: { type: Boolean, default: true },
  status: { type: String, enum: ["Draft", "Published", "Archived"], default: "Published" },
  pinned: { type: Boolean, default: false },
  // Who can read it: everyone, Goonj members (team included), or core team only.
  audience: { type: String, enum: ["public", "members", "team"], default: "public" },
  type: { type: String, default: "Important" },
  startsAt: Date,
  endsAt: Date,
  archivedAt: Date
}, { timestamps: true });

schema.index({ status: 1, pinned: -1, startsAt: -1, createdAt: -1 });
export const Announcement = mongoose.model("Announcement", schema);
