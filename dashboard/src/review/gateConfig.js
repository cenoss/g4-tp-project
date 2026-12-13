/* global __REVIEW_GATE__ */
// The control-room gate hash, injected by vite.config.js from REVIEW_ACCESS_CODE (only the SHA-256 hash, never the code).
// null when the code was not set at build or dev start: the room is then not offered at all (fail closed).
export const REVIEW_GATE = typeof __REVIEW_GATE__ !== 'undefined' && /^[0-9a-f]{64}$/.test(String(__REVIEW_GATE__)) ? __REVIEW_GATE__ : null;
// Written against the define constant itself, so a build without the code folds it to false and drops the room chunk.
export const ROOM_ENABLED = typeof __REVIEW_GATE__ !== 'undefined' && __REVIEW_GATE__ !== null;
/* global __REVIEW_API__ */
// The hosted review service for the live room (REVIEW_API_URL at build): a public https URL, or null (live room read-only).
export const REVIEW_API = typeof __REVIEW_API__ !== 'undefined' && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(String(__REVIEW_API__)) ? __REVIEW_API__ : null;
