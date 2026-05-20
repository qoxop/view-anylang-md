const SAFE_PROTOCOLS = /^(https?:|mailto:|#|\/)/i;

export function sanitizeHtml(html: string): string {
  let output = html;
  output = output.replace(/<\s*(script|iframe|style|object|embed|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  output = output.replace(/<\s*(script|iframe|style|object|embed|link|meta)\b[^>]*\/?>/gi, '');
  output = output.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  output = output.replace(/\s+(src|href)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (_match, attr: string, _raw: string, dq: string, sq: string, bare: string) => {
    const value = (dq ?? sq ?? bare ?? '').trim();
    if (!SAFE_PROTOCOLS.test(value)) return '';
    return ` ${attr.toLowerCase()}="${escapeAttribute(value)}"`;
  });
  output = output.replace(/\s+style\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return output;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}
