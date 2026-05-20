import * as vscode from 'vscode';

const API_KEY_SECRET = 'viewAnylangMd.apiKey';

export class SecretStore {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  getApiKey(): Thenable<string | undefined> {
    return this.secrets.get(API_KEY_SECRET);
  }

  async setApiKey(value: string): Promise<void> {
    await this.secrets.store(API_KEY_SECRET, value);
  }

  async clearApiKey(): Promise<void> {
    await this.secrets.delete(API_KEY_SECRET);
  }
}

export async function promptAndStoreApiKey(store: SecretStore): Promise<boolean> {
  const apiKey = await vscode.window.showInputBox({
    title: 'Set LLM API Key',
    prompt: 'Stored securely with VS Code SecretStorage. It is not written to settings.json.',
    password: true,
    ignoreFocusOut: true,
    validateInput: value => value.trim() ? undefined : 'API key cannot be empty.'
  });
  if (apiKey === undefined) return false;
  await store.setApiKey(apiKey.trim());
  vscode.window.showInformationMessage('View Anylang MD API key saved securely.');
  return true;
}
