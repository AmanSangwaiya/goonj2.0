import mongoose from "mongoose";

// Audit logs are intentionally append-only from normal CMS routes. They help
// future club teams understand who changed settings, registrations or content.
const auditLogSchema = new mongoose.Schema({
  adminEmail: { type: String, default: "system" },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String, default: "" },
  summary: { type: String, default: "" },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
