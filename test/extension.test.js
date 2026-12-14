'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { contributes } = require('../package.json');

// The editor API exists only inside the editor, so the tests use this small stand-in.
const commands = new Map();
const providers = new Map();
const panels = [];
const vscode = {
  ViewColumn: { Active: -1 },
  Uri: { joinPath: (base, ...parts) => [base, ...parts].join('/') },
  commands: { registerCommand: (id, run) => commands.set(id, run) },
  window: {
    registerWebviewViewProvider: (id, provider) => providers.set(id, provider),
    createWebviewPanel: () => {
      const panel = {
        reveals: 0,
        reveal() { this.reveals++; },
        onDidDispose(listener) { this.close = listener; },
        webview: { asWebviewUri: (uri) => uri, onDidReceiveMessage() {} },
      };
      panels.push(panel);
      return panel;
    },
  },
};
const load = Module._load;
Module._load = (id, ...rest) => (id === 'vscode' ? vscode : load(id, ...rest));
require('../src/extension').activate({ extensionUri: 'ext', subscriptions: [] });

// The files of media/ that a page loads.
function filesOf(html) {
  const files = [...html.matchAll(/(?:src|href)="ext\/([^"]+)"/g)].map(([, file]) => file);
  for (const file of files) assert.ok(fs.existsSync(path.join(__dirname, '..', file)), file);
  return files;
}

test('package.json declares the same views and commands as the code', () => {
  assert.deepEqual([...providers.keys()], contributes.views.devTools.map(({ id }) => id));
  assert.deepEqual([...commands.keys()], contributes.commands.map(({ command }) => command));
});

test('the sidebar has one row for each command, and a click opens the tool', () => {
  let click;
  const webview = { asWebviewUri: (uri) => uri, onDidReceiveMessage: (listener) => { click = listener; } };
  providers.get('devTools.tools').resolveWebviewView({ webview });
  const ids = [...webview.html.matchAll(/data-tool="([^"]+)"/g)].map(([, id]) => id);
  assert.deepEqual(ids.map((id) => `devTools.${id}.open`), [...commands.keys()]);
  assert.equal(filesOf(webview.html).length, 2 + ids.length);

  for (const id of ids) {
    panels.length = 0;
    click({ open: id });
    assert.equal(panels.length, 1);
    panels[0].close();
  }
});

test('each tool has one tab, opens a new one after it is closed, and uses files that exist', () => {
  for (const open of commands.values()) {
    panels.length = 0;
    open();
    open();
    assert.equal(panels.length, 1);
    assert.equal(panels[0].reveals, 1);
    panels[0].close();
    open();
    assert.equal(panels.length, 2);
    assert.equal(filesOf(panels[1].webview.html).length, 3);
  }
});
