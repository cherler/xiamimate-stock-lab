import {parseArgs} from "node:util";
import {listReplayCases, revealReplay} from "../pages/src/decision-replay.ts";

const {values} = parseArgs({options: {case: {type: "string"}, choice: {type: "string"}, upper: {type: "string"}}});
if (values.case) {
  const upper = values.upper === undefined ? undefined : Number(values.upper);
  const replay = revealReplay(values.case, values.choice ?? "buy", upper);
  const {id, signalDate, decisionDate, opening, shares, capital} = replay.setup;
  console.log(JSON.stringify({id, signalDate, decisionDate, opening, shares, capital, upper: replay.upperUsed,
    exitDate: replay.exitDate, exitOpen: replay.exitOpen, agent: replay.agent, user: replay.user,
    difference: replay.difference}, null, 2));
} else {
  if (values.upper !== undefined || values.choice !== undefined) throw new Error("请通过 --case 指定一个案例");
  for (const item of listReplayCases()) {
    const {agent, user, exitDate} = revealReplay(item.id, "buy");
    console.log(`${item.id} ${item.name} → ${exitDate} | Agent ${agent.choice === "buy" ? "买入" : "跳过"} | 策略净盈亏 ¥${agent.netPnl.toFixed(2)} | 若买入 ¥${user.netPnl.toFixed(2)} | ${agent.reason}`);
  }
}
