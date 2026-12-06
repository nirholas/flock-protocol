'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { toBigIntLE, toBigIntBE, toBufferLE, toBufferBE } = require('./index.js');

test('round trips little and big endian', () => {
  const n = 0x0102030405060708n;
  assert.equal(toBigIntLE(toBufferLE(n, 8)), n);
  assert.equal(toBigIntBE(toBufferBE(n, 8)), n);
  assert.deepEqual([...toBufferLE(n, 8)], [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual([...toBufferBE(n, 8)], [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('empty buffer is zero and short values are zero padded', () => {
  assert.equal(toBigIntLE(Buffer.alloc(0)), 0n);
  assert.equal(toBigIntBE(Buffer.alloc(0)), 0n);
  assert.deepEqual([...toBufferLE(1n, 4)], [1, 0, 0, 0]);
});

test('values wider than the width keep the low-order bytes and never write out of bounds', () => {
  const out = toBufferLE(0x1ffn, 1);
  assert.equal(out.length, 1);
  assert.equal(out[0], 0xff);
  assert.equal(toBufferBE(2n ** 128n + 5n, 8).length, 8);
});

test('does not mutate its input', () => {
  const b = Buffer.from([1, 2, 3]);
  toBigIntLE(b);
  assert.deepEqual([...b], [1, 2, 3]);
});
