# View Anylang Markdown

View Anylang Markdown is a VS Code extension for reading Markdown documentation in another language without leaving the editor. Open a Markdown file, click **Open Translated Markdown Preview** in the editor title area, and the extension opens a read-only translated preview beside the source document.

## MVP scope

The first version focuses on reading quality:

- Markdown-only input.
- Full-document translated preview, not selection-only translation.
- Generic chat-completions-compatible remote LLM API.
- API keys stored with VS Code SecretStorage.
- Read-only Webview preview with no Webview scripts and no network calls from the Webview.
- Clear errors for missing configuration, API failures, unsupported editors, cancellation, and over-limit documents.

Out of scope: rich editing, writing translations back to the source file, provider marketplace/account management, collaboration/sync, background bulk translation, and offline/local LLMs.

## Development setup

```bash
npm install
npm run compile
npm test
```

To run manually in VS Code:

1. Open this repository in VS Code.
2. Press `F5` or launch **Run Extension**.
3. In the Extension Development Host, open `fixtures/english-sample.md`.
4. Configure settings under **View Anylang MD**:
   - `viewAnylangMd.baseUrl` — base URL, for example `https://api.openai.com/v1`.
   - `viewAnylangMd.model` — model name.
   - `viewAnylangMd.targetLanguage` — target language, default `中文`.
5. Run **View Anylang MD: Set LLM API Key** and enter your API key. It is stored in SecretStorage, not `settings.json`.
6. Click the editor-title globe action or run **View Anylang MD: Open Translated Markdown Preview**.

## Configuration

| Setting | Default | Purpose |
| --- | --- | --- |
| `viewAnylangMd.baseUrl` | `https://api.openai.com/v1` | Chat-completions-compatible base URL, without `/chat/completions`. |
| `viewAnylangMd.model` | `gpt-4o-mini` | Model name sent to the API. |
| `viewAnylangMd.targetLanguage` | `中文` | Language to translate Markdown into. |
| `viewAnylangMd.sourceLanguage` | `auto` | Optional source language hint. |
| `viewAnylangMd.requestTimeoutMs` | `60000` | Per-chunk request timeout. |
| `viewAnylangMd.maxChunkChars` | `6000` | Maximum characters per translation chunk. |
| `viewAnylangMd.maxDocumentChars` | `100000` | Documents larger than this are not sent automatically. |

The API key is managed only through SecretStorage commands:

- **View Anylang MD: Set LLM API Key**
- **View Anylang MD: Clear LLM API Key**

## Security model

The Webview is intentionally dumb and read-only:

- `enableScripts: false` by default.
- `script-src 'none'` in the CSP.
- No remote JavaScript, remote CSS, command URLs, or Webview network requests.
- All LLM network calls happen in the extension host.
- Render boundary: translated Markdown string → Markdown renderer → sanitizer allowlist → inert HTML assigned to Webview.
- The sanitizer strips script tags, inline handlers, `javascript:` links, iframe/style tags, and unsafe attributes.

## Validation checklist

Automated:

```bash
npm run compile
npm test
```

Manual smoke test:

1. Open `fixtures/english-sample.md`.
2. Configure API settings and store an API key.
3. Click the translated preview editor-title action.
4. Confirm a side-by-side read-only translated preview opens.
5. Confirm headings, lists, paragraphs, and code blocks remain readable.
6. Confirm the source Markdown file remains unchanged.
7. Repeat with missing API key, invalid API URL, non-Markdown file, over-limit document, and `fixtures/malicious-sample.md`.

## Known limitations

- The Markdown renderer intentionally supports common Markdown structures for MVP. Some extensions may render differently from VS Code's built-in Markdown preview.
- Translation is not cached yet.
- Streaming/progress interactivity is not implemented in the Webview MVP.
