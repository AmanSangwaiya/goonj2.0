import mongoose from "mongoose";

const schema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, default: "" },
  caption: { type: String, default: "" },
  event: { type: String, default: "" },
  year: { type: String, default: "" },
  featured: { type: Boolean, default: false },
  order: { type: Number, default: 0 },
  archivedAt: Date
}, { timestamps: true });

export const GalleryImage = mongoose.model("GalleryImage", schema);
