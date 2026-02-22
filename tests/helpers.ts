// ─── Config ─────────────────────────────────────────────────────────

const TARGET = process.env.TARGET_URL!;
const REQUESTS_PER_ROUND = parseInt(process.env.REQUESTS_PER_ROUND!);
const ROUNDS = parseInt(process.env.ROUNDS!);
const LOG_EVERY = parseInt(process.env.LOG_EVERY!);
const REQUESTS_PER_SECOND = parseInt(process.env.REQUESTS_PER_SECOND!);
const PAUSE_BETWEEN_ROUNDS_MS = parseInt(process.env.PAUSE_BETWEEN_ROUNDS_MS!);

// ─── Types ──────────────────────────────────────────────────────────

interface MemSnapshot {
  label: string;
  rss: number;
  heapUsed: number;
  external: number;
}

// ─── Logger ─────────────────────────────────────────────────────────

function log(msg: string) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

// ─── Memory ─────────────────────────────────────────────────────────

function forceGC() {
  if (typeof globalThis.Bun !== "undefined") {
    (globalThis.Bun as any).gc(true);
  } else if (typeof global.gc === "function") {
    global.gc();
  }
}

function sleep(ms: number): Promise<void> {
  if (typeof globalThis.Bun !== "undefined") {
    return (globalThis.Bun as any).sleep(ms);
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function snapshot(label: string): MemSnapshot {
  forceGC();

  const mem = process.memoryUsage();
  const snap: MemSnapshot = {
    label,
    rss: Math.round(mem.rss / 1024 / 1024),
    heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
    external: Math.round(mem.external / 1024 / 1024),
  };

  log(
    `  [${label}] RSS: ${snap.rss}MB | Heap: ${snap.heapUsed}MB | External: ${snap.external}MB`
  );
  return snap;
}

// ─── Request runner ─────────────────────────────────────────────────

async function runRequests(
  total: number,
  requestsPerSecond: number,
  doRequest: () => Promise<void>,
  onLog?: (completed: number) => void
) {
  let completed = 0;

  while (completed < total) {
    const startTime = performance.now();
    const batchSize = Math.min(requestsPerSecond, total - completed);

    const promises = [];
    for (let i = 0; i < batchSize; i++) {
      promises.push(doRequest());
    }
    await Promise.all(promises);
    completed += batchSize;

    if (completed % LOG_EVERY === 0) {
      onLog?.(completed);
    }

    const elapsed = performance.now() - startTime;
    if (elapsed < 1000 && completed < total) {
      await sleep(1000 - elapsed);
    }
  }
}

// ─── Table printer ──────────────────────────────────────────────────

function printTable(snapshots: MemSnapshot[]) {
  const separator = "  " + "-".repeat(62);
  const header =
    "  " +
    "Label".padEnd(30) +
    "RSS (MB)".padStart(10) +
    "Heap (MB)".padStart(11) +
    "Ext (MB)".padStart(11);

  log("");
  log(separator);
  log(header);
  log(separator);

  for (const s of snapshots) {
    log(
      "  " +
        s.label.padEnd(30) +
        String(s.rss).padStart(10) +
        String(s.heapUsed).padStart(11) +
        String(s.external).padStart(11)
    );
  }

  log(separator);
}

// ─── Test runner ─────────────────────────────────────────────────────

export interface TestConfig {
  name: string;
  runtime: string;
  doRequest: () => Promise<void>;
}

export async function runTest(config: TestConfig) {
  log("=".repeat(60));
  log(`TEST: ${config.name}`);
  log(`${config.runtime} | ${process.platform} ${process.arch}`);
  log(`Target: ${TARGET}`);
  log(`${ROUNDS} rounds x ${REQUESTS_PER_ROUND} req @ ${REQUESTS_PER_SECOND} req/s`);
  log("=".repeat(60));

  const snapshots: MemSnapshot[] = [];
  let errors = 0;

  forceGC();
  await sleep(1000);
  snapshots.push(snapshot("Baseline"));

  for (let round = 1; round <= ROUNDS; round++) {
    log(`\n--- Round ${round}/${ROUNDS} ---`);

    await runRequests(
      REQUESTS_PER_ROUND,
      REQUESTS_PER_SECOND,
      async () => {
        try {
          await config.doRequest();
        } catch {
          errors++;
        }
      },
      (i) => snapshot(`R${round} @ ${i}`)
    );

    log(`\n  GC + ${PAUSE_BETWEEN_ROUNDS_MS / 1000}s pause...`);
    forceGC();
    await sleep(PAUSE_BETWEEN_ROUNDS_MS);
    forceGC();
    snapshots.push(snapshot(`Round ${round} (after GC)`));
  }

  const totalRequests = ROUNDS * REQUESTS_PER_ROUND;
  const growth = snapshots[snapshots.length - 1].rss - snapshots[0].rss;

  log("\n" + "=".repeat(60));
  log(`SUMMARY — ${config.name}`);
  printTable(snapshots);
  log(`\n  Total: ${totalRequests} requests (${errors} errors) | RSS growth: +${growth}MB`);
  log("=".repeat(60));
  process.exit(0);
}
