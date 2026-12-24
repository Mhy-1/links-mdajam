const ALLOWED = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const BARE_DOMAIN = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]|$)/i;

/**
 * Turns a stored address into something safe to put in `href`, or null.
 * `javascript:`, `data:` and unknown schemes are refused. A bare domain such as
 * `example.com/me` is a common slip in an admin form, so it gets `https://`.
 */
export function safeHref(raw: string): string | null {
  const text = raw.trim();
  const href = BARE_DOMAIN.test(text) ? `https://${text}` : text;
  try {
    // The address is returned as written, so click counts keep their old names.
    return ALLOWED.has(new URL(href).protocol) ? href : null;
  } catch {
    return null;
  }
}

export const opensInNewTab = (href: string): boolean => /^https?:/.test(href);
