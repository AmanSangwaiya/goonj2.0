import dns from "node:dns";
import "dotenv/config";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";
import { ensureBootstrapAdmin } from "./routes/auth.js";

// Some Windows networks expose localhost as Node's DNS resolver even when
// nslookup works. Public resolvers keep MongoDB Atlas SRV lookups reliable.
if (process.env.NODE_DNS_SERVERS) {
  dns.setServers(process.env.NODE_DNS_SERVERS.split(",").map(v => v.trim()).filter(Boolean));
}

const port = process.env.PORT || 5000;
try {
  await connectDB();
  await ensureBootstrapAdmin();
  createApp().listen(port, () => console.log(`Goonj API running on port ${port}`));
} catch (error) {
  console.error("Backend could not start:", error.message);
  process.exit(1);
}
