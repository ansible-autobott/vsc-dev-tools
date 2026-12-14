'use strict';

// Runs on the page of every tool, before the script of the tool, which uses these names.
const vscode = acquireVsCodeApi();
const box = document.getElementById('text');
const status = document.getElementById('status');

function setStatus(text, isError) {
  status.textContent = text;
  status.classList.toggle('error', isError);
}

// Opening the tab puts the cursor in the box, ready to paste. The editor ignores `autofocus` here.
function focusBox() {
  if (document.activeElement === document.body) box.focus();
}
window.addEventListener('focus', focusBox);
focusBox();
