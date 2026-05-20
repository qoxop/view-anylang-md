import test from 'node:test';
import assert from 'node:assert/strict';
import { LlmClient, LlmClientError } from '../llmClient';
import type { ExtensionConfig } from '../config';

const config: ExtensionConfig = {
  baseUrl: 'https://example.test/v1',
  model: 'test-model',
  targetLanguage: '中文',
  sourceLanguage: 'auto',
  requestTimeoutMs: 1000,
  maxChunkChars: 6000,
  maxDocumentChars: 100000
};

test('LlmClient posts chat-completions-compatible request', async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify({ choices: [{ message: { content: '译文' } }] }), { status: 200 });
  };
  const client = new LlmClient(config, 'secret-key', { fetchImpl: fetchImpl as typeof fetch });
  const result = await client.complete([{ role: 'user', content: 'Hello' }]);
  assert.equal(result, '译文');
  assert.equal(calls[0].url, 'https://example.test/v1/chat/completions');
  assert.equal((calls[0].init.headers as Record<string, string>).authorization, 'Bearer secret-key');
  assert.match(String(calls[0].init.body), /test-model/);
});

test('LlmClient classifies auth and malformed failures', async () => {
  const authClient = new LlmClient(config, 'key', { fetchImpl: (async () => new Response('nope', { status: 401 })) as typeof fetch });
  await assert.rejects(() => authClient.complete([{ role: 'user', content: 'x' }]), (error: unknown) => {
    assert.ok(error instanceof LlmClientError);
    assert.equal(error.code, 'auth');
    return true;
  });

  const malformedClient = new LlmClient(config, 'key', { fetchImpl: (async () => new Response('{}', { status: 200 })) as typeof fetch });
  await assert.rejects(() => malformedClient.complete([{ role: 'user', content: 'x' }]), (error: unknown) => {
    assert.ok(error instanceof LlmClientError);
    assert.equal(error.code, 'empty-response');
    return true;
  });
});
