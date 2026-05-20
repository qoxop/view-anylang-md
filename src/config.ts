import * as vscode from 'vscode';

export interface ExtensionConfig {
  baseUrl: string;
  model: string;
  targetLanguage: string;
  sourceLanguage: string;
  requestTimeoutMs: number;
  maxChunkChars: number;
  maxDocumentChars: number;
}

export const CONFIG_SECTION = 'viewAnylangMd';

export function readConfig(workspaceConfig = vscode.workspace.getConfiguration(CONFIG_SECTION)): ExtensionConfig {
  return {
    baseUrl: normalizeBaseUrl(workspaceConfig.get<string>('baseUrl', 'https://api.openai.com/v1')),
    model: workspaceConfig.get<string>('model', 'gpt-4o-mini').trim(),
    targetLanguage: workspaceConfig.get<string>('targetLanguage', '中文').trim(),
    sourceLanguage: workspaceConfig.get<string>('sourceLanguage', 'auto').trim(),
    requestTimeoutMs: normalizeNumber(workspaceConfig.get<number>('requestTimeoutMs', 60_000), 60_000),
    maxChunkChars: normalizeNumber(workspaceConfig.get<number>('maxChunkChars', 6_000), 6_000),
    maxDocumentChars: normalizeNumber(workspaceConfig.get<number>('maxDocumentChars', 100_000), 100_000)
  };
}

export function validateConfig(config: ExtensionConfig): string[] {
  const missing: string[] = [];
  if (!config.baseUrl) missing.push('baseUrl');
  if (!config.model) missing.push('model');
  if (!config.targetLanguage) missing.push('targetLanguage');
  if (config.requestTimeoutMs < 1000) missing.push('requestTimeoutMs must be at least 1000');
  if (config.maxChunkChars < 1000) missing.push('maxChunkChars must be at least 1000');
  if (config.maxDocumentChars < 1000) missing.push('maxDocumentChars must be at least 1000');
  return missing;
}

export async function promptForBasicConfig(): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const baseUrl = await vscode.window.showInputBox({
    title: 'LLM API Base URL',
    prompt: 'Enter a chat-completions-compatible base URL, without /chat/completions.',
    value: config.get<string>('baseUrl', 'https://api.openai.com/v1'),
    ignoreFocusOut: true
  });
  if (baseUrl !== undefined) await config.update('baseUrl', baseUrl.trim(), vscode.ConfigurationTarget.Global);

  const model = await vscode.window.showInputBox({
    title: 'LLM Model',
    prompt: 'Enter the model name to send to the API.',
    value: config.get<string>('model', 'gpt-4o-mini'),
    ignoreFocusOut: true
  });
  if (model !== undefined) await config.update('model', model.trim(), vscode.ConfigurationTarget.Global);

  const targetLanguage = await vscode.window.showInputBox({
    title: 'Target Language',
    prompt: 'Enter the language to translate Markdown into.',
    value: config.get<string>('targetLanguage', '中文'),
    ignoreFocusOut: true
  });
  if (targetLanguage !== undefined) await config.update('targetLanguage', targetLanguage.trim(), vscode.ConfigurationTarget.Global);
}

function normalizeBaseUrl(value: string): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

function normalizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.floor(value) : fallback;
}
