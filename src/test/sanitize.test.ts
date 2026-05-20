import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml } from '../sanitize';
import { renderMarkdownToSafeHtml } from '../markdown';

test('sanitizeHtml removes executable constructs', () => {
  const dirty = `<h1 onclick="evil()">Hi</h1><script>alert(1)</script><a href="javascript:alert(2)">bad</a><iframe src="x"></iframe><style>bad</style>`;
  const clean = sanitizeHtml(dirty);
  assert.equal(/script/i.test(clean), false);
  assert.equal(/onclick/i.test(clean), false);
  assert.equal(/javascript:/i.test(clean), false);
  assert.equal(/iframe/i.test(clean), false);
  assert.equal(/style/i.test(clean), false);
});

test('renderMarkdownToSafeHtml preserves common Markdown structure', () => {
  const html = renderMarkdownToSafeHtml(`# 标题\n\n- 第一项\n- 第二项\n\n\`inline\`\n\n\`\`\`ts\nconst x = 1 < 2;\n\`\`\``);
  assert.match(html, /<h1>标题<\/h1>/);
  assert.match(html, /<ul>/);
  assert.match(html, /<li>第一项<\/li>/);
  assert.match(html, /<code>inline<\/code>/);
  assert.match(html, /<pre><code>const x = 1 &lt; 2;<\/code><\/pre>/);
});

test('renderMarkdownToSafeHtml strips malicious markdown html', () => {
  const html = renderMarkdownToSafeHtml(`# Unsafe\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(2))`);
  assert.equal(/script/i.test(html), false);
  assert.equal(/javascript:/i.test(html), false);
});
