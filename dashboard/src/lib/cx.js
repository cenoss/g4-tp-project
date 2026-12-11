/** Joins class names, skipping falsy values. (A one-liner instead of a package.) */
export const cx = (...parts) => parts.filter(Boolean).join(' ');
