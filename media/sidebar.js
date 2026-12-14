'use strict';

// The list of the tools: a click, Enter or Space opens a tool, and the arrow keys move between them.
(() => {
  const vscode = acquireVsCodeApi();
  const tools = [...document.querySelectorAll('button')];

  function select(id) {
    for (const tool of tools) tool.classList.toggle('selected', tool.dataset.tool === id);
  }

  // The editor discards the page while the sidebar shows something else, but keeps its state.
  select(vscode.getState()?.selected);

  for (const [index, tool] of tools.entries()) {
    tool.addEventListener('click', () => {
      select(tool.dataset.tool);
      vscode.setState({ selected: tool.dataset.tool });
      vscode.postMessage({ open: tool.dataset.tool });
    });
    tool.addEventListener('keydown', (event) => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      tools[index + step]?.focus();
    });
  }
})();
