// Die Fälle stehen in src/lib/utils.test.ts und laufen in der CI mit `bun run test`.
// Dieses Skript startet genau diesen Test, damit `node scripts/check-cn.mjs` weiter prüft.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const result = spawnSync("bun", ["x", "vitest", "run", "src/lib/utils.test.ts"], {
  cwd: root,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
