'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { format, minify, JsonError } = require('../src/json');

const SAMPLE = '{"name":"test","list":[1,2,{"a":true}],"nested":{"x":null},"none":{},"empty":[]}';

test('format puts one key or value on each line', () => {
  assert.equal(format(SAMPLE), JSON.stringify(JSON.parse(SAMPLE), null, 2));
  assert.equal(format(SAMPLE, 4), JSON.stringify(JSON.parse(SAMPLE), null, 4));
});

test('minify removes the spaces between tokens only', () => {
  assert.equal(minify(format(SAMPLE)), SAMPLE);
  assert.equal(minify(' { "a b" : " c  d " } \n'), '{"a b":" c  d "}');
});

test('values stay exactly as written', () => {
  const exact = '{"id":12345678901234567890,"n":1.0,"e":1E+2,"z":-0,"u":"\\u00e9\\/","k":1,"k":2,"10":0,"9":0}';
  assert.equal(minify(exact), exact);
  assert.equal(minify(format(exact)), exact);
});

test('a single value, a byte order mark and CRLF are accepted', () => {
  assert.equal(format(' "text" '), '"text"');
  assert.equal(minify('﻿{"a":1}'), '{"a":1}');
  assert.equal(minify('{\r\n"a":\t1\r\n}'), '{"a":1}');
});

test('deep nesting does not overflow the stack', () => {
  const deep = '['.repeat(50000) + ']'.repeat(50000);
  assert.equal(minify(deep), deep);
});

test('errors say what is wrong and where', () => {
  const cases = [
    ['', 'There is no JSON', 1, 1],
    ['{"a":1', 'The JSON ends too early', 1, 7],
    ['{\n  "a": 1,\n}', 'Expected a key in double quotes, found }', 3, 1],
    ['[1,]', 'Expected a value, found ]', 1, 4],
    ["{'a':1}", "Expected a key in double quotes, found '", 1, 2],
    ['{"a" 1}', 'Expected ":", found 1', 1, 6],
    ['[1 2]', 'Expected "," or "]", found 2', 1, 4],
    ['{"a":undefined}', 'Expected a value, found undefined', 1, 6],
    ['{} x', 'Expected the end of the JSON, found x', 1, 4],
    ['["a\nb"]', 'Line break in a string', 1, 4],
    ['["\\x"]', 'Invalid escape in a string', 1, 3],
    ['["abc', 'String without a closing quote', 1, 2],
  ];
  for (const [text, message, line, column] of cases) {
    assert.throws(() => format(text), (error) => {
      assert.ok(error instanceof JsonError);
      assert.deepEqual([error.message, error.line, error.column], [message, line, column], JSON.stringify(text));
      return true;
    });
  }
});

// Breaks valid JSON at every position and compares the verdict with JSON.parse.
test('accepts and rejects the same text as JSON.parse', () => {
  const source = '{"a":[1,-2.5e+3,true,null,"x\\n\\u00e9"],"b":{"c":{}, "d":[]}}';
  const inserts = ['', '"', '\\', ',', ':', '{', '}', '[', ']', '0', '-', '.', 'e', 't', ' ', '\n', ' ', '\u0001'];
  let checked = 0;
  for (let i = 0; i <= source.length; i++) {
    for (const insert of inserts) {
      for (const removed of [0, 1, 2]) {
        const text = source.slice(0, i) + insert + source.slice(i + removed);
        let expected;
        try { expected = JSON.parse(text); } catch { expected = undefined; }
        if (expected === undefined) {
          assert.throws(() => minify(text), JsonError, text);
        } else {
          assert.deepEqual(JSON.parse(minify(text)), expected, text);
          assert.deepEqual(JSON.parse(format(text)), expected, text);
        }
        checked++;
      }
    }
  }
  assert.ok(checked > 3000);
});
