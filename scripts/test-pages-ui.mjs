// React integration in an isolated DOM, not the user's browser or live accounts.
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const temp = await mkdtemp(join(tmpdir(), 'xiami-pages-ui-'));
const dom = new JSDOM('<html><body><div id="root"></div></body></html>', { url:'https://example.test/xiamimate-stock-lab/', pretendToBeVisual:true });
const win = dom.window;
for (const key of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Element','Node','MutationObserver','CustomEvent','Event','MouseEvent','PopStateEvent','localStorage','getComputedStyle']) {
  Object.defineProperty(globalThis,key,{configurable:true,value:key==='window'?win:win[key]});
}
globalThis.requestAnimationFrame = cb=>win.requestAnimationFrame(cb);
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
win.ResizeObserver=globalThis.ResizeObserver;
win.matchMedia=() => ({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
win.scrollTo=() => {};
win.HTMLElement.prototype.scrollIntoView=() => {};
win.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
const context = new Proxy({measureText:t=>({width:String(t).length*7}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(obj,key)=>key in obj?obj[key]:()=>{}});
win.HTMLCanvasElement.prototype.getContext=() => context;
let outbound=0;
globalThis.fetch=async () => {outbound++;throw new Error('Pages must not make API requests');};
const failures=[];
const realError=console.error;
console.error=(...args)=>{if(!String(args[0]).includes('width')&&!String(args[0]).includes('act('))failures.push(args.map(String).join(' '));};
const output=join(temp,'pages.mjs');
await build({entryPoints:['pages/src/main.tsx'],outfile:output,bundle:true,format:'esm',platform:'browser',jsx:'automatic',loader:{'.css':'empty'},define:{'import.meta.env.VITE_STATIC_PREVIEW':'"true"','import.meta.env.BASE_URL':'"/xiamimate-stock-lab/"','import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'},logLevel:'silent'});
await import(pathToFileURL(output).href);
async function until(check,label){const stop=Date.now()+6000;while(!check()){if(Date.now()>stop)throw new Error(`Timed out: ${label}\n${document.body.textContent.slice(-1600)}`);await new Promise(r=>setTimeout(r,20));}}
async function route(path){win.history.pushState({},'',`/xiamimate-stock-lab/#${path}`);win.dispatchEvent(new win.PopStateEvent('popstate'));await new Promise(r=>setTimeout(r,180));}
function click(selector,text){const el=[...document.querySelectorAll(selector)].find(e=>e.textContent.trim().includes(text));assert.ok(el,`Missing control: ${text}`);el.click();}
function enterValue(input, value) {
  assert.ok(input);
  const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new win.Event('input', {bubbles:true}));
}
function caseEntry(container) {
  return Array.from(document.querySelectorAll(container + ' button, ' + container + ' a'))
    .find(element => element.textContent.includes('盛剑科技'));
}
async function checkCaseIsOpen() {
  await until(() => win.location.hash === '#/companies/603324' &&
    document.querySelector('.app-shell main article[aria-label="盛剑科技历史模拟工作台"]'), 'native Shengjian company workspace');
  assert.ok(document.querySelector('.app-shell .sidebar'));
  assert.match(document.querySelector('.page-footer').textContent, /公开策略回放.*历史模拟/);
}
try {
  await until(()=>document.querySelector('.market-cockpit') || document.body.textContent.includes('海屿储能'),'dashboard');
  assert.equal(document.querySelectorAll('.sidebar .nav-section').length,5);
  assert.ok(document.querySelector('.pages-banner'));
  const discovery = caseEntry('.app-shell main');
  assert.ok(discovery, 'case is discoverable inside the product home');
  discovery.click();
  await checkCaseIsOpen();
  const stageButtons = 'nav[aria-label="决策时点"] button';
  click(stageButtons, '发现候选');
  await until(() => document.querySelector('.ex-plan-facts')?.textContent.includes('29.63'), 'frozen plan at discovery');
  assert.equal(document.querySelector('.ex-outcomes'), null);
  assert.ok(!document.querySelector('.execution-case').textContent.includes('614.59'), 'future outcome hidden at discovery');
  click(stageButtons, '核验买价');
  await until(() => document.querySelector('#ex-cap'), 'opening cap control');
  click('.ex-presets button', '28.27');
  await until(() => document.querySelector('.ex-trial-result')?.textContent.includes('跳过'), '28.27 misses 28.2741');
  click(stageButtons, '复盘退出');
  await until(() => document.querySelector('.ex-difference')?.textContent.includes('−¥614.59'), 'skipping misses net gain');
  click(stageButtons, '核验买价');
  await until(() => document.querySelector('#ex-cap'), 'return to price check');
  click('.ex-presets button', '28.28');
  await until(() => document.querySelector('.ex-trial-result')?.textContent.includes('模拟成交'), '28.28 admits 28.2741');
  click(stageButtons, '复盘退出');
  await until(() => document.querySelector('.ex-difference')?.textContent.includes('¥0.00'), 'executed counterfactual matches original');
  click('.execution-case button', '记下我的判断');
  await until(() => document.querySelector('.pages-notebook form'), 'case opens existing notebook');
  const caseForm = document.querySelector('.pages-notebook form');
  assert.match(caseForm.querySelector('input').value, /盛剑科技.*603324/);
  assert.match(caseForm.querySelector('textarea').value, /28\.28/);
  caseForm.dispatchEvent(new win.Event('submit', {bubbles:true,cancelable:true}));
  await until(() => document.querySelector('.pages-notebook article')?.textContent.includes('28.28'), 'save linked judgment');
  click('dialog button','关闭笔记');
  await until(() => !document.querySelector('dialog[open]'), 'close case notebook');
  click('.execution-case button','用虚构样例盲测');
  await until(() => document.querySelector('.replay-dialog[open]'), 'handoff from historical case to blind replay');
  assert.ok(win.location.hash.includes('/companies/1'));
  click('.replay-top button','返回公司行情');
  await until(() => document.querySelector('.app-shell'), 'resume product navigation');

  const legacy = await JSDOM.fromFile('pages/public/cases/shengjian/index.html', {
    url: 'https://example.test/fork-name/cases/shengjian/',
  });
  try {
    const target = [...legacy.window.document.querySelectorAll('a')].find(a => a.hash === '#/companies/603324');
    assert.equal(target?.pathname, '/fork-name/', 'legacy case links to existing app under a fork deployment base');
    const refresh = legacy.window.document.querySelector('meta[http-equiv="refresh" i]');
    assert.match(refresh?.content ?? '', /#\/companies\/603324/);
  } finally {
    legacy.window.close();
  }

  click('.sidebar button','公司');
  await until(()=>document.body.textContent.includes('云帆光联'),'company list');
  assert.ok(win.location.hash.includes('/companies'));
  const filter = document.querySelector('input[aria-label="按名称、代码或行业筛选档案"]');
  for (const value of ['盛剑', '603324']) {
    enterValue(filter, value);
    await until(() => caseEntry('.company-grid') && !document.querySelector('.company-grid')?.textContent.includes('云帆光联'),
      'company directory filters to the case ' + value);
  }
  caseEntry('.company-grid').click();
  await checkCaseIsOpen();
  await route('/');
  const globalSearch = document.querySelector('input[role="combobox"]');
  enterValue(globalSearch, '603324');
  await until(() => document.querySelector('[role="option"]')?.textContent.includes('盛剑科技'), 'global lookup by stock code');
  globalSearch.dispatchEvent(new win.KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
  await checkCaseIsOpen();
  await route('/companies/1');
  await until(()=>document.body.textContent.includes('海屿储能'),'company detail');
  click('button','财务与行业');
  await until(()=>document.body.textContent.includes('经营与财务趋势'),'financial chart panel');
  click('button','行情与估值');
  await until(()=>document.body.textContent.includes('每股价值'),'original valuation component');
  await route('/decision-loop');
  await until(()=>document.body.textContent.includes('海屿储能'),'tracking');
  await route('/portfolio');
  await until(()=>document.body.textContent.includes('虚构演示组合'),'portfolio');
  await route('/industry-chains');
  await until(()=>document.body.textContent.includes('产业链'),'chain');
  await route('/methods');
  await until(()=>document.body.textContent.includes('两分钟独白'),'methods');
  await route('/industries');
  await route('/screener');
  await route('/preferences');
  click('.pages-banner button','我的笔记');
  await until(()=>document.querySelector('dialog[open]'),'notebook');
  const form=document.querySelector('.pages-notebook form');
  const input=form.querySelector('input'); const area=form.querySelector('textarea');
  Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value').set.call(input,'DOM 验收');
  input.dispatchEvent(new win.Event('input',{bubbles:true}));
  Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype,'value').set.call(area,'保存一条明确的判断');
  area.dispatchEvent(new win.Event('input',{bubbles:true}));
  await new Promise(r=>setTimeout(r,30));
  form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
  await until(()=>document.body.textContent.includes('已保存到本浏览器'),'save note');
  assert.ok(localStorage.getItem('xiamimate-stock-lab:pages:notebook:v1').includes('DOM 验收'));
  click('dialog button','关闭笔记');
  await until(()=>!document.querySelector('dialog'),'close note');
  click('.topbar button','写下一个判断');
  await until(()=>document.querySelector('dialog[open]'),'shared write entry');
  click('dialog button','关闭笔记');
  click('.pages-banner a','挑战 Agent');
  await until(()=>document.querySelector('.replay-dialog[open]'),'blind replay on existing company route');
  assert.ok(win.location.hash.includes('/companies/1'));
  assert.ok(document.body.textContent.includes('后续走势'));
  assert.equal(document.querySelector('.app-shell'),null,'later company data is not mounted behind the decision');
  assert.equal(document.querySelector('.replay-totals'),null);
  click('.replay-actions button','我会买入');
  await until(()=>document.querySelector('.replay-totals'),'revealed result');
  assert.ok(document.querySelector('.replay-ticket').textContent.includes('32.23'));
  assert.ok(document.querySelector('.replay-ticket').textContent.includes('Agent · 跳过'));
  click('.replay-again button','换一个决策日');
  await until(()=>document.querySelector('.replay-actions'),'new blind decision');
  assert.ok(win.location.search.includes('2026-11-09'));
  click('.replay-actions button','这次跳过');
  await until(()=>document.querySelector('.replay-again'),'second reveal');
  click('.replay-again button','重做本题');
  await until(()=>document.querySelector('.replay-actions'),'reset both choices');
  click('.replay-top button','返回公司行情');
  await until(()=>document.querySelector('.replay-entry'),'back to actual company market tab');
  assert.ok(!win.location.search.includes('replay=') && win.location.hash==='#/companies/1');
  click('.replay-entry button','09-14');
  await until(()=>document.querySelector('.replay-dialog[open]'),'company chart replay entry');
  assert.equal(outbound,0,'Static mode must not call a backend');
  assert.deepEqual(failures,[],'No React errors');
  console.log('PASS: original navigation, company detail, tracking, portfolio, chains, methods, local note save and no API requests');
} finally {console.error=realError;dom.window.close();await rm(temp,{recursive:true,force:true});}
