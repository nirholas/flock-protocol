'use strict';

/**
 * Pure JavaScript implementation of the bigint-buffer API
 * (toBigIntLE, toBigIntBE, toBufferLE, toBufferBE).
 *
 * The upstream package ships a native addon with an unpatched buffer
 * overflow (GHSA-3gc7-fjrx-p6mg). This version has no native code, so every
 * write is bounds-checked by Buffer itself.
 */

function toBigIntBE(buf) {
  const hex = Buffer.from(buf).toString('hex');
  return hex.length === 0 ? BigInt(0) : BigInt('0x' + hex);
}

function toBigIntLE(buf) {
  const reversed = Buffer.from(buf).reverse();
  const hex = reversed.toString('hex');
  return hex.length === 0 ? BigInt(0) : BigInt('0x' + hex);
}

function toBufferBE(num, width) {
  // Buffer.alloc validates width exactly like the native addon's allocation
  // did (RangeError for negatives, TypeError for non-numbers, floor for
  // fractions). Width 0 returns an empty buffer; the native addon aborted the
  // whole process there.
  const out = Buffer.alloc(width);
  if (out.length === 0) return out;
  let n = BigInt(num);
  // Like the native addon, the sign is dropped and the magnitude is written.
  if (n < BigInt(0)) n = -n;
  const hex = n.toString(16).padStart(out.length * 2, '0').slice(-out.length * 2);
  out.write(hex, 'hex');
  return out;
}

function toBufferLE(num, width) {
  return toBufferBE(num, width).reverse();
}

module.exports = { toBigIntLE, toBigIntBE, toBufferLE, toBufferBE };
