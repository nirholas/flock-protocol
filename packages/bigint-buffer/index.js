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
  const hex = BigInt(num).toString(16);
  return Buffer.from(hex.padStart(width * 2, '0').slice(-width * 2), 'hex');
}

function toBufferLE(num, width) {
  return toBufferBE(num, width).reverse();
}

module.exports = { toBigIntLE, toBigIntBE, toBufferLE, toBufferBE };
