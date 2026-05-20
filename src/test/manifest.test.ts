import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

type PackageJson = {
  contributes: {
    menus: { 'editor/title': Array<{ command: string; when: string }> };
    configuration: { properties: Record<string, unknown> };
  };
};

const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as PackageJson;

test('manifest exposes Markdown-only editor title translation action', () => {
  const item = manifest.contributes.menus['editor/title'].find(entry => entry.command === 'viewAnylangMd.openTranslatedPreview');
  assert.ok(item);
  assert.match(item.when, /resourceLangId == markdown/);
});

test('manifest keeps API key out of plain configuration settings', () => {
  const settingNames = Object.keys(manifest.contributes.configuration.properties);
  assert.equal(settingNames.some(name => /apiKey|secret|token/i.test(name)), false);
});
