import https from "node:https";
import fs from "node:fs";
import { runTest } from "./helpers";

const TARGET = process.env.TARGET_URL!;

const cert = fs.readFileSync("data/certs/server.crt");
const key = fs.readFileSync("data/certs/server.key");

async function main() {
  await runTest({
    name: "HTTPS with client certificate (mTLS) — Node.js",
    runtime: `Node ${process.version}`,
    doRequest: () =>
      new Promise<void>((resolve, reject) => {
        const req = https.request(
          TARGET,
          { cert, key, rejectUnauthorized: false },
          (res) => {
            let data = "";
            res.on("data", (chunk) => (data += chunk));
            res.on("end", () => resolve());
          }
        );
        req.on("error", reject);
        req.end();
      }),
  });
}

main();
