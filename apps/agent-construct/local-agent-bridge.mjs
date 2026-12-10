import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultAgentRoot = path.resolve(
  here,
  '../../../xiamimate-agent-lab/apps/personal-stock-agent',
);

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const ALLOW_SOURCE_RE = /^(app\/discovery|plugins\/investment-scene\/lib)\/[\w-]+\.(py|js)$/;

function isLoopbackRequest(req) {
  const hostHeader = (req.headers.host || '').split(':')[0];
  const remote = req.socket?.remoteAddress || '';
  const remoteOk = !remote || remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  return remoteOk && (!hostHeader || LOOPBACK_HOSTS.has(hostHeader));
}

function probePort(port, host = '127.0.0.1', timeoutMs = 240) {
  return new Promise(resolve => {
    const socket = new net.Socket();
    let settled = false;
    const finish = ok => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

async function extractRealComponentSources(agentRoot) {
  const catalogPath = path.join(agentRoot, 'ui/institute/src/instrument/components.json');
  if (!existsSync(catalogPath)) return null;
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
  const sources = {};
  for (const component of catalog) {
    if (!component.file || !ALLOW_SOURCE_RE.test(component.file)) continue;
    const fullPath = path.join(agentRoot, component.file);
    if (!existsSync(fullPath)) continue;
    const text = await readFile(fullPath, 'utf8');
    const lines = text.split('\n');
    const idx = component.anchor ? lines.findIndex(line => line.includes(component.anchor)) : 0;
    if (idx < 0) continue;
    const startIdx = Math.max(0, idx);
    sources[component.id] = {
      file: component.file,
      line: startIdx + 1,
      status: component.status || '已实现',
      code: lines
        .slice(startIdx, startIdx + 16)
        .map(line => (line.length > 240 ? line.slice(0, 240) + ' …' : line))
        .join('\n'),
      digest: createHash('sha256').update(text).digest('hex').slice(0, 12),
    };
  }
  return sources;
}

const PYTHON_TELEMETRY_SCRIPT = `
import json, os, sys
from pathlib import Path

root = Path(sys.argv[1])
sys.path.insert(0, str(root))
os.environ["STOCK_MARKET_DB"] = str(root / ".market-state/market.sqlite")
os.environ["STOCK_SCENE_DB"] = str(root / ".scene-state/replay-v1.sqlite")

out = {
    "market": None,
    "investigations": [],
    "quantitative": [],
    "computation": {"runs": []},
    "memory": None,
    "forward_week": None,
}

try:
    from app.discovery.store import MarketStore
    from app.discovery.service import view as market_view
    ms = MarketStore()
    mv = market_view(ms)
    out["market"] = {
        "acquired_at": mv.get("acquired_at"),
        "market_as_of": mv.get("market_as_of"),
        "coverage": mv.get("coverage") or {},
        "scan": mv.get("scan") or {},
        "assets": [{"id": a.get("id"), "name": a.get("name"), "symbol": a.get("symbol")} for a in (mv.get("assets") or [])[:300]],
        "events": [
            {"asset_id": e.get("asset_id"), "symbol": e.get("symbol"), "kind": e.get("kind"), "summary": (e.get("summary") or e.get("title") or "")[:120]}
            for e in (mv.get("events") or [])[:12]
        ],
    }
except Exception as e:
    out["market_error"] = type(e).__name__

try:
    from app.discovery.research import ResearchStore
    from app.discovery.delivery import DeliveryStore
    from app.discovery.decision import DecisionStore
    from app.discovery.quantitative import QuantStore
    from app.discovery.memory import MemoryStore
    rs = ResearchStore()
    raw_invs = DecisionStore().views() + DeliveryStore().views() + rs.recent()
    slim_invs = []
    for t in raw_invs[:28]:
        tr = t.get("trace") or []
        slim_invs.append({
            "id": t.get("id"),
            "asset_id": t.get("asset_id"),
            "name": (t.get("asset") or {}).get("name") or t.get("name"),
            "label": t.get("label"),
            "state": t.get("state"),
            "decision_version": t.get("decision_version"),
            "session_id": t.get("session_id"),
            "parent_id": t.get("parent_id") or t.get("job_id"),
            "started_at": t.get("started_at") or t.get("created_at"),
            "updated_at": t.get("updated_at"),
            "finished_at": t.get("finished_at"),
            "artifact_count": len(t.get("artifacts") or {}) + (1 if (t.get("report") or t.get("decision_report")) else 0),
            "has_result": bool(t.get("decision_report") or t.get("report")),
            "error": str(t.get("failure") or t.get("error") or "")[:200],
            "trace": [
                {
                    "call_id": e.get("call_id"),
                    "name": e.get("name"),
                    "state": e.get("state") or e.get("status") or "completed",
                    "started_at": e.get("started_at"),
                    "finished_at": e.get("finished_at") or e.get("at"),
                    "result_digest": e.get("result_digest"),
                    "error": str(e.get("error") or "")[:160],
                }
                for e in tr[:36]
            ],
        })
    out["investigations"] = slim_invs

    raw_quants = QuantStore().views()
    slim_quants = []
    for q in raw_quants[:18]:
        wf = (q.get("workflow") or {}).get("nodes") or []
        slim_quants.append({
            "id": q.get("id"),
            "asset_id": q.get("asset_id"),
            "name": (q.get("asset") or {}).get("name") or q.get("name"),
            "label": q.get("label") or "研究计算作业",
            "state": q.get("state"),
            "started_at": q.get("started_at") or q.get("created_at"),
            "updated_at": q.get("updated_at"),
            "finished_at": q.get("finished_at"),
            "has_result": q.get("state") == "completed" and bool(q.get("result")),
            "error": str(q.get("failure") or q.get("error") or "")[:200],
            "workflow": {
                "nodes": [
                    {
                        "id": n.get("id"),
                        "title": n.get("title"),
                        "state": n.get("state"),
                        "started_at": n.get("started_at"),
                        "ended_at": n.get("ended_at"),
                        "duration_ms": n.get("duration_ms"),
                        "output_digest": n.get("output_digest"),
                        "error": str(n.get("error") or "")[:160],
                    }
                    for n in wf[:24]
                ]
            },
        })
    out["quantitative"] = slim_quants

    mem = MemoryStore(rs.market).snapshot()
    items = mem.get("items") or []
    approved = sum(1 for i in items if (i.get("admission") or {}).get("state") == "approved")
    contexts = mem.get("contexts") or []
    latest_at = None
    times = [i.get("known_at") for i in items if i.get("known_at")] + [c.get("created_at") for c in contexts if c.get("created_at")]
    if times:
        latest_at = sorted(times)[-1]
    out["memory"] = {
        "total": len(items),
        "approved": approved,
        "contexts": len(contexts),
        "latest_at": latest_at,
    }
except Exception as e:
    out["research_error"] = type(e).__name__

try:
    from app.discovery.weekly_archive import decision_flow_snapshot
    fl = decision_flow_snapshot(root / "data" / "operations")
    fw = (fl.get("workspace") or {}).get("forward_week")
    if fw and not (fl.get("workspace_gaps") or {}).get("forward_week"):
        days = [d for d in ((fw.get("days") or []) + (fw.get("exit_days") or [])) if d.get("receipt")]
        days.sort(key=lambda d: d.get("date") or "")
        latest_day = days[-1] if days else None
        decs = ((latest_day or {}).get("receipt") or {}).get("decisions") or []
        out["forward_week"] = {
            "mode": fw.get("mode"),
            "start": fw.get("start"),
            "latest_date": (latest_day or {}).get("date"),
            "buys": sum(1 for d in decs if d.get("side") == "buy" and d.get("status") == "filled"),
            "sells": sum(1 for d in decs if d.get("side") == "sell" and d.get("status") == "filled"),
            "skips": sum(1 for d in decs if d.get("status") == "skipped"),
            "decisions": [
                {
                    "symbol": d.get("symbol"),
                    "name": d.get("name"),
                    "side": d.get("side"),
                    "status": d.get("status"),
                    "open": d.get("open"),
                    "price": d.get("price"),
                    "shares": d.get("shares"),
                    "lower": d.get("lower"),
                    "upper": d.get("upper"),
                }
                for d in decs[:6]
            ],
        }
except Exception as e:
    out["forward_error"] = type(e).__name__

print(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
`;

function queryAgentPython(agentRoot) {
  const pyBin = path.join(agentRoot, '.venv/bin/python');
  if (!existsSync(pyBin)) {
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    execFile(
      pyBin,
      ['-c', PYTHON_TELEMETRY_SCRIPT, agentRoot],
      {
        cwd: agentRoot,
        timeout: 8000,
        maxBuffer: 8 * 1024 * 1024,
        env: {
          PATH: process.env.PATH || '/usr/bin:/bin',
          LANG: 'en_US.UTF-8',
          PYTHONIOENCODING: 'utf-8',
        },
      },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      },
    );
  });
}

export function localAgentBridge(options = {}) {
  const agentRoot = options.agentRoot || process.env.STOCK_AGENT_ROOT || defaultAgentRoot;
  let cachedSources = null;
  let cachedTelemetry = null;
  let cachedAt = 0;
  let inflight = null;

  async function getTelemetry() {
    const now = Date.now();
    if (cachedTelemetry && now - cachedAt < 1800) return cachedTelemetry;
    if (inflight) return inflight;
    inflight = (async () => {
      const [dshPortOpen, raw] = await Promise.all([
        probePort(3089),
        queryAgentPython(agentRoot),
      ]);
      const payload = {
        ok: Boolean(raw),
        available: existsSync(agentRoot),
        dshPortOpen,
        dshCanvasUrl: 'http://127.0.0.1:3089/?investment=1&view=canvas',
        syncedAt: new Date().toISOString(),
        data: raw,
      };
      cachedTelemetry = payload;
      cachedAt = Date.now();
      inflight = null;
      return payload;
    })();
    return inflight;
  }

  function attach(middlewares) {
    middlewares.use(async (req, res, next) => {
      const url = req.url?.split('?')[0] || '';
      if (!url.startsWith('/__local_agent/')) return next();
      if (!isLoopbackRequest(req)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'loopback_only' }));
        return;
      }
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'method_not_allowed' }));
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      if (url === '/__local_agent/sources') {
        const sources = await extractRealComponentSources(agentRoot);
        cachedSources = sources;
        res.end(JSON.stringify({ ok: Boolean(cachedSources), repo: 'personal-stock-agent', sources: cachedSources || {} }));
        return;
      }
      if (url === '/__local_agent/telemetry') {
        const result = await getTelemetry();
        res.end(JSON.stringify(result));
        return;
      }
      next();
    });
  }

  return {
    name: 'local-agent-runtime-bridge',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}
