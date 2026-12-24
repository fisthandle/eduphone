// Wszystkie scenariusze z test_kids_e2e_flow.mjs w osobnych procesach, kilka naraz.
// E2E_JOBS=1 uruchamia je po kolei, np. na słabszym komputerze.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

const suite = fileURLToPath(new URL("./test_kids_e2e_flow.mjs", import.meta.url));
const flows = [...readFileSync(suite, "utf8").matchAll(/runCheck\(["`]Flow (\d+[a-z]?):/g)].map((m) => m[1]);
// Flow 7 porównuje etykiety PL/EN na stronie z przełącznikami, które Flow 1 znalazł w grach, więc idą razem.
const groups = [["1", "7"], ...flows.filter((n) => n !== "1" && n !== "7").map((n) => [n])];
const jobs = Number(process.env.E2E_JOBS) || Math.max(1, Math.min(6, availableParallelism() >> 1));

function run(group) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [suite], { env: { ...process.env, E2E_FILTER: `^Flow (${group.join("|")}):` } });
    let output = "";
    child.stdout.on("data", (part) => { output += part; });
    child.stderr.on("data", (part) => { output += part; });
    child.on("close", () => {
      const results = output.split("\n").filter((line) => /^ {2}(PASS|FAIL) \[/.test(line));
      const passed = results.filter((line) => line.startsWith("  PASS"));
      console.log(results.join("\n") || `  FAIL Flow ${group}: scenariusz się nie uruchomił`);
      resolve({ passed: passed.length, output: passed.length < group.length ? output.trim() : "" });
    });
  });
}

const started = Date.now();
const waiting = [...groups];
const done = [];
console.log(`=== Misiofon E2E: ${flows.length} scenariuszy, ${jobs} naraz ===`);
await Promise.all(Array.from({ length: jobs }, async () => {
  while (waiting.length) done.push(await run(waiting.shift()));
}));
const passed = done.reduce((sum, result) => sum + result.passed, 0);
const failed = done.filter((result) => result.output);
if (failed.length) console.error(`\n--- BŁĘDY ---\n${failed.map((result) => result.output).join("\n\n")}`);
console.log(`\n=== E2E: PASS=${passed}/${flows.length} (${((Date.now() - started) / 1000).toFixed(0)} s) ===`);
process.exitCode = passed === flows.length ? 0 : 1;
