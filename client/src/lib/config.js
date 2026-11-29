// Single place for the backend address.
// VITE_API_URL is the full API base, e.g. "http://localhost:8080/api/v1".
export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1"
).replace(/\/+$/, "");

// Server origin (used by Socket.io), i.e. API_URL without the "/api/v1" suffix.
export const SERVER_URL = API_URL.replace(/\/api\/v1$/, "");
