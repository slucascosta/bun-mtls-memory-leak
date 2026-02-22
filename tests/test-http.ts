import { runTest } from "./helpers";

const TARGET = process.env.TARGET_URL!;

await runTest({
  name: "HTTPS fetch WITHOUT client certificate (control)",
  runtime: `Bun ${Bun.version}`,
  doRequest: async () => {
    const res = await fetch(TARGET, { tls: { rejectUnauthorized: false } });
    await res.text();
  },
});
