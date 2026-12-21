import mongoose from "mongoose";

// Admin accounts live in MongoDB so future coordinators do not need to share
// one environment-variable password. The first owner account is bootstrapped
// from ADMIN_EMAIL / ADMIN_PASSWORD when the backend starts.
const adminSchema = new mongoose.Schema({
  name: { type: String, trim: true, default: "Goonj Admin" },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["owner", "admin"], default: "admin" },
  active: { type: Boolean, default: true },
  lastLoginAt: Date
}, { timestamps: true });

export const Admin = mongoose.model("Admin", adminSchema);
