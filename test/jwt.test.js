'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { decode } = require('../src/jwt');

const NOW = Date.UTC(2026, 0, 2, 12);
const SECONDS = NOW / 1000;

const encode = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
const token = (payload, header = { alg: 'HS256', typ: 'JWT' }) => `${encode(header)}.${encode(payload)}.c2ln`;

test('decodes the example token of RFC 7519', () => {
  const example = 'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9'
    + '.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ'
    + '.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const { header, payload, times, expired } = decode(example, NOW);
  assert.equal(header, '{\n  "typ": "JWT",\n  "alg": "HS256"\n}');
  assert.equal(payload, '{\n  "iss": "joe",\n  "exp": 1300819380,\n  "http://example.com/is_root": true\n}');
  assert.deepEqual(times, ['Expires: 2011-03-22 18:43:00 UTC (14 years ago)']);
  assert.equal(expired, true);
});

test('values stay exactly as they are in the token', () => {
  assert.equal(decode(token('{"id":12345678901234567890,"n":"Andrés ✓"}')).payload,
    '{\n  "id": 12345678901234567890,\n  "n": "Andrés ✓"\n}');
});

test('accepts a Bearer prefix, line breaks and an empty signature', () => {
  const plain = token({ a: 1 });
  const expected = decode(plain);
  assert.deepEqual(decode(`Bearer ${plain}`), expected);
  assert.deepEqual(decode(`Authorization: Bearer ${plain}\n`), expected);
  assert.deepEqual(decode(`  ${plain.slice(0, 10)}\n  ${plain.slice(10)}`), expected);
  assert.deepEqual(decode(plain.replace(/[^.]*$/, '')), expected);
});

test('reports the times', () => {
  const at = (payload) => {
    const { times, expired, early } = decode(token(payload), NOW);
    return { times, expired, early };
  };
  assert.deepEqual(at({ exp: SECONDS + 7200, iat: SECONDS - 86400, nbf: SECONDS }), {
    times: [
      'Issued: 2026-01-01 12:00:00 UTC (1 day ago)',
      'Valid from: 2026-01-02 12:00:00 UTC (in 0 seconds)',
      'Expires: 2026-01-02 14:00:00 UTC (in 2 hours)',
    ],
    expired: false,
    early: false,
  });
  assert.equal(at({ exp: SECONDS }).expired, true);
  assert.equal(at({ nbf: SECONDS + 1 }).early, true);
  assert.deepEqual(at({}), { times: [], expired: false, early: false });
  assert.deepEqual(at({ exp: '1', nbf: 1e300 }).times, [
    'Valid from: not a valid time: 1e+300',
    'Expires: not a valid time: "1"',
  ]);
});

test('errors say what is wrong', () => {
  const cases = [
    ['abc', /3 parts .* found 1/],
    ['a.b.c.d.e', /encrypted/],
    [`.${encode({})}.x`, /header is not valid Base64URL/],
    [`${encode({})}.a+b/.x`, /payload is not valid Base64URL/],
    [`${encode({})}.abcde.x`, /payload is not valid Base64URL/],
    [`${encode({})}.${Buffer.from([0xff, 0xfe]).toString('base64url')}.x`, /payload is not valid UTF-8/],
    [token('{"a":'), /payload is not valid JSON/],
    [token('[1]'), /payload is not a JSON object/],
    [token('null'), /payload is not a JSON object/],
  ];
  for (const [text, message] of cases) assert.throws(() => decode(text), { message }, text);
});
