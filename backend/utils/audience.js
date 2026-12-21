import { createHash, timingSafeEqual } from "node:crypto";

const hash = (value) => createHash("sha256").update(value).digest();
const matches = (code, expected) =>
  Boolean(expected) && timingSafeEqual(hash(code), hash(expected));

/** Audiences a visitor may read, or null when the code is wrong. */
export function audiencesFor(code) {
  const open = ["public", null];
  if (!code) return open;
  if (matches(code, process.env.TEAM_ACCESS_CODE)) return [...open, "members", "team"];
  if (matches(code, process.env.MEMBER_ACCESS_CODE)) return [...open, "members"];
  return null;
}
