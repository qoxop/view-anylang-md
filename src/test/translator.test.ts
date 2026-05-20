import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, chunkMarkdown, Translator, TranslationError } from '../translator';
import type { ExtensionConfig } from '../config';

const config: ExtensionConfig = {
  baseUrl: 'https://example.test/v1',
  model: 'test-model',
  targetLanguage: '中文',
  sourceLanguage: 'auto',
  requestTimeoutMs: 1000,
  maxChunkChars: 1000,
  maxDocumentChars: 1000
};

test('chunkMarkdown does not split fenced code blocks', () => {
  const longParagraph = 'Long prose. '.repeat(140);
  const markdown = `# A\n\n${longParagraph}\n\n\`\`\`ts\nconst a = 1;\nconst b = 2;\n\`\`\`\n\n## B\n\nMore prose here.`;
  const chunks = chunkMarkdown(markdown, 1000);
  assert.ok(chunks.length >= 2);
  const codeChunk = chunks.find(chunk => chunk.includes('const a'));
  assert.ok(codeChunk?.includes('const b = 2;'));
  assert.equal((codeChunk?.match(/```/g) ?? []).length, 2);
});

test('buildMessages asks to preserve Markdown and code blocks', () => {
  const messages = buildMessages('# Hello', config, 1, 2);
  assert.equal(messages[0].role, 'system');
  assert.match(messages[0].content, /Preserve Markdown syntax/);
  assert.match(messages[0].content, /Do not translate fenced code block/);
  assert.match(messages[1].content, /Translate chunk 1\/2/);
});

test('Translator merges mocked chunk translations', async () => {
  const client = {
    async complete(messages: unknown[]) {
      return `translated:${messages.length}`;
    }
  };
  const translator = new Translator(client, config);
  const result = await translator.translateDocument('# Hello\n\nThis is a paragraph.');
  assert.match(result, /translated/);
});

test('Translator rejects over-limit documents before sending', async () => {
  let called = false;
  const translator = new Translator({ async complete() { called = true; return 'never'; } }, { ...config, maxDocumentChars: 5 });
  await assert.rejects(() => translator.translateDocument('too long'), (error: unknown) => {
    assert.ok(error instanceof TranslationError);
    assert.equal(error.code, 'document-too-large');
    return true;
  });
  assert.equal(called, false);
});
