import type { ExtensionConfig } from './config';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmClientOptions {
  fetchImpl?: typeof fetch;
}

export class LlmClientError extends Error {
  constructor(message: string, readonly code: string, readonly status?: number) {
    super(message);
    this.name = 'LlmClientError';
  }
}

export class LlmClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: ExtensionConfig, private readonly apiKey: string, options: LlmClientOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async complete(messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
    const timeout = AbortSignal.timeout(this.config.requestTimeoutMs);
    const combined = combineSignals([timeout, signal].filter(Boolean) as AbortSignal[]);
    const response = await this.fetchImpl(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        temperature: 0.1
      }),
      signal: combined
    }).catch((error: unknown) => {
      if (isAbort(error)) throw new LlmClientError('The translation request timed out or was cancelled.', 'cancelled');
      throw new LlmClientError(error instanceof Error ? error.message : 'Network request failed.', 'network');
    });

    if (!response.ok) {
      const body = await safeResponseText(response);
      const summary = body ? ` ${body.slice(0, 300)}` : '';
      throw new LlmClientError(`LLM API request failed with HTTP ${response.status}.${summary}`, httpCode(response.status), response.status);
    }

    const json = await response.json().catch(() => {
      throw new LlmClientError('LLM API returned malformed JSON.', 'malformed-response');
    }) as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = json.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new LlmClientError('LLM API response did not include translated text.', 'empty-response');
    }
    return content.trim();
  }
}

function httpCode(status: number): string {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate-limit';
  if (status >= 500) return 'server';
  return 'http';
}

async function safeResponseText(response: Response): Promise<string> {
  try { return await response.text(); } catch { return ''; }
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError' || error instanceof Error && /abort|cancel|timeout/i.test(error.name + error.message);
}

function combineSignals(signals: AbortSignal[]): AbortSignal {
  if (signals.length === 1) return signals[0];
  const controller = new AbortController();
  const abort = () => controller.abort();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort();
      break;
    }
    signal.addEventListener('abort', abort, { once: true });
  }
  return controller.signal;
}
