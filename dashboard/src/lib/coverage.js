// What the loaded data covers. The manifest carries it (`coverage`); until a release says otherwise,
// this release's window applies. Dates are YYYY-MM-DD.
export const DEFAULT_COVERAGE = {
  events_from: '2026-09-01', events_to: '2026-12-05',
  pending_from: '2025-01-01', pending_to: '2026-08-31', // empty (null) once every batch is loaded
};
