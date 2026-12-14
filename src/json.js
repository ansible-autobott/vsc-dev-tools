'use strict';

// Formats and minifies JSON by changing only the whitespace between its tokens. The text is never
// turned into JavaScript values, so large numbers, escapes, duplicate keys and key order stay as they are.

class JsonError extends Error {
  /**
   * @param {string} message
   * @param {string} text the whole input
   * @param {number} offset position of the error in it
   */
  constructor(message, text, offset) {
    super(message);
    this.name = 'JsonError';
    this.offset = offset;
    const before = text.slice(0, offset).split('\n');
    this.line = before.length;
    this.column = before[before.length - 1].length + 1;
  }
}

const WHITESPACE = /[ \t\r\n]*/y;
const NUMBER = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
const WORD = /[A-Za-z_$][\w$]*/y;
const ESCAPE = /\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})/y;

function matchAt(regex, text, offset) {
  regex.lastIndex = offset;
  const match = regex.exec(text);
  return match ? match[0] : '';
}

/** Returns the string literal that starts at offset, quotes included. */
function readString(text, offset) {
  let i = offset + 1;
  while (i < text.length) {
    const char = text[i];
    if (char === '"') return text.slice(offset, i + 1);
    if (char === '\\') {
      const escape = matchAt(ESCAPE, text, i);
      if (!escape) throw new JsonError('Invalid escape in a string', text, i);
      i += escape.length;
    } else if (char < ' ') {
      throw new JsonError(char === '\n' ? 'Line break in a string' : 'Control character in a string', text, i);
    } else {
      i++;
    }
  }
  throw new JsonError('String without a closing quote', text, offset);
}

/** Returns the number, true, false or null that starts at offset. */
function readLiteral(text, offset) {
  const number = matchAt(NUMBER, text, offset);
  if (number) return number;
  const word = matchAt(WORD, text, offset);
  if (word === 'true' || word === 'false' || word === 'null') return word;
  throw unexpected(text, offset);
}

function unexpected(text, offset, expected = 'a value') {
  const found = matchAt(WORD, text, offset) || String.fromCodePoint(text.codePointAt(offset));
  return new JsonError(`Expected ${expected}, found ${found}`, text, offset);
}

/**
 * Splits the text into its JSON tokens and checks the syntax (RFC 8259) on the way.
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  const tokens = [];
  const closers = []; // the closing bracket of every open object and array
  let state = 'value';
  let i = text.startsWith('﻿') ? 1 : 0;

  const afterValue = () => (closers.length ? 'comma' : 'end');

  for (;;) {
    i += matchAt(WHITESPACE, text, i).length;
    if (i >= text.length) {
      if (state === 'end') return tokens;
      throw new JsonError(tokens.length ? 'The JSON ends too early' : 'There is no JSON', text, text.length);
    }

    const char = text[i];
    const closer = closers[closers.length - 1];
    let token = char;

    if (char === closer && (state === 'comma' || state === 'firstKey' || state === 'firstValue')) {
      closers.pop();
      state = afterValue();
    } else if (state === 'value' || state === 'firstValue') {
      if (char === '{') {
        closers.push('}');
        state = 'firstKey';
      } else if (char === '[') {
        closers.push(']');
        state = 'firstValue';
      } else {
        token = char === '"' ? readString(text, i) : readLiteral(text, i);
        state = afterValue();
      }
    } else if (state === 'key' || state === 'firstKey') {
      if (char !== '"') throw unexpected(text, i, 'a key in double quotes');
      token = readString(text, i);
      state = 'colon';
    } else if (state === 'colon') {
      if (char !== ':') throw unexpected(text, i, '":"');
      state = 'value';
    } else if (state === 'comma') {
      if (char !== ',') throw unexpected(text, i, `"," or "${closer}"`);
      state = closer === '}' ? 'key' : 'value';
    } else {
      throw unexpected(text, i, 'the end of the JSON');
    }

    tokens.push(token);
    i += token.length;
  }
}

/**
 * @param {string} text
 * @param {number} indent spaces per level
 * @returns {string} one key or value per line
 */
function format(text, indent = 2) {
  const tokens = tokenize(text);
  const out = [];
  let depth = 0;
  const newLine = () => '\n' + ' '.repeat(indent * depth);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '{' || token === '[') {
      const next = tokens[i + 1];
      if (next === '}' || next === ']') {
        out.push(token, next); // empty: keep it on one line
        i++;
      } else {
        depth++;
        out.push(token, newLine());
      }
    } else if (token === '}' || token === ']') {
      depth--;
      out.push(newLine(), token);
    } else if (token === ',') {
      out.push(token, newLine());
    } else if (token === ':') {
      out.push(': ');
    } else {
      out.push(token);
    }
  }
  return out.join('');
}

/**
 * @param {string} text
 * @returns {string} everything on one line, without spaces between the tokens
 */
function minify(text) {
  return tokenize(text).join('');
}

module.exports = { format, minify, JsonError };
