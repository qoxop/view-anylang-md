import { escapeAttribute, escapeHtml, sanitizeHtml } from './sanitize';

export function renderMarkdownToSafeHtml(markdown: string): string {
  return sanitizeHtml(renderMarkdown(markdown));
}

export function renderMarkdown(markdown: string): string {
  const cleanedMarkdown = stripDangerousMarkdownHtml(markdown);
  const lines = cleanedMarkdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let inUl = false;
  let inOl = false;
  let inBlockquote = false;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${renderInline(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const closeLists = () => {
    if (inUl) { html.push('</ul>'); inUl = false; }
    if (inOl) { html.push('</ol>'); inOl = false; }
  };
  const closeBlockquote = () => {
    if (inBlockquote) { html.push('</blockquote>'); inBlockquote = false; }
  };

  for (const line of lines) {
    if (/^\s*```/.test(line) || /^\s*~~~/.test(line)) {
      flushParagraph(); closeLists(); closeBlockquote();
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (!line.trim()) {
      flushParagraph(); closeLists(); closeBlockquote();
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph(); closeLists(); closeBlockquote();
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      continue;
    }
    const ul = /^\s*[-*+]\s+(.+)$/.exec(line);
    if (ul) {
      flushParagraph(); closeBlockquote();
      if (inOl) { html.push('</ol>'); inOl = false; }
      if (!inUl) { html.push('<ul>'); inUl = true; }
      html.push(`<li>${renderInline(ul[1].trim())}</li>`);
      continue;
    }
    const ol = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (ol) {
      flushParagraph(); closeBlockquote();
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (!inOl) { html.push('<ol>'); inOl = true; }
      html.push(`<li>${renderInline(ol[1].trim())}</li>`);
      continue;
    }
    const quote = /^>\s?(.+)$/.exec(line);
    if (quote) {
      flushParagraph(); closeLists();
      if (!inBlockquote) { html.push('<blockquote>'); inBlockquote = true; }
      html.push(`<p>${renderInline(quote[1].trim())}</p>`);
      continue;
    }
    paragraph.push(line.trim());
  }
  if (inCode) html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  flushParagraph(); closeLists(); closeBlockquote();
  return html.join('\n');
}

function renderInline(value: string): string {
  let escaped = escapeHtml(value);
  const code: string[] = [];
  escaped = escaped.replace(/`([^`]+)`/g, (_m, inner: string) => {
    code.push(`<code>${inner}</code>`);
    return `\u0000CODE${code.length - 1}\u0000`;
  });
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text: string, href: string) => `<a href="${escapeAttribute(href)}">${text}</a>`);
  return escaped.replace(/\u0000CODE(\d+)\u0000/g, (_m, index: string) => code[Number(index)] ?? '');
}


function stripDangerousMarkdownHtml(markdown: string): string {
  return markdown
    .replace(/<\s*(script|iframe|style|object|embed|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|style|object|embed|link|meta)\b[^>]*\/?>/gi, '')
    .replace(/<[^>]+\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)[^>]*>/gi, '')
    .replace(/\[[^\]]+\]\(\s*javascript:[^)]+\)/gi, '');
}
