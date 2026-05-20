import * as vscode from 'vscode';
import { renderMarkdownToSafeHtml } from './markdown';
import type { Translator } from './translator';

export class TranslationPreviewPanel {
  private panel?: vscode.WebviewPanel;
  private currentRun?: vscode.CancellationTokenSource;

  constructor(private readonly extensionUri: vscode.Uri) {}

  async show(document: vscode.TextDocument, translator: Translator): Promise<void> {
    this.currentRun?.cancel();
    this.currentRun?.dispose();
    const run = new vscode.CancellationTokenSource();
    this.currentRun = run;

    const title = `Translated: ${document.fileName.split(/[\\/]/).pop() ?? 'Markdown'}`;
    if (!this.panel) {
      this.panel = vscode.window.createWebviewPanel(
        'viewAnylangMd.preview',
        title,
        vscode.ViewColumn.Beside,
        {
          enableScripts: false,
          retainContextWhenHidden: false,
          localResourceRoots: [this.extensionUri]
        }
      );
      this.panel.onDidDispose(() => this.handlePanelDisposed(), undefined, []);
    } else {
      this.panel.title = title;
      this.panel.reveal(vscode.ViewColumn.Beside, true);
    }

    this.setLoading(0, 1);
    try {
      const translatedMarkdown = await translator.translateDocument(document.getText(), run.token, {
        onProgress: progress => {
          if (this.isCurrent(run)) this.setLoading(progress.completed, progress.total);
        }
      });
      if (!this.isCurrent(run)) return;
      const safeHtml = renderMarkdownToSafeHtml(translatedMarkdown);
      this.setResult(safeHtml);
    } catch (error) {
      if (!this.isCurrent(run)) return;
      const message = error instanceof Error ? error.message : 'Unknown translation error.';
      this.setError(message);
    }
  }

  dispose(): void {
    this.cancelCurrentRun();
    const panel = this.panel;
    this.panel = undefined;
    panel?.dispose();
  }

  private handlePanelDisposed(): void {
    this.cancelCurrentRun();
    this.panel = undefined;
  }

  private cancelCurrentRun(): void {
    this.currentRun?.cancel();
    this.currentRun?.dispose();
    this.currentRun = undefined;
  }

  private isCurrent(run: vscode.CancellationTokenSource): boolean {
    return this.currentRun === run && !run.token.isCancellationRequested && !!this.panel;
  }

  private setLoading(completed: number, total: number): void {
    const progress = total > 1 ? `<p class="muted">Translated ${completed}/${total} chunks…</p>` : '<p class="muted">Preparing translation…</p>';
    this.setBody(`<main><h1>Translating Markdown…</h1>${progress}</main>`);
  }

  private setError(message: string): void {
    this.setBody(`<main><h1>Translation failed</h1><p class="error">${escapeWebviewText(message)}</p><p class="muted">Check your configuration, API key, network, or document size and try again.</p></main>`);
  }

  private setResult(safeHtml: string): void {
    this.setBody(`<main class="markdown-body">${safeHtml || '<p class="muted">The translated document is empty.</p>'}</main>`);
  }

  private setBody(body: string): void {
    if (!this.panel) return;
    this.panel.webview.html = htmlShell(body);
  }
}

function htmlShell(body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'none';">
<title>Translated Markdown Preview</title>
<style>
  :root { color-scheme: light dark; }
  body { font-family: var(--vscode-font-family); color: var(--vscode-editor-foreground); background: var(--vscode-editor-background); line-height: 1.6; padding: 0; margin: 0; }
  main { box-sizing: border-box; max-width: 980px; margin: 0 auto; padding: 24px 32px 48px; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin-top: 1.4em; margin-bottom: 0.55em; }
  h1 { border-bottom: 1px solid var(--vscode-editorWidget-border, #6666); padding-bottom: .25em; }
  p, ul, ol, blockquote, pre { margin: 0.8em 0; }
  code { font-family: var(--vscode-editor-font-family, monospace); background: var(--vscode-textCodeBlock-background); padding: 0.1em 0.3em; border-radius: 3px; }
  pre { overflow: auto; padding: 12px; background: var(--vscode-textCodeBlock-background); border-radius: 6px; }
  pre code { padding: 0; background: transparent; }
  blockquote { border-left: 3px solid var(--vscode-textBlockQuote-border); color: var(--vscode-textBlockQuote-foreground); padding-left: 12px; }
  a { color: var(--vscode-textLink-foreground); }
  .muted { color: var(--vscode-descriptionForeground); }
  .error { color: var(--vscode-errorForeground); white-space: pre-wrap; }
</style>
</head>
<body>${body}</body>
</html>`;
}

function escapeWebviewText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
