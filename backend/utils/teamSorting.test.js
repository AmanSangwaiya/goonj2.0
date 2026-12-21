import test from "node:test";
import assert from "node:assert/strict";
import { sortTeamMembers } from "./teamSorting.js";

const member = (name, role, order) => ({ name, role, order });

test("Coordinator sorts before Management Coordinator and regular members", () => {
  const members = [
    member("A", "Management Coordinator", 1),
    member("B", "Team Member", 2),
    member("C", "Coordinator", 3),
    member("D", "Team Member", 4),
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["C", "A", "B", "D"],
  );
});

test("promoting a Team Member to Coordinator changes their position", () => {
  const members = [
    member("A", "Management Coordinator", 1),
    member("B", "Coordinator", 2),
    member("C", "Coordinator", 3),
    member("D", "Team Member", 4),
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["B", "C", "A", "D"],
  );
});

test("promoting a Team Member to Management Coordinator changes their position", () => {
  const members = [
    member("A", "Management Coordinator", 1),
    member("B", "Management Coordinator", 2),
    member("C", "Coordinator", 3),
    member("D", "Team Member", 4),
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["C", "A", "B", "D"],
  );
});

test("demoting a Coordinator moves them into the regular member section", () => {
  const members = [
    member("A", "Management Coordinator", 1),
    member("B", "Team Member", 2),
    member("C", "Team Member", 3),
    member("D", "Team Member", 4),
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["A", "B", "C", "D"],
  );
});

test("changing a Management Coordinator to Coordinator promotes their priority", () => {
  const members = [
    member("A", "Management Coordinator", 1),
    member("B", "Coordinator", 2),
    member("C", "Team Member", 3),
  ];
  const updated = members.map((item) =>
    item.name === "A" ? { ...item, role: "Coordinator" } : item,
  );
  assert.deepEqual(
    sortTeamMembers(updated).map(({ name }) => name),
    ["A", "B", "C"],
  );
});

test("multiple members in the same role use the persisted order field", () => {
  const members = [
    member("C1", "Coordinator", 2),
    member("C2", "Coordinator", 1),
    member("M1", "Management Coordinator", 1),
    member("M2", "Management Coordinator", 2),
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["C2", "C1", "M1", "M2"],
  );
});

test("members with identical sorting keys retain their incoming order", () => {
  const members = [
    { name: "First", role: "Team Member" },
    { name: "Second", role: "Team Member" },
  ];
  assert.deepEqual(
    sortTeamMembers(members).map(({ name }) => name),
    ["First", "Second"],
  );
});

test("a new member without an order goes after ordered members", () => {
  const members = [member("New", "", 0), member("Old", "", 25), member("C", "Coordinator", 1)];
  assert.deepEqual(sortTeamMembers(members).map(({ name }) => name), ["C", "Old", "New"]);
});

test("members sort from 5th year to 1st year, blank year last", () => {
  const members = ["1st Year", "", "3rd Year", "5th Year", "2nd Year", "4th Year"]
    .map((year) => ({ year, order: 1 }));
  assert.deepEqual(
    sortTeamMembers(members).map(({ year }) => year),
    ["5th Year", "4th Year", "3rd Year", "2nd Year", "1st Year", ""],
  );
});
