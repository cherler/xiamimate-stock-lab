import assert from "node:assert/strict";
import test from "node:test";
import fixtures from "./fixtures.json" with { type: "json" };
import quotes from "./replay-openings.json" with { type: "json" };
import {getReplaySetup, listReplayCases, revealReplay} from "./decision-replay.ts";

const above = "990001-2026-09-14";
const below = "990001-2026-11-09";
const winning = "990003-2026-09-14";
const losing = "990003-2026-10-19";

test("each public descriptor exposes only a fictional identity and date; setup stops at opening", () => {
  const cases = listReplayCases();
  assert.equal(cases.length, 12);
  assert.equal(new Set(cases.map(c => c.id)).size, 12);
  for (const c of cases) {
    assert.match(c.symbol, /^99000[1-6]$/);
    assert.equal(listReplayCases(c.companyId).length, 2);
    assert.deepEqual(Object.keys(c).sort(), ["companyId","decisionDate","id","name","symbol"]);
    const before = getReplaySetup(c.id);
    assert.ok(before.authorizedAt < before.knownAt);
    assert.ok(before.history.length && before.history.every(b => b.date < c.decisionDate));
    assert.equal(before.history.at(-1)!.date, before.signalDate);
    assert.equal(before.history.at(-1)!.close, before.signalClose);
    for (const privateUntilReveal of ["agent","exitDate","exitOpen","netPnl","trajectory"])
      assert.ok(!(privateUntilReveal in before));
    const after = revealReplay(c.id, "buy");
    assert.equal(after.trajectory.length, before.holdSessions + 1);
    assert.equal(after.trajectory[0].date, c.decisionDate);
    assert.equal(after.trajectory.at(-1)!.date, after.exitDate);
    assert.ok(after.exitDate > c.decisionDate);
  }
});
test("exit marks and current-day close cannot change the frozen decision or visible history", () => {
  const fixture = fixtures.responses["/api/v1/companies/3"].market_history.bars;
  const q = quotes.cases.find(q => q.symbol === "990003" && q.decisionDate === "2026-09-14")!;
  const bar = fixture.find(b => b.trade_date === q.decisionDate)!;
  const [oldClose, oldExit] = [bar.close, q.exitOpen];
  const before = getReplaySetup(winning), original = revealReplay(winning, "buy");
  try {
    bar.close = 200;
    q.exitOpen = 5;
    const changed = revealReplay(winning,"buy");
    assert.deepEqual(getReplaySetup(winning), before);
    assert.equal(changed.agent.choice, original.agent.choice);
    assert.equal(changed.agent.reason, original.agent.reason);
    assert.ok(changed.agent.netPnl < original.agent.netPnl);
  } finally {
    bar.close = oldClose;
    q.exitOpen = oldExit;
  }
});
test("both sides of the entry band skip with zero shares/costs; skipping can also forgo a profit", () => {
  const miss = revealReplay(above,"buy"), spare = revealReplay(below,"buy");
  for (const r of [miss,spare]) {
    assert.equal(r.agent.choice,"skip");
    assert.equal(r.agent.netPnl,0);
    assert.equal(r.agent.entryPrice,null);
    assert.equal(r.agent.shares,0);
    assert.equal(r.agent.exitPrice,null);
    assert.equal(r.agent.fees,0);
    assert.equal(r.agent.finalEquity,10000);
  }
  assert.equal(miss.difference,32.23);
  assert.equal(spare.difference,-21.56);
  assert.equal(revealReplay(below,"skip",27).agent.choice,"skip");
});
test("changing only the fee-inclusive buy ceiling reuses identical quotes and round trip", () => {
  const base = revealReplay(above,"buy");
  const hold = revealReplay(above,"buy",22.35);
  const revised = revealReplay(above,"buy",22.36);
  assert.equal(hold.agent.choice,"skip"); // simulated fill 22.3512 is still too high
  assert.equal(revised.agent.choice,"buy");
  assert.deepEqual(revised.setup,base.setup);
  assert.deepEqual(revised.user, base.user);
  assert.deepEqual(revised.trajectory,base.trajectory);
  assert.equal(revised.difference, 0);
  for (const bad of [0, -1, Infinity, NaN, 22.351])
    assert.throws(() => revealReplay(above,"buy",bad));
  assert.throws(() => revealReplay("300750-2026-11-30","buy"));
});
test("cash and signed loss reconcile to cents for a winning and losing fill", () => {
  for (const [id,expected] of [[winning,5.66],[losing,-9.98]] as const) {
    const replay = revealReplay(id,"skip");
    const fill = replay.agent;
    const paid = Math.round(fill.entryPrice! * replay.setup.shares * 100);
    const received = Math.round(fill.exitPrice! * replay.setup.shares * 100);
    assert.equal(fill.netPnl,expected);
    assert.equal(Math.round(fill.netPnl*100),received-paid-Math.round(fill.fees*100));
    assert.equal(fill.finalEquity,replay.setup.capital+expected);
    assert.equal(fill.netReturnPct,expected/replay.setup.capital*100);
    assert.equal(replay.difference,-expected);
  }
});
