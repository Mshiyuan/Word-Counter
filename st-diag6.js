(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document, SELF = window.frameElement;
  const out = [], log = s => out.push(s), sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => W.performance.now();
  const raf = () => new Promise(r => W.requestAnimationFrame(r));
  const desc = e => { if (!e || !e.tagName) return String(e && e.nodeName); let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); if (c) s += '.' + c; return s.slice(0, 50); };
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n), bump = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v), med = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0;
  const tip = s => { try { W.toastr && W.toastr.info(s, '算账', { timeOut: 5000 }); } catch (e) {} };
  const thName = f => (f.name || f.id || '').replace(/^TH-script--/, '').replace(/--[0-9a-f-]{8,}$/, '');
  const ths = [...D.querySelectorAll('iframe')].filter(f => /^TH-script--/.test(f.name || f.id || ''));
  const frames = ths.map(f => ({ name: thName(f), lines: (f.getAttribute('srcdoc') || '').split('\n') }));
  const who = (fn, L, C) => { fn = (fn || '').replace(/^async /, '').split('.').pop(); const ok = f => { const ln = f.lines[L - 1]; return ln != null && ln.length >= C - 1; }; let c = frames.filter(f => ok(f) && fn && !/^(anonymous|<anonymous>|Object|Timeout)$/.test(fn) && f.lines[L - 1].includes(fn)); if (!c.length) c = frames.filter(ok); return c.length ? c.map(f => f.name).slice(0, 2).join('或') : '?'; };
  const LIB = /jquery|lodash|\/lib\/|toastr|<anonymous>/i;
  const label = fr => { if (!fr) return '(无栈)'; if (fr.url.startsWith('about:srcdoc')) return '助手脚本:' + who(fr.fn, fr.L, fr.C); const m = fr.url.match(/extensions\/(?:third-party\/)?([^/]+)\/(.*)$/); if (m) return (fr.url.includes('third-party') ? '扩展:' : '内置扩展:') + decodeURIComponent(m[1]); return (fr.url.startsWith(W.location.origin) ? '酒馆:' : '外部:') + fr.url.split('?')[0].split('/').slice(-1)[0]; };
  const parse = st => (st || '').split('\n').slice(1).map(l => { const m = l.match(/at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/); return m ? { fn: m[1] || '', url: m[2], L: +m[3], C: +m[4] } : null; }).filter(Boolean).filter(f => !f.url.includes('__diag6__'));
  const caller = () => { const fs = parse(new Error().stack); const own = fs.find(f => !LIB.test(f.url)) || fs[0]; return label(own) + (own && own.fn ? '(' + own.fn.replace(/^async /, '').slice(0, 20) + ')' : ''); };
  const undo = [], oldLimit = Error.stackTraceLimit; Error.stackTraceLimit = 40;
  const loafs = []; let po; try { po = new W.PerformanceObserver(l => loafs.push(...l.getEntries())); po.observe({ type: 'long-animation-frame' }); } catch (e) {}
  const quick = async sec => { loafs.length = 0; await sleep(sec * 1000); const lo = loafs.splice(0); return `长帧 ${lo.length} 个 / ${lo.reduce((a, e) => a + e.duration, 0) | 0}ms`; };
  tip('约1分钟，中途会弹一次窗。请不要碰屏幕'); await sleep(4000);
  try {
    // ===== 0 清单 =====
    log('== 清单 ==');
    const ctx = W.SillyTavern && W.SillyTavern.getContext ? W.SillyTavern.getContext() : null;
    const disabled = ((ctx && ctx.extensionSettings && ctx.extensionSettings.disabledExtensions) || []).map(String);
    const on3 = new Set(), onB = new Set(); D.querySelectorAll('script[src],link[href]').forEach(e => { const u = e.src || e.href || ''; let m = u.match(/scripts\/extensions\/third-party\/([^/]+)\//); if (m) return on3.add(decodeURIComponent(m[1])); m = u.match(/scripts\/extensions\/([^/]+)\//); if (m) onB.add(m[1]); });
    log(`开着的第三方扩展 ${on3.size} 个: ${[...on3].join('、')}`);
    log(`关着的扩展 ${disabled.length} 个: ${disabled.map(x => x.replace('third-party/', '')).join('、') || '无'}`);
    log(`开着的内置扩展 ${onB.size} 个: ${[...onB].join('、')}`);
    log(`在跑的助手脚本 ${ths.length} 个: ${ths.map(thName).join('、')}`);
    log(`节点 ${D.querySelectorAll('*').length} | 角色 ${ctx && ctx.characters ? ctx.characters.length : '?'} | 当前角色ID ${ctx ? ctx.characterId : '?'} | 楼层 ${D.querySelectorAll('#chat .mes').length}`);

    // ===== 1 点击的账 =====
    log('\n== 点击一次的账 ==');
    const $ = W.jQuery, host = D.querySelector('#chat .mes:last-child .mes_text') || D.body;
    const probe = D.createElement('span'); probe.style.cssText = 'display:inline-block;width:1px;height:1px;opacity:0'; host.append(probe); undo.push(() => probe.remove());
    const chain = []; for (let e = probe; e; e = e.parentNode) chain.push(e); chain.push(W);
    const EV = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'], hs = [];
    if ($ && $._data) for (const t of chain) { const ev = $._data(t, 'events') || {}; for (const type of EV) (ev[type] || []).forEach(ho => hs.push({ where: t === W ? 'window' : t === D ? 'document' : desc(t), type, ho })); }
    const cnt = new Map(); hs.forEach(h => { const c = cnt.get(h.type) || [0, 0]; c[0]++; if (h.ho.selector) c[1]++; cnt.set(h.type, c); });
    log(`点击路径深度 ${chain.length} 层；jQuery 监听器（总数/其中委托）: ${EV.map(t => t + ' ' + (cnt.get(t) || [0, 0]).join('/')).join(' | ')}`);
    const cost = new Map(); let jqTotal = 0, jqDepth = 0;
    hs.forEach(h => { const o = h.ho.handler; h.orig = o; const w = function () { const t = performance.now(); try { return o.apply(this, arguments); } finally { bump(cost, h, performance.now() - t); } }; w.guid = o.guid; h.ho.handler = w; undo.push(() => { h.ho.handler = o; }); });
    if ($ && $.event) { const od = $.event.dispatch; $.event.dispatch = function () { if (jqDepth++) { try { return od.apply(this, arguments); } finally { jqDepth--; } } const t = performance.now(); try { return od.apply(this, arguments); } finally { jqDepth--; jqTotal += performance.now() - t; } }; undo.push(() => { $.event.dispatch = od; }); }
    const wr = new Map(), wrapP = (obj, name, fn) => { const o = obj[name]; if (typeof o !== 'function') return; const f = function () { try { fn(this, arguments); } catch (e) {} return o.apply(this, arguments); }; obj[name] = f; undo.push(() => { if (obj[name] === f) obj[name] = o; }); };
    let recOn = true; const recW = (n, m) => { if (recOn && n && n.ownerDocument === D && n.isConnected && n !== probe) bump(wr, caller() + ' → ' + m); };
    ['appendChild', 'insertBefore', 'removeChild'].forEach(n => wrapP(W.Node.prototype, n, t => recW(t, n))); ['setAttribute', 'removeAttribute', 'append', 'remove', 'insertAdjacentHTML'].forEach(n => wrapP(W.Element.prototype, n, t => recW(t, n)));
    ['add', 'remove', 'toggle'].forEach(n => wrapP(W.DOMTokenList.prototype, n, () => recOn && bump(wr, caller() + ' → classList.' + n))); wrapP(W.CSSStyleDeclaration.prototype, 'setProperty', () => recOn && bump(wr, caller() + ' → style.setProperty'));
    const N = 15, sync = [], frame = [];
    for (let i = 0; i < N; i++) { await raf(); const t0 = performance.now(); for (const type of EV) probe.dispatchEvent(new (type.startsWith('pointer') ? W.PointerEvent : W.MouseEvent)(type, { bubbles: true, cancelable: true, view: W, clientX: 3, clientY: 3 })); sync.push(performance.now() - t0); await raf(); frame.push(performance.now() - t0); await sleep(100); }
    recOn = false;
    const hsum = [...cost.values()].reduce((a, b) => a + b, 0) / N, syncAvg = sync.reduce((a, b) => a + b, 0) / N, jq = jqTotal / N;
    log(`同步处理 平均 ${syncAvg.toFixed(1)}ms（中位 ${med(sync).toFixed(1)}）= jQuery ${jq.toFixed(1)}ms（其中处理函数 ${hsum.toFixed(1)}，匹配分发 ${(jq - hsum).toFixed(1)}）+ 原生监听器等 ${(syncAvg - jq).toFixed(1)}ms；到下一帧 中位 ${med(frame).toFixed(0)}ms`);
    log('-- 最贵的 jQuery 处理函数（ms/次点击）--'); [...cost.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([h, v]) => log(`${(v / N).toFixed(2)}  [${h.where} ${h.type}${h.ho.namespace ? '.' + h.ho.namespace : ''}${h.ho.selector ? ' → ' + String(h.ho.selector).slice(0, 40) : ''}] ${String(h.orig).replace(/\s+/g, ' ').slice(0, 70)}`));
    log('-- 点击时谁在改页面（' + N + ' 次合计）--'); top(wr, 8).forEach(([k, v]) => log(`${v}× ${k}`));
    probe.remove();

    // ===== 2 每2秒那一下的账 =====
    log('\n== 静止 16s：长帧那一刻谁在干活 ==');
    const calls = [], rec = k => { if (k && calls.length < 30000) calls.push([now(), k]); };
    const url = u => { try { const s = typeof u === 'string' ? u : (u && u.url) || String(u); return s.replace(W.location.origin, '').split('?')[0].slice(0, 60); } catch (e) { return '?'; } }, kb = n => ((n / 1024) | 0) + 'KB';
    const hookWin = (w, realm) => { const by = () => realm ? '助手脚本:' + realm : caller();
      const wf = (obj, name, key) => { let o; try { o = obj && obj[name]; } catch (e) { return; } if (typeof o !== 'function') return; const f = function () { try { const k = key(arguments, this); if (k) rec(by() + ' → ' + k); } catch (e) {} return o.apply(this, arguments); }; try { obj[name] = f; undo.push(() => { try { if (obj[name] === f) obj[name] = o; } catch (e) {} }); } catch (e) {} };
      wf(w, 'fetch', a => 'fetch ' + url(a[0])); wf(w.XMLHttpRequest && w.XMLHttpRequest.prototype, 'open', a => 'XHR ' + url(a[1]));
      wf(w.JSON, 'parse', a => a[0] && a[0].length > 20000 ? 'JSON.parse ' + kb(a[0].length) : null);
      { const o = w.JSON.stringify; const f = function () { const r = o.apply(this, arguments); try { if (r && r.length > 20000) rec(by() + ' → JSON.stringify ' + kb(r.length)); } catch (e) {} return r; }; w.JSON.stringify = f; undo.push(() => { if (w.JSON.stringify === f) w.JSON.stringify = o; }); }
      wf(w.Storage && w.Storage.prototype, 'setItem', a => 'localStorage写 ' + String(a[0]).slice(0, 30) + ' ' + kb(String(a[1]).length)); wf(w.Storage && w.Storage.prototype, 'getItem', a => 'localStorage读 ' + String(a[0]).slice(0, 30));
      wf(w, 'structuredClone', () => 'structuredClone'); ['insertRule', 'deleteRule', 'replaceSync', 'replace'].forEach(n => wf(w.CSSStyleSheet && w.CSSStyleSheet.prototype, n, () => '改样式表.' + n));
      ['get', 'getAll', 'put'].forEach(n => wf(w.IDBObjectStore && w.IDBObjectStore.prototype, n, () => 'IndexedDB.' + n));
      wf(w, 'setTimeout', a => '定时 ' + (a[1] | 0) + 'ms'); wf(w, 'setInterval', a => '新建循环 ' + (a[1] | 0) + 'ms'); wf(w, 'requestAnimationFrame', () => '逐帧回调'); wf(w, 'getComputedStyle', () => 'getComputedStyle');
      try { const d = Object.getOwnPropertyDescriptor(w.HTMLImageElement.prototype, 'src'); Object.defineProperty(w.HTMLImageElement.prototype, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { try { rec(by() + ' → 设图片地址 ' + desc(this)); } catch (e) {} return d.set.call(this, v); } }); undo.push(() => Object.defineProperty(w.HTMLImageElement.prototype, 'src', d)); } catch (e) {}
      try { const h = e => rec((e.source && e.source !== w && e.source.frameElement ? '来自iframe:' + thName(e.source.frameElement) : '窗口') + ' → postMessage'); w.addEventListener('message', h, true); undo.push(() => w.removeEventListener('message', h, true)); } catch (e) {} };
    hookWin(W, null); ths.forEach(f => { if (f !== SELF) try { f.contentWindow && hookWin(f.contentWindow, thName(f)); } catch (e) {} });
    const mo = new W.MutationObserver(rs => { const t = now(); const seen = new Set(); for (const r of rs) { const e = r.target.nodeType === 1 ? r.target : r.target.parentElement; const k = '(页面被改) ' + (e ? desc(e) : '?') + ' ' + r.type + (r.attributeName ? ':' + r.attributeName : ''); if (!seen.has(k)) { seen.add(k); calls.push([t, k]); } } }); mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    loafs.length = 0; const tA = now(); await sleep(16000); const tB = now(); mo.disconnect(); const lo = loafs.splice(0);
    undo.splice(0).reverse().forEach(f => { try { f(); } catch (e) {} });
    log(`长帧 ${lo.length} 个 / ${lo.reduce((a, e) => a + e.duration, 0) | 0}ms；间隔 ${lo.slice(1).map((e, i) => (e.startTime - lo[i].startTime) | 0).join(' ')}`);
    const inLo = new Map(), all = new Map(); calls.forEach(c => bump(all, c[1]));
    lo.forEach(e => { new Set(calls.filter(c => c[0] >= e.startTime - 120 && c[0] <= e.startTime + e.duration + 10).map(c => c[1])).forEach(k => bump(inLo, k)); });
    log(`-- 出现在长帧那一刻的调用（N/${lo.length} 个长帧；后面是 16s 总次数）--`); top(inLo, 18).forEach(([k, v]) => log(`${v}/${lo.length}  ${k}  [共${all.get(k)}次]`));
    log('-- 16s 内调用最多的 --'); top(all, 12).forEach(([k, v]) => log(`${v}× ${k}`));
    const res = new Map(); [W, ...ths.map(f => { try { return f.contentWindow; } catch (e) { return null; } })].filter(Boolean).forEach(w => { try { w.performance.getEntriesByType('resource').forEach(r => { const t = r.startTime + (w.performance.timeOrigin - W.performance.timeOrigin); if (t >= tA && t <= tB) bump(res, url(r.name)); }); } catch (e) {} });
    log('-- 16s 内的网络请求 --'); top(res, 8).forEach(([k, v]) => log(`${v}× ${k}`)); if (!res.size) log('无');

    // ===== 3 自动对半 =====
    log('\n== 自动对半（各 8s）==');
    if (W.confirm('最后一步：临时停掉全部助手脚本，再停掉主页面的全部定时器，各测 8 秒。\n\n不改任何设置。测完请刷新页面，一切恢复。\n\n继续吗？')) {
      log('现在: ' + await quick(8));
      const others = ths.filter(f => f !== SELF); others.forEach(f => f.remove()); await sleep(1500);
      log(`停掉 ${others.length} 个助手脚本后: ` + await quick(8));
      const maxId = W.setTimeout(() => {}, 0); for (let i = 1; i <= maxId; i++) { W.clearTimeout(i); W.clearInterval(i); } await sleep(1500);
      log(`再停掉主页面全部定时器（共清 ${maxId} 个编号）后: ` + await quick(8));
      log('（请刷新页面恢复）');
    } else log('已跳过');
  } catch (e) { log('出错: ' + e.message + ' ' + String(e.stack || '').split('\n')[1]); } finally { undo.reverse().forEach(f => { try { f(); } catch (e) {} }); Error.stackTraceLimit = oldLimit; po && po.disconnect(); }
  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（然后关掉本脚本并刷新页面）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag6__.js
