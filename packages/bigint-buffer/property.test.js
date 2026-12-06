'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');
const { toBigIntLE, toBigIntBE, toBufferLE, toBufferBE } = require('./index.js');
const fixtures = require('./original-fixtures.cjs');

const WIDTHS = [1, 2, 7, 8, 9, 16, 32, 33];
const width = fc.constantFrom(...WIDTHS);
const RUNS = { numRuns: 2000 };

test('matches bigint-buffer@1.1.5 fixtures for toBufferLE and toBufferBE', () => {
  for (const { num, width: w, le, be } of fixtures.toBuf) {
    assert.equal(toBufferLE(BigInt(num), w).toString('hex'), le, `LE ${num} w=${w}`);
    assert.equal(toBufferBE(BigInt(num), w).toString('hex'), be, `BE ${num} w=${w}`);
  }
});

test('matches bigint-buffer@1.1.5 fixtures for toBigIntLE and toBigIntBE', () => {
  for (const { hex, le, be } of fixtures.toBig) {
    const b = Buffer.from(hex, 'hex');
    assert.equal(toBigIntLE(b).toString(), le, `LE ${hex}`);
    assert.equal(toBigIntBE(b).toString(), be, `BE ${hex}`);
  }
});

test('toBuffer returns exactly width bytes holding the low-order bytes of the value', () => {
  fc.assert(
    fc.property(fc.bigInt({ min: 0n, max: 2n ** 300n }), width, (n, w) => {
      const mod = n % (1n << BigInt(8 * w));
      assert.equal(toBufferBE(n, w).length, w);
      assert.equal(toBigIntBE(toBufferBE(n, w)), mod);
      assert.equal(toBigIntLE(toBufferLE(n, w)), mod);
    }),
    RUNS,
  );
});

test('LE output is the reverse of BE output', () => {
  fc.assert(
    fc.property(fc.bigInt({ min: 0n, max: 2n ** 300n }), width, (n, w) => {
      assert.deepEqual([...toBufferLE(n, w)], [...toBufferBE(n, w)].reverse());
    }),
    RUNS,
  );
});

test('negative values write the magnitude, as the original addon does', () => {
  fc.assert(
    fc.property(fc.bigInt({ min: 1n, max: 2n ** 300n }), width, (n, w) => {
      assert.deepEqual([...toBufferBE(-n, w)], [...toBufferBE(n, w)]);
      assert.deepEqual([...toBufferLE(-n, w)], [...toBufferLE(n, w)]);
    }),
    RUNS,
  );
});

test('buffer round trip is lossless for every width', () => {
  fc.assert(
    fc.property(fc.uint8Array({ minLength: 0, maxLength: 70 }), (u) => {
      const b = Buffer.from(u);
      assert.deepEqual([...toBufferBE(toBigIntBE(b), b.length)], [...b]);
      assert.deepEqual([...toBufferLE(toBigIntLE(b), b.length)], [...b]);
    }),
    RUNS,
  );
});

test('subarrays with a nonzero byteOffset and plain Uint8Arrays are read correctly', () => {
  fc.assert(
    fc.property(fc.uint8Array({ minLength: 0, maxLength: 70 }), fc.nat(7), fc.nat(7), (u, head, tail) => {
      const slab = Buffer.concat([Buffer.alloc(head, 0xaa), Buffer.from(u), Buffer.alloc(tail, 0x55)]);
      const sub = slab.subarray(head, head + u.length);
      const expectBE = toBigIntBE(Buffer.from(u));
      const expectLE = toBigIntLE(Buffer.from(u));
      assert.equal(toBigIntBE(sub), expectBE);
      assert.equal(toBigIntLE(sub), expectLE);
      assert.equal(toBigIntBE(new Uint8Array(u)), expectBE);
      assert.equal(toBigIntLE(new Uint8Array(u)), expectLE);
      assert.deepEqual([...sub], [...u]);
    }),
    RUNS,
  );
});

test('edge widths: zero width is empty, invalid widths throw like Buffer.alloc', () => {
  assert.equal(toBufferLE(123n, 0).length, 0);
  assert.equal(toBufferBE(123n, 0).length, 0);
  assert.throws(() => toBufferBE(5n, -1), RangeError);
  assert.throws(() => toBufferLE(5n, undefined), TypeError);
  assert.equal(toBufferBE(5n, 2.7).length, 2);
});
