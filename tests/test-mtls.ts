import fs from "fs";
import { runTest } from "./helpers";

const TARGET = process.env.TARGET_URL!;

const cert = fs.readFileSync("data/certs/server.crt", "utf-8");
const key = fs.readFileSync("data/certs/server.key", "utf-8");
const tls = { cert, key, rejectUnauthorized: false };

await runTest({
  name: "HTTPS fetch WITH client certificate (mTLS)",
  runtime: `Bun ${Bun.version}`,
  doRequest: async () => {
    const res = await fetch(TARGET, { tls });
    await res.text();
  },
});
