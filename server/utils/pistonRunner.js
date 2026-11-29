// Shared helpers for the self-hosted Piston code runner (Docker, port 2000).
// Override the endpoint with the PISTON_URL env var.

const DEFAULT_PISTON_URL = "http://localhost:2000/api/v2/execute";

// Read lazily so the value from .env is always honoured.
export const getPistonUrl = () => process.env.PISTON_URL || DEFAULT_PISTON_URL;

// Default time limit for one Piston request. Piston enforces its own run
// timeout, this guards against the service hanging.
export const PISTON_TIMEOUT_MS = 20_000;

// Language map: friendly name → Piston execute API language + version.
// The self-hosted Piston execute API uses the same friendly names as our app —
// only exceptions are aliases (cpp→c++, csharp→c#, golang→go).
export const PISTON_LANG_MAP = {
  javascript:  { language: "javascript", version: "18.15.0" },
  js:          { language: "javascript", version: "18.15.0" },
  typescript:  { language: "typescript", version: "5.0.3"   },
  ts:          { language: "typescript", version: "5.0.3"   },
  python:      { language: "python",     version: "3.10.0"  },
  python3:     { language: "python",     version: "3.10.0"  },
  py:          { language: "python",     version: "3.10.0"  },
  java:        { language: "java",       version: "15.0.2"  },
  "c++":       { language: "c++",        version: "10.2.0"  },
  cpp:         { language: "c++",        version: "10.2.0"  },
  c:           { language: "c",          version: "10.2.0"  },
  go:          { language: "go",         version: "1.16.2"  },
  golang:      { language: "go",         version: "1.16.2"  },
  rust:        { language: "rust",       version: "1.68.2"  },
  kotlin:      { language: "kotlin",     version: "1.8.20"  },
  ruby:        { language: "ruby",       version: "3.0.1"   },
  rb:          { language: "ruby",       version: "3.0.1"   },
  php:         { language: "php",        version: "8.2.3"   },
  csharp:      { language: "mono",       version: "6.12.0"  },
  "c#":        { language: "mono",       version: "6.12.0"  },
  cs:          { language: "mono",       version: "6.12.0"  },
  swift:       { language: "swift",      version: "5.3.3"   },
  dart:        { language: "dart",       version: "2.19.6"  },
};

export const FILE_EXTENSIONS = {
  node: "js",        javascript: "js",  typescript: "ts",
  python: "py",      java: "java",      gcc: "cpp",
  go: "go",          rust: "rs",        kotlin: "kt",
  ruby: "rb",        php: "php",        mono: "cs",        dart: "dart",
  swift: "swift",
  // friendly names
  "c++": "cpp",      cpp: "cpp",        c: "c",
  csharp: "cs",      "c#": "cs",        cs: "cs",
};

export const resolvePistonLanguage = (language) =>
  PISTON_LANG_MAP[language?.toLowerCase?.()] || null;

export const fileNameFor = (friendlyLang, mapped) =>
  `main.${FILE_EXTENSIONS[mapped.language] || FILE_EXTENSIONS[friendlyLang] || friendlyLang}`;

/**
 * POST a job to Piston. Resolves with the Response; rejects on network
 * failure or when the request takes longer than `timeoutMs`.
 */
export async function postToPiston(body, timeoutMs = PISTON_TIMEOUT_MS) {
  return fetch(getPistonUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export const describeFetchError = (err) =>
  err?.name === "TimeoutError" || err?.name === "AbortError"
    ? "Execution timed out"
    : err?.message || "Unknown error";
