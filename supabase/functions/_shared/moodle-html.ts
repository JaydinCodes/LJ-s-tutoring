// Shared fail-closed Moodle HTML canonicaliser and HTTPS origin validator.
//
// Used identically by both `admin-moodle-sync` (when discovering/approving Moodle
// labels and gradebook feedback) and `moodle-courses` (when verifying Moodle output
// against approved plain text). Zero external dependencies so it runs identically
// in Deno Edge Runtime and Node unit tests.

export type CanonicalHtmlResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

const FORBIDDEN_TAG_RE =
  /<\s*\/?\s*(?:script|style|iframe|object|embed|svg|math|form|input|button|textarea|select|link|meta|base|img|video|audio|source|track|canvas|template|noscript|applet|a)\b/i;

const EVENT_HANDLER_RE = /\son[a-z]+\s*=/i;
const DANGEROUS_URI_RE = /(?:javascript|vbscript|data)\s*:/i;
const ENCODED_ANGLE_RE = /&(?:lt|gt|#0*60|#0*62|#x0*3c|#x0*3e);/i;

const ALLOWED_BLOCK_TAGS = new Set(['div', 'p', 'br']);
const ALLOWED_INLINE_TAGS = new Set(['span', 'strong', 'b', 'em', 'i', 'u', 'sub', 'sup']);
const ALLOWED_ATTRS = new Set(['class', 'dir', 'lang', 'style']);

const SAFE_STYLE_DECL_RE =
  /^(?:text-align\s*:\s*(?:left|right|center|justify|start|end)|direction\s*:\s*(?:ltr|rtl))$/i;

const HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  '#39': "'",
  '#039': "'",
  '#x27': "'",
  apos: "'",
  ndash: '\u2013',
  mdash: '\u2014',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
};

function hasOnlySafeAttributes(attrString: string): boolean {
  const trimmed = attrString.trim();
  if (!trimmed) return true;

  // Walk attribute="value" / attribute='value' / bare boolean tokens strictly.
  const attrRe = /([a-zA-Z][a-zA-Z0-9:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let lastIndex = 0;
  for (const match of trimmed.matchAll(attrRe)) {
    const start = match.index ?? 0;
    if (trimmed.slice(lastIndex, start).trim() !== '') return false;
    lastIndex = start + match[0].length;

    const name = match[1].toLowerCase();
    if (!ALLOWED_ATTRS.has(name)) return false;

    const value = (match[2] ?? match[3] ?? match[4] ?? '').trim();
    if (name === 'class' && !/^[A-Za-z0-9_\s-]{0,120}$/.test(value)) return false;
    if (name === 'dir' && !/^(?:ltr|rtl|auto)$/i.test(value)) return false;
    if (name === 'lang' && !/^[A-Za-z0-9-]{1,20}$/.test(value)) return false;
    if (name === 'style') {
      const declarations = value.split(';').map((s) => s.trim()).filter(Boolean);
      for (const decl of declarations) {
        if (!SAFE_STYLE_DECL_RE.test(decl)) return false;
      }
    }
  }
  return trimmed.slice(lastIndex).trim() === '';
}

/**
 * Strictly canonicalises benign Moodle TinyMCE/Atto HTML into plain text.
 * Fails closed on active/scripted markup, disallowed tags, encoded angle
 * brackets, control characters, or empty/oversized output.
 */
export function canonicalizeMoodlePlainText(
  raw: unknown,
  maxLength = 500,
): CanonicalHtmlResult {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'not_a_string' };
  }
  if (raw.length > 16_384) {
    return { ok: false, reason: 'html_too_large' };
  }
  if (FORBIDDEN_TAG_RE.test(raw)) {
    return { ok: false, reason: 'forbidden_html_tag' };
  }
  if (EVENT_HANDLER_RE.test(raw) || DANGEROUS_URI_RE.test(raw)) {
    return { ok: false, reason: 'dangerous_html_content' };
  }
  if (ENCODED_ANGLE_RE.test(raw)) {
    return { ok: false, reason: 'encoded_angle_bracket' };
  }
  if (/<!--/.test(raw)) {
    return { ok: false, reason: 'html_comment_disallowed' };
  }

  let output = '';
  let index = 0;
  while (index < raw.length) {
    const open = raw.indexOf('<', index);
    if (open === -1) {
      const tail = raw.slice(index);
      if (tail.includes('>')) return { ok: false, reason: 'stray_angle_bracket' };
      output += tail;
      break;
    }

    const before = raw.slice(index, open);
    if (before.includes('>')) return { ok: false, reason: 'stray_angle_bracket' };
    output += before;

    const close = raw.indexOf('>', open + 1);
    if (close === -1) return { ok: false, reason: 'unclosed_html_tag' };

    const inner = raw.slice(open + 1, close);
    if (inner.includes('<')) return { ok: false, reason: 'nested_angle_bracket' };

    const tagMatch = /^(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b([\s\S]*?)(\/?)$/.exec(inner.trim());
    if (!tagMatch) return { ok: false, reason: 'malformed_html_tag' };

    const isClosing = tagMatch[1] === '/';
    const tagName = tagMatch[2].toLowerCase();
    const attrs = tagMatch[3] ?? '';
    const isSelfClosing = tagMatch[4] === '/';

    const isBlock = ALLOWED_BLOCK_TAGS.has(tagName);
    const isInline = ALLOWED_INLINE_TAGS.has(tagName);
    if (!isBlock && !isInline) {
      return { ok: false, reason: `disallowed_tag_${tagName}` };
    }
    if (isClosing && (attrs.trim() !== '' || isSelfClosing)) {
      return { ok: false, reason: 'malformed_closing_tag' };
    }
    if (!isClosing && !hasOnlySafeAttributes(attrs)) {
      return { ok: false, reason: `disallowed_attributes_${tagName}` };
    }

    if (isBlock) {
      output += ' ';
    }
    index = close + 1;
  }

  // Single-pass entity decode (never double-unescape).
  const decoded = output.replace(
    /&(nbsp|amp|quot|#0?39|#x27|apos|ndash|mdash|lsquo|rsquo|ldquo|rdquo);/gi,
    (_match, entity: string) => HTML_ENTITIES[entity.toLowerCase()] ?? '',
  );

  // Reject control characters other than normal whitespace (\r, \n, \t).
  if (/[\p{Cc}]/u.test(decoded.replace(/[\r\n\t]/g, ''))) {
    return { ok: false, reason: 'control_character' };
  }

  const normalized = decoded
    .replace(/[\r\n\t\u00a0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return { ok: false, reason: 'empty_text' };
  }
  if (normalized.length > maxLength) {
    return { ok: false, reason: 'text_too_long' };
  }
  if (/[<>\p{Cc}]/u.test(normalized)) {
    return { ok: false, reason: 'unsafe_characters' };
  }

  return { ok: true, text: normalized };
}

export function normalizeHttpsMoodleBaseUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (parsed.pathname !== '' && parsed.pathname !== '/') return null;

  const host = parsed.hostname.toLowerCase();
  if (
    !host
    || host === 'localhost'
    || host.endsWith('.local')
    || host === '::1'
    || /^127\./.test(host)
    || /^10\./.test(host)
    || /^169\.254\./.test(host)
    || /^192\.168\./.test(host)
    || /^172\.(?:1[6-9]|2\d|3[0-1])\./.test(host)
    || /^\[?fe80:/i.test(host)
    || /^\[?fc|^\[?fd/i.test(host)
  ) {
    return null;
  }
  return parsed.origin;
}
