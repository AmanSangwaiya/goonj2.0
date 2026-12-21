// "5th Year" -> 5, "1st" -> 1. A blank year sorts after 1st year.
const getYear = (value) => Number(String(value ?? "").match(/[1-5]/)?.[0] ?? 0);

const getRolePriority = (role = "") => {
  const normalizedRole = String(role).trim().toLowerCase();

  if (normalizedRole === "coordinator") return 1;
  if (normalizedRole === "management coordinator") return 2;
  if (normalizedRole.includes("coordinator")) return 3;

  return 4;
};

const getOrder = (value) => {
  const order = Number(value);
  // 0 or missing means "no position chosen", so such members go last.
  return Number.isFinite(order) && order > 0 ? order : Number.MAX_SAFE_INTEGER;
};

/**
 * Sort team members by their current role. The CMS `order` field is the
 * deterministic secondary key, with creation time as a final tie-breaker.
 * The original array index preserves order when all persisted keys are equal.
 */
export const sortTeamMembers = (members = []) =>
  members
    .map((member, index) => ({ member, index }))
    .sort((a, b) => {
      const roleDifference =
        getRolePriority(a.member.role) - getRolePriority(b.member.role);
      if (roleDifference !== 0) return roleDifference;

      const yearDifference = getYear(b.member.year) - getYear(a.member.year);
      if (yearDifference !== 0) return yearDifference;

      const orderDifference =
        getOrder(a.member.order) - getOrder(b.member.order);
      if (orderDifference !== 0) return orderDifference;

      const createdDifference =
        new Date(a.member.createdAt || 0).getTime() -
        new Date(b.member.createdAt || 0).getTime();
      if (Number.isFinite(createdDifference) && createdDifference !== 0) {
        return createdDifference;
      }

      return a.index - b.index;
    })
    .map(({ member }) => member);
