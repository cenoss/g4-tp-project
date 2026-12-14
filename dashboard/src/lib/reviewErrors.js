// Error codes shared by the review server (scripts/review/*.mjs) and the control room. The room shows
// t(errorKey(code)) in the UI language; the server's English message is kept only for a "Technical detail" disclosure.
export const ERROR_CODES = [
  'pin_wrong', 'not_local', 'not_reviewer', 'only_peter',
  'already_full', 'rejected_needs_changes', 'already_signed', 'reason_required', 'note_required',
  'unknown_item', 'item_missing',
  'job_missing', 'job_running', 'job_not_queued', 'halted',
  'agent_pending', 'rate_limited', 'not_configured', 'duplicate', // the review API
  'bad_request', 'body_too_large', 'not_found', 'method_not_allowed', 'server_error',
  'offline', 'timeout', // client only
];

export const errorKey = (code) => (ERROR_CODES.includes(code) ? `err_${code}` : 'err_server_error');
