import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRampDuration, parseRampTime } from '../server/furnace-ramp.mjs';

test('relative durations use seconds, minutes or hours according to precision', () => {
  for (const [input, seconds] of Object.entries({
    '20m': 1200, '20s': 20, '2h': 7200, '20m + 2s': 1202,
    '20m:30s': 1230, '20': 20, '20:00': 1200, '20:00:00': 72000,
    '2H + 5m + 3s': 7503, '99:59:59': 359999, '00:00': 0,
  })) assert.equal(parseRampDuration(input), seconds, input);
  assert.equal(parseRampTime('20m'), null);
});

test('invalid and overflowing durations are rejected in full', () => {
  for (const input of ['', '20:', '1:60', '1:60:00', '100h', '360000', '20m+', '2m:3', '2s+1h', '2m+3m', '-1', '1.5h', '20ms']) {
    assert.equal(parseRampDuration(input), null, input);
  }
});
