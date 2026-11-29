import express from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  resolvePistonLanguage,
  fileNameFor,
  postToPiston,
  describeFetchError,
} from "../utils/pistonRunner.js";

// Limits that keep one request from tying up the code runner.
const MAX_CODE_LENGTH = 50_000;
const MAX_TEST_CASES = 25;

const router = express.Router();

const executeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user._id.toString(),
  message: { run: { output: "", stderr: "Too many execution requests. Please slow down." } },
});

// ── POST /execute ─────────────────────────────────────────────────────────
// Proxy to self-hosted Piston. Translates friendly language names to
// Piston runtime names (e.g. "javascript" → "node").
router.post("/execute", authenticate, executeLimiter, async (req, res) => {
  const { language, files } = req.body;

  if (!language || !Array.isArray(files) || !files.length) {
    return res.status(400).json({ run: { output: "", stderr: "Missing language or files" } });
  }

  const totalLength = files.reduce((sum, f) => sum + String(f?.content ?? "").length, 0);
  if (totalLength > MAX_CODE_LENGTH) {
    return res.status(413).json({ run: { output: "", stderr: "Code is too long to run." } });
  }

  const mapped = resolvePistonLanguage(language);
  if (!mapped) {
    return res.status(400).json({
      run: { output: "", stderr: `Language "${language}" is not supported. Add it in Admin → Curriculum settings.` },
    });
  }

  try {
    const pistonRes = await postToPiston({ language: mapped.language, version: mapped.version, files });

    if (!pistonRes.ok) {
      const errText = await pistonRes.text().catch(() => pistonRes.status);
      return res.status(502).json({
        run: { output: "", stderr: `Execution service error: ${errText}` },
      });
    }

    const data = await pistonRes.json();
    return res.json({
      run: {
        output: data.run?.stdout || "",
        stderr:  data.run?.stderr  || "",
      },
    });
  } catch (err) {
    return res.status(502).json({
      run: { output: "", stderr: `Could not reach execution service: ${describeFetchError(err)}` },
    });
  }
});

// ── POST /run-task ────────────────────────────────────────────────────────
// Run user code against test cases (playground task blocks in courses).
// Body: { language, code, testCases: [{ input, expectedOutput }] }
router.post("/run-task", authenticate, executeLimiter, async (req, res) => {
  const { language, code, testCases } = req.body;

  if (!language || !code || !Array.isArray(testCases) || testCases.length === 0) {
    return res.status(400).json({ testResults: [], error: "Missing required fields" });
  }
  if (typeof code !== "string" || code.length > MAX_CODE_LENGTH) {
    return res.status(413).json({ testResults: [], error: "Code is too long to run." });
  }
  if (testCases.length > MAX_TEST_CASES) {
    return res.status(400).json({
      testResults: [],
      error: `Too many test cases (max ${MAX_TEST_CASES}).`,
    });
  }

  const lang   = language.toLowerCase();
  const mapped = resolvePistonLanguage(lang);
  if (!mapped) {
    return res.status(400).json({
      testResults: [],
      error: `Language "${language}" is not supported.`,
    });
  }
  const fileName = fileNameFor(lang, mapped);
  const results  = [];

  for (const tc of testCases) {
    try {
      const pistonRes = await postToPiston({
        language: mapped.language,
        version:  mapped.version,
        files: [{ name: fileName, content: code }],
        stdin: tc?.input || "",
      });

      if (!pistonRes.ok) {
        results.push({
          input: tc?.input || "",
          expectedOutput: tc?.expectedOutput || "",
          actualOutput: `Execution service error (${pistonRes.status})`,
          passed: false,
        });
        continue;
      }

      const data   = await pistonRes.json();
      const actual = (data.run?.stdout || "").trim();
      const stderr = (data.run?.stderr  || "").trim();
      const expected = (tc?.expectedOutput || "").trim();

      results.push({
        input:          tc?.input || "",
        expectedOutput: expected,
        actualOutput:   actual || stderr,
        passed:         actual === expected,
      });
    } catch (err) {
      results.push({
        input:          tc?.input || "",
        expectedOutput: tc?.expectedOutput || "",
        actualOutput:   `Error: ${describeFetchError(err)}`,
        passed:         false,
      });
    }
  }

  return res.json({ testResults: results });
});

export default router;
