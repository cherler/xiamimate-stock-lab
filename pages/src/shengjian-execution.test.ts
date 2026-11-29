import assert from 'node:assert/strict';
import test from 'node:test';
import { entry, realized, testBuyCap } from './shengjian-execution.ts';

test('100-share sample settles costs in cents and uses the cash paid for the return', () => {
  assert.equal(realized.paid, 283024);
  assert.equal(realized.received, 344483);
  assert.equal(realized.fees, 628);
  assert.equal(realized.net, 61459);
  assert.equal(realized.returnPct.toFixed(2), '21.72');
});

test('buy caps at adjacent cent ticks compare against the four-decimal fill', () => {
  assert.equal(testBuyCap(entry.capCents).room, 13559);
  assert.deepEqual(testBuyCap(2827), {entered:false, room:-41, net:0, delta:-61459});
  assert.deepEqual(testBuyCap(2828), {entered:true, room:59, net:61459, delta:0});
});
