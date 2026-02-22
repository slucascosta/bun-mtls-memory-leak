import fs from "fs";

const cert = fs.readFileSync("data/certs/server.crt", "utf-8");
const key = fs.readFileSync("data/certs/server.key", "utf-8");

const port = parseInt(process.env.SERVER_PORT!);

const server = Bun.serve({
  port,
  tls: {
    cert,
    key,
    requestCert: true,
    rejectUnauthorized: false
  },
  fetch() {
    return new Response(JSON.stringify({ status: "ok", protocol: "mTLS" }), {
      headers: { "Content-Type": "application/json" },
    });
  },
});

console.log(`mTLS server listening on port ${server.port}`);