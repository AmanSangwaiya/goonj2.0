// Generates the requested 2-letter + 2-number public registration ID.
// MongoDB's unique index is the final authority. The registration route retries
// if two requests happen to generate the same short code at the same time.
export function createRegistrationIdCandidate() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return `${letters[Math.floor(Math.random() * 26)]}${letters[Math.floor(Math.random() * 26)]}${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`;
}
