import * as vscode from 'vscode';
import { readConfig, validateConfig, promptForBasicConfig } from './config';
import { LlmClient } from './llmClient';
import { SecretStore, promptAndStoreApiKey } from './secrets';
import { TranslationPreviewPanel } from './previewPanel';
import { Translator } from './translator';

export function registerCommands(context: vscode.ExtensionContext): void {
  const secrets = new SecretStore(context.secrets);
  const preview = new TranslationPreviewPanel(context.extensionUri);

  context.subscriptions.push(
    vscode.commands.registerCommand('viewAnylangMd.openTranslatedPreview', async () => {
      await openTranslatedPreview(secrets, preview);
    }),
    vscode.commands.registerCommand('viewAnylangMd.setApiKey', async () => {
      await promptAndStoreApiKey(secrets);
    }),
    vscode.commands.registerCommand('viewAnylangMd.clearApiKey', async () => {
      await secrets.clearApiKey();
      vscode.window.showInformationMessage('View Anylang MD API key cleared.');
    }),
    { dispose: () => preview.dispose() }
  );
}

async function openTranslatedPreview(secrets: SecretStore, preview: TranslationPreviewPanel): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'markdown') {
    vscode.window.showWarningMessage('Open a Markdown file before starting translated preview.');
    return;
  }

  const config = readConfig();
  const missing = validateConfig(config);
  if (missing.length > 0) {
    const action = await vscode.window.showWarningMessage(
      `View Anylang MD configuration is incomplete: ${missing.join(', ')}.`,
      'Configure Now'
    );
    if (action === 'Configure Now') await promptForBasicConfig();
    return;
  }

  let apiKey = await secrets.getApiKey();
  if (!apiKey) {
    const action = await vscode.window.showWarningMessage('View Anylang MD needs an LLM API key before translating.', 'Set API Key');
    if (action === 'Set API Key') {
      const saved = await promptAndStoreApiKey(secrets);
      if (saved) apiKey = await secrets.getApiKey();
    }
    if (!apiKey) return;
  }

  const client = new LlmClient(config, apiKey);
  const translator = new Translator(client, config);
  await preview.show(editor.document, translator);
}
