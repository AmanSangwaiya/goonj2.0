import { AuditLog } from "../models/AuditLog.js";

// CMS actions should not fail only because audit logging failed, so callers can
// safely `await writeAudit(...).catch(() => {})` after the main database action.
export async function writeAudit(req, action, entityType, entityId = "", summary = "", metadata = {}) {
  return AuditLog.create({
    adminEmail: req?.admin?.email || "system",
    action,
    entityType,
    entityId: String(entityId || ""),
    summary,
    metadata
  });
}
