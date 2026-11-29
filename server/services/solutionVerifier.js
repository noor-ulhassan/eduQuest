import crypto from "crypto";
import {
  resolvePistonLanguage,
  fileNameFor,
  postToPiston,
} from "../utils/pistonRunner.js";

// Curriculum tests (problem.testFunction) are appended to the student's code
// and print one JSON line such as {"success": true, "message": "..."}.
// The server re-runs that on Piston before awarding XP, so progress can't be
// saved by calling the API directly.

// Prints a random end marker after the test. If the student's code exits
// early (e.g. after printing a fake success line) the marker never appears
// and the run is rejected. Languages whose tests own main() (C/C++) can't
// append a marker and fall back to "last success line wins".
const END_MARKER_PRINTERS = {
  javascript: (marker) => `\nconsole.log(${JSON.stringify(marker)});\n`,
  typescript: (marker) => `\nconsole.log(${JSON.stringify(marker)});\n`,
  python: (marker) => `\nprint(${JSON.stringify(marker)})\n`,
};

const SUCCESS_LINE = /^\{\s*"success"\s*:/;

/**
 * Extract the test verdict from program stdout.
 * @param {string} stdout
 * @param {string|null} marker - end marker that must follow the verdict
 * @returns {{success: boolean, message?: string} | null}
 */
export function parseTestVerdict(stdout, marker = null) {
  let lines = String(stdout || "")
    .split(/\r?\n/)
    .map((l) => l.trim());

  if (marker) {
    const end = lines.lastIndexOf(marker);
    if (end === -1) return null;
    lines = lines.slice(0, end);
  }

  for (let i = lines.length - 1; i >= 0; i--) {
    if (SUCCESS_LINE.test(lines[i])) {
      try {
        const parsed = JSON.parse(lines[i]);
        return parsed && typeof parsed === "object" ? parsed : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * Run the student's code + the problem's test on Piston.
 * Throws if the code runner can't be reached.
 * @returns {Promise<{supported: boolean, passed: boolean, message?: string}>}
 */
export async function verifyPistonSolution({ language, code, testFunction }) {
  const mapped = resolvePistonLanguage(language);
  if (!mapped) return { supported: false, passed: false };

  const printer = END_MARKER_PRINTERS[mapped.language];
  const marker = printer
    ? `__EQ_TEST_END_${crypto.randomBytes(8).toString("hex")}__`
    : null;
  const source = `${code}\n${testFunction}${printer ? printer(marker) : ""}`;

  const res = await postToPiston({
    language: mapped.language,
    version: mapped.version,
    files: [{ name: fileNameFor(String(language).toLowerCase(), mapped), content: source }],
  });
  if (!res.ok) throw new Error(`Code runner responded with ${res.status}`);

  const data = await res.json();
  const verdict = parseTestVerdict(data.run?.stdout, marker);
  return {
    supported: true,
    passed: verdict?.success === true,
    message: verdict?.message,
  };
}
