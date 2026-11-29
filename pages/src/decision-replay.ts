import fixtures from "./fixtures.json" with { type: "json" };
import quotes from "./replay-openings.json" with { type: "json" };

export type ReplayChoice = "buy" | "skip";
interface Bar { trade_date: string; close: number }
interface Company {
  name: string; symbol: string; is_sample: boolean; market_history: {bars: Bar[]};
}
interface CaseDescriptor {
  id: string; companyId: number; symbol: string; name: string; decisionDate: string;
}
interface ReplayOutcome {
  choice: ReplayChoice; reason: string; entryPrice: number | null; exitPrice: number | null;
  shares: number; buyFee: number; sellFee: number; fees: number; netPnl: number; netReturnPct: number; finalEquity: number;
}
type Case = typeof quotes.cases[number];

const CAPITAL = 10_000, SHARES = 100;
const FEE_BPS = 10, SLIP_BPS = 5, FLOOR_BPS = 9925;
const BPS = 10_000;
function halfUp(numerator: number, denominator: number) {
  return Math.floor((numerator + denominator / 2) / denominator);
}
// Prices are received in cents; simulated slippage is rounded to 0.0001 yuan.
function fillTicks(price: number, buy: boolean) {
  const cents = Math.round(price * 100);
  return halfUp(cents * (BPS + (buy ? SLIP_BPS : -SLIP_BPS)), 100);
}
function companyFor(q: Case): Company {
  const company: Company = (fixtures.responses as Record<string, unknown>)[`/api/v1/companies/${q.companyId}`] as Company;
  if (!fixtures.fictional || !company?.is_sample || company.symbol !== q.symbol)
    throw new Error("虚构案例与公司资料不匹配");
  return company;
}
function descriptor(q: Case): CaseDescriptor {
  return { id: q.symbol + "-" + q.decisionDate, companyId: q.companyId,
    symbol: q.symbol, name: companyFor(q).name, decisionDate: q.decisionDate };
}
export function listReplayCases(companyId?: number): CaseDescriptor[] {
  return quotes.cases.filter(q => companyId === undefined || q.companyId === companyId).map(descriptor);
}
function dataFor(id: string) {
  const q = quotes.cases.find(c => c.symbol + "-" + c.decisionDate === id);
  if (!q) throw new Error("未知公开回放样例");
  const bars = companyFor(q).market_history.bars;
  const index = bars.findIndex(b => b.trade_date === q.decisionDate);
  if (index < 1) throw new Error("缺少样例决策日前一交易日");
  return {q, bars, index};
}
function point(b: Bar) { return { date: b.trade_date, close: b.close }; }

export function getReplaySetup(id: string) {
  const {q, bars, index} = dataFor(id);
  const signal = bars[index - 1];
  const cents = Math.round(signal.close * 100);
  return {...descriptor(q), ruleVersion: "open-band-2d-v1",
    signalDate: signal.trade_date, authorizedAt: signal.trade_date + "T15:10:00+08:00",
    knownAt: q.decisionDate + "T09:30:00+08:00", signalClose: signal.close, opening: q.opening,
    lower: halfUp(cents * FLOOR_BPS, BPS) / 100, upper: signal.close, shares: SHARES, capital: CAPITAL,
    feeRate: FEE_BPS / BPS, slipRate: SLIP_BPS / BPS, holdSessions: quotes.holdSessions,
    history: bars.slice(Math.max(0, index - 60), index).map(point)};
}
function outcome(choice: ReplayChoice, reason: string, open: number, exitOpen: number): ReplayOutcome {
  if (choice === "skip") {
    return {choice, reason, entryPrice: null, exitPrice: null, shares: 0, fees: 0, buyFee: 0, sellFee: 0,
      netPnl: 0, netReturnPct: 0, finalEquity: CAPITAL};
  }
  const entryTicks = fillTicks(open, true), exitTicks = fillTicks(exitOpen, false);
  const buyGross = halfUp(entryTicks * SHARES, 100), sellGross = halfUp(exitTicks * SHARES, 100);
  const buyFee = halfUp(buyGross * FEE_BPS, BPS), sellFee = halfUp(sellGross * FEE_BPS, BPS);
  if (buyGross + buyFee > CAPITAL * 100) throw new Error("样例资金不足");
  const netCents = sellGross - buyGross - buyFee - sellFee;
  return {choice, reason, entryPrice: entryTicks / BPS, exitPrice: exitTicks / BPS, shares: SHARES,
    buyFee: buyFee / 100, sellFee: sellFee / 100, fees: (buyFee + sellFee) / 100,
    netPnl: netCents / 100, netReturnPct: netCents / CAPITAL, finalEquity: (CAPITAL * 100 + netCents) / 100};
}
export function revealReplay(id: string, choice: ReplayChoice, upperOverride?: number) {
  if (choice !== "buy" && choice !== "skip") throw new Error("请选择买入或跳过");
  const setup = getReplaySetup(id);
  const {q, bars, index} = dataFor(id);
  const upper = upperOverride ?? setup.upper;
  if (!Number.isFinite(upper) || upper < setup.lower || upper !== Math.round(upper * 100) / 100)
    throw new Error("买价上限须大于等于保护价，精确到分");
  const exit = index + setup.holdSessions;
  if (bars[exit]?.trade_date !== q.exitDate || !(q.exitOpen > 0)) throw new Error("样例缺少计划退出日报价");
  const entry = fillTicks(q.opening, true);
  const below = q.opening < setup.lower;
  const above = entry > Math.round(upper * 100) * 100;
  const agentChoice = below || above ? "skip" : "buy";
  const reason = below ? `开盘 ${q.opening.toFixed(2)} 元低于保护价 ${setup.lower.toFixed(2)} 元` :
    above ? `含滑点买价 ${(entry / BPS).toFixed(4)} 元超过上限 ${upper.toFixed(2)} 元` :
      `开盘守住保护价 ${setup.lower.toFixed(2)} 元，含滑点买价 ${(entry / BPS).toFixed(4)} 元在上限 ${upper.toFixed(2)} 元内`;
  const agent = outcome(agentChoice, reason, q.opening, q.exitOpen);
  const user = outcome(choice, choice === "buy" ? "选择按当前开盘报价模拟买入" : "选择保留现金", q.opening, q.exitOpen);
  return {setup, choice, upperUsed: upper, agent, user, exitDate: q.exitDate, exitOpen: q.exitOpen,
    trajectory: bars.slice(index, exit + 1).map(point), difference: Math.round(user.netPnl * 100 - agent.netPnl * 100) / 100};
}
