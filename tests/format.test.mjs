import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, duration, short } from '../js/lib/format.js';

test('the clock shows the full time at the start and zero only when time is up', () => {
  assert.equal(clock(18 * 60_000), '18:00');
  assert.equal(clock(18 * 60_000 - 1), '18:00');
  assert.equal(clock(59_001), '1:00');
  assert.equal(clock(9_000), '0:09');
  assert.equal(clock(1), '0:01');
  assert.equal(clock(0), '0:00');
});

test('time spent reads in minutes and seconds', () => {
  assert.equal(duration(48_400), '48 dtk');
  assert.equal(duration(60_000), '1 mnt');
  assert.equal(duration(112_000), '1 mnt 52 dtk');
  assert.equal(duration(119_800), '2 mnt');
});

test('a long text is cut between words, a short one is left alone', () => {
  assert.equal(short('The treaty was signed.', 40), 'The treaty was signed.');
  assert.equal(short('Critics who dismiss the late quartets overlook how deliberately he returned', 40), 'Critics who dismiss the late quartets…');
  assert.equal(short('It moves quickly, skipping whole decades', 20), 'It moves quickly…');
});
