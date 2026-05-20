import type * as vscode from 'vscode';
import type { ExtensionConfig } from './config';
import type { ChatMessage } from './llmClient';
import { LlmClient, LlmClientError } from './llmClient';

export interface TranslationProgress {
  completed: number;
  total: number;
  chunkPreview: string;
}

export interface TranslatorOptions {
  onProgress?: (progress: TranslationProgress) => void;
}

export class TranslationError extends Error {
  constructor(message: string, readonly code: string, readonly cause?: unknown) {
    super(message);
    this.name = 'TranslationError';
  }
}

export class Translator {
  constructor(private readonly client: Pick<LlmClient, 'complete'>, private readonly config: ExtensionConfig) {}

  async translateDocument(markdown: string, token?: vscode.CancellationToken, options: TranslatorOptions = {}): Promise<string> {
    if (markdown.length > this.config.maxDocumentChars) {
      throw new TranslationError(
        `This Markdown document has ${markdown.length} characters, which exceeds the configured limit of ${this.config.maxDocumentChars}. Reduce the document or increase viewAnylangMd.maxDocumentChars before translating.`,
        'document-too-large'
      );
    }
    const chunks = chunkMarkdown(markdown, this.config.maxChunkChars);
    if (chunks.length === 0) return '';
    const results: string[] = [];
    for (let index = 0; index < chunks.length; index++) {
      throwIfCancelled(token);
      options.onProgress?.({ completed: index, total: chunks.length, chunkPreview: chunks[index].slice(0, 80) });
      const abortController = tokenToAbortController(token);
      try {
        const translated = await this.client.complete(buildMessages(chunks[index], this.config, index + 1, chunks.length), abortController.signal);
        results.push(translated);
        options.onProgress?.({ completed: index + 1, total: chunks.length, chunkPreview: chunks[index].slice(0, 80) });
      } catch (error) {
        if (error instanceof LlmClientError) {
          throw new TranslationError(`Translation failed for chunk ${index + 1}/${chunks.length}: ${error.message}`, error.code, error);
        }
        throw error;
      }
    }
    return results.join('\n\n');
  }
}

export function buildMessages(markdownChunk: string, config: ExtensionConfig, chunkNumber = 1, totalChunks = 1): ChatMessage[] {
  const source = config.sourceLanguage && config.sourceLanguage !== 'auto' ? config.sourceLanguage : 'the detected source language';
  return [
    {
      role: 'system',
      content: [
        'You translate Markdown documentation for reading inside VS Code.',
        'Preserve Markdown syntax and document structure.',
        'Translate prose, headings, list text, and table text.',
        'Do not translate fenced code block contents, inline code identifiers, URLs, or frontmatter keys.',
        'Return only translated Markdown, with no commentary.'
      ].join(' ')
    },
    {
      role: 'user',
      content: `Translate chunk ${chunkNumber}/${totalChunks} from ${source} to ${config.targetLanguage}. Preserve Markdown structure.\n\n${markdownChunk}`
    }
  ];
}

export function chunkMarkdown(markdown: string, maxChunkChars: number): string[] {
  const normalizedMax = Math.max(1000, maxChunkChars);
  const lines = markdown.split(/\r?\n/);
  const blocks: string[] = [];
  let current: string[] = [];
  let inFence = false;

  const flush = () => {
    if (current.length > 0) {
      blocks.push(current.join('\n'));
      current = [];
    }
  };

  for (const line of lines) {
    const isFence = /^\s*```/.test(line) || /^\s*~~~/.test(line);
    if (isFence) inFence = !inFence;
    if (!inFence && current.length > 0 && (line.trim() === '' || /^#{1,6}\s+/.test(line))) {
      flush();
      if (line.trim() === '') continue;
    }
    current.push(line);
  }
  flush();

  const chunks: string[] = [];
  let chunk = '';
  for (const block of blocks) {
    if (!chunk) {
      chunk = block;
      continue;
    }
    if (chunk.length + block.length + 2 <= normalizedMax) {
      chunk += `\n\n${block}`;
    } else {
      chunks.push(chunk);
      chunk = block;
    }
  }
  if (chunk) chunks.push(chunk);

  return chunks.flatMap(part => splitOversizedOutsideFences(part, normalizedMax)).filter(part => part.trim().length > 0);
}

function splitOversizedOutsideFences(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const lines = text.split('\n');
  const parts: string[] = [];
  let current = '';
  let inFence = false;
  for (const line of lines) {
    const isFence = /^\s*```/.test(line) || /^\s*~~~/.test(line);
    const candidate = current ? `${current}\n${line}` : line;
    if (!inFence && candidate.length > max && current.trim()) {
      parts.push(current);
      current = line;
    } else {
      current = candidate;
    }
    if (isFence) inFence = !inFence;
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function throwIfCancelled(token?: vscode.CancellationToken): void {
  if (token?.isCancellationRequested) {
    throw new TranslationError('Translation was cancelled.', 'cancelled');
  }
}

function tokenToAbortController(token?: vscode.CancellationToken): AbortController {
  const controller = new AbortController();
  if (token?.isCancellationRequested) controller.abort();
  token?.onCancellationRequested(() => controller.abort());
  return controller;
}
