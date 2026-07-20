/**
 * Derives a human-friendly name from an email address.
 * e.g. "julian.sterling23@college.edu" -> "Julian Sterling"
 *      "alex_johnson"                  -> "Alex Johnson"
 *      "rsharma7"                      -> "Rsharma7" (no separator found, best-effort)
 */
function nameFromEmail(email) {
  if (!email) return '';
  const localPart = email.split('@')[0];

  // Strip trailing numeric IDs like "julian.sterling23" -> "julian.sterling"
  const withoutTrailingDigits = localPart.replace(/\d+$/, '');
  const cleaned = withoutTrailingDigits.length ? withoutTrailingDigits : localPart;

  const words = cleaned
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());

  return words.length ? words.join(' ') : localPart;
}

module.exports = nameFromEmail;
