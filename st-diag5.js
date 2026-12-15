(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const out = [], log = s => out.push(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const raf = () => new Promise(r => W.requestAnimationFrame(r));
  const desc = e => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); if (c) s += '.' + c; return s.slice(0, 50); };
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  try { W.toastr && W.toastr.info('约2分钟，屏幕会一块块闪，正常，请全程不要碰', '卡顿诊断v5', { timeOut: 5000 }); } catch (e) {}
  await sleep(4000);
  const probe = D.createElement('div'); probe.id = 'diag5-probe'; probe.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;opacity:.02;pointer-events:none;z-index:2147483646;background:#f00'; D.body.append(probe);
  let flip = false;
  // 在一帧开头做一次微小改动，量：同步样式+布局耗时(sync)，以及到下一帧开始的时间(dt，空闲时约等于1帧)
  const sample = async kind => { await raf(); const t0 = performance.now(); flip = !flip; let sync = 0;
    if (kind === 'paint') probe.style.background = flip ? '#f00' : '#00f';
    if (kind === 'layout') probe.style.width = flip ? '10px' : '11px';
    if (kind === 'style') D.body.classList.toggle('diag5-x', flip);
    if (kind === 'layout' || kind === 'style') { const s = performance.now(); void probe.offsetWidth; void D.body.offsetHeight; sync = performance.now() - s; }
    await raf(); return { dt: performance.now() - t0, sync }; };
  const run = async (kind, n) => { const r = []; for (let i = 0; i < n; i++) r.push(await sample(kind)); return { dt: med(r.map(x => x.dt)), sync: med(r.map(x => x.sync)), max: Math.max(...r.map(x => x.dt)) }; };
  const fmt = r => `到下一帧 ${r.dt.toFixed(0)}ms（最差 ${r.max.toFixed(0)}）同步样式布局 ${r.sync.toFixed(1)}ms`;
  const restore = [];
  try {
    log('== v5：一次微小改动要花多久（中位数）=='); log(`节点 ${D.querySelectorAll('*').length}`);
    log('什么都不改: ' + fmt(await run('none', 15)));
    log('只改颜色(重绘): ' + fmt(await run('paint', 15)));
    log('改10px小块宽度(布局): ' + fmt(await run('layout', 15)));
    log('改body类名(全页样式): ' + fmt(await run('style', 15)));
    const base = await run('layout', 12);

    log('\n== 逐块临时隐藏后，同样的改动要多久（基线 ' + base.dt.toFixed(0) + 'ms）==');
    const hide = async (name, els) => { els = els.filter(Boolean); if (!els.length) return; const saved = els.map(e => [e, e.style.getPropertyValue('display'), e.style.getPropertyPriority('display')]); const undo = () => saved.forEach(([e, v, p]) => v ? e.style.setProperty('display', v, p) : e.style.removeProperty('display')); restore.push(undo);
      els.forEach(e => e.style.setProperty('display', 'none', 'important')); await raf(); await raf(); const r = await run('layout', 8); undo(); restore.pop(); await raf(); await raf(); res.push([r.dt, `${r.dt.toFixed(0)}ms（最差${r.max.toFixed(0)}，同步${r.sync.toFixed(1)}）  ${name}`]); };
    const res = [];
    const kids = [...D.body.children].filter(e => e !== probe && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(e.tagName));
    const big = kids.filter(e => e.tagName !== 'IFRAME' && (e.querySelectorAll('*').length >= 10)), small = kids.filter(e => e.tagName !== 'IFRAME' && !big.includes(e)), ifr = kids.filter(e => e.tagName === 'IFRAME');
    for (const e of big) await hide(`${desc(e)}（${e.querySelectorAll('*').length + 1}节点）`, [e]);
    await hide(`其余小元素 ${small.length} 个`, small);
    await hide(`body下的 iframe ${ifr.length} 个`, ifr);
    await hide('聊天区内所有 iframe ' + D.querySelectorAll('#chat iframe').length + ' 个', [...D.querySelectorAll('#chat iframe')]);
    await hide('聊天消息 #chat', [D.getElementById('chat')]);
    await hide('输入区 #form_sheld', [D.getElementById('form_sheld')]);
    await hide('背景 #bg1/#bg_custom', [D.getElementById('bg1'), D.getElementById('bg_custom')]);
    await hide('★ 全部内容（body 所有子元素）', kids);
    res.forEach(x => log(x[1]));
    // 自动往下钻：哪一块隐藏后明显变快，就继续拆它的子元素
    let cur = null, curDt = base.dt, cands = big.map((e, i) => [e, res[i][0]]);
    for (let depth = 0; depth < 4; depth++) {
      const pick = cands.filter(c => c[0]).sort((x, y) => x[1] - y[1])[0];
      if (!pick || !(pick[1] < curDt * 0.7 && curDt - pick[1] >= 8)) break;
      cur = pick[0]; const subs = [...cur.children].filter(e => !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(e.tagName) && (!e.checkVisibility || e.checkVisibility())).map(e => [e, e.querySelectorAll('*').length + 1]).sort((x, y) => y[1] - x[1]).filter((x, i, arr) => i < 3 || x[1] >= arr[0][1] * 0.02).slice(0, 8);
      log(`\n-- 往下拆：${desc(cur)}（隐藏它 ${pick[1].toFixed(0)}ms）--`); if (!subs.length) break;
      const before = res.length; for (const [e, n] of subs) await hide(`${desc(e)}（${n}节点）`, [e]);
      res.slice(before).forEach(x => log('  ' + x[1])); cands = subs.map((x, i) => [x[0], res[before + i][0]]);
    }
    if (cur) { const c = W.getComputedStyle(cur), r = cur.getBoundingClientRect(); log(`最后定位到: ${desc(cur)} ${r.width | 0}x${r.height | 0} position=${c.position} overflow=${c.overflow} filter=${c.filter.slice(0, 40)} backdrop=${(c.backdropFilter || '').slice(0, 40)} 后代${cur.querySelectorAll('*').length}`); } else log('\n没有哪一块隐藏后明显变快');
    log('基线复测: ' + fmt(await run('layout', 12)));
    // 归因工具
    const frames = [...D.querySelectorAll('iframe')].map(f => ({ name: (f.name || f.id || '').replace(/^TH-script--/, '').replace(/--[0-9a-f-]{8,}$/, ''), lines: (f.getAttribute('srcdoc') || '').split('\n') })).filter(f => f.lines.length > 1);
    const who = (fn, L, C) => { fn = (fn || '').replace(/^async /, '').split('.').pop(); const ok = f => { const ln = f.lines[L - 1]; return ln != null && ln.length >= C - 1; }; let c = frames.filter(f => ok(f) && fn && !/^(anonymous|<anonymous>|Object|Timeout)$/.test(fn) && f.lines[L - 1].includes(fn)); if (!c.length) c = frames.filter(ok); return c.length ? c.map(f => f.name).slice(0, 3).join(' 或 ') : '?'; };
    const LIB = /jquery|lodash|\/lib\/|toastr|<anonymous>/i;
    const label = fr => { if (!fr) return '(无栈)'; if (fr.url.startsWith('about:srcdoc')) return '助手脚本:' + who(fr.fn, fr.L, fr.C); const m = fr.url.match(/extensions\/(?:third-party\/)?([^/]+)\/(.*)$/); if (m) return '扩展:' + decodeURIComponent(m[1]) + '/' + m[2].split('?')[0].split('/').pop(); return (fr.url.startsWith(W.location.origin) ? '酒馆:' : '外部:') + fr.url.split('?')[0].split('/').slice(-2).join('/'); };
    const parse = st => (st || '').split('\n').slice(1).map(l => { const m = l.match(/at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/); return m ? { fn: m[1] || '', url: m[2], L: +m[3], C: +m[4] } : null; }).filter(Boolean).filter(f => !f.url.includes('__diag5__'));
    const caller = () => { const fs = parse(new Error().stack); const own = fs.find(f => !LIB.test(f.url)) || fs[0]; return label(own) + (own && own.fn ? ' (' + own.fn.slice(0, 24) + ')' : ''); };
    const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n), bump = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);
    const loafs = []; let po; try { po = new W.PerformanceObserver(l => loafs.push(...l.getEntries())); po.observe({ type: 'long-animation-frame' }); } catch (e) {}
    const loafSum = (title) => { const lo = loafs.splice(0); if (!lo.length) { log(title + ': 长帧 0 个'); return; } const avg = f => (lo.reduce((a, e) => a + f(e), 0) / lo.length).toFixed(0); const sc = new Map(); lo.forEach(e => (e.scripts || []).forEach(x => bump(sc, (x.sourceURL ? x.sourceURL.split('?')[0].split('/').slice(-3).join('/') : '(助手脚本或内联)') + ' ' + (x.invoker || '').slice(0, 34) + (x.sourceFunctionName ? ' fn=' + x.sourceFunctionName : ''), x.duration)));
      log(`${title}: 长帧 ${lo.length} 个，平均 ${avg(e => e.duration)}ms = 渲染前 ${avg(e => (e.renderStart || e.startTime + e.duration) - e.startTime)} + 逐帧回调 ${avg(e => e.renderStart && e.styleAndLayoutStart ? e.styleAndLayoutStart - e.renderStart : 0)} + 样式排版绘制 ${avg(e => e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0)}；有名字的脚本合计 ${avg(e => (e.scripts || []).reduce((a, x) => a + x.duration, 0))}`); top(sc, 6).forEach(([k, v]) => log(`    ${v.toFixed(0)}ms ${k}`)); };

    // 点击测试：在探针小块上模拟点击（不会点到任何按钮）
    log('\n== 模拟点击 12 次 ==');
    const wr = new Map(), undo = [], oldLimit = Error.stackTraceLimit; Error.stackTraceLimit = 40;
    const wrap = (obj, name, fn) => { const o = obj[name]; if (typeof o !== 'function') return; obj[name] = function () { try { fn(this, arguments); } catch (e) {} return o.apply(this, arguments); }; undo.push(() => { obj[name] = o; }); };
    restore.push(() => { undo.forEach(f => f()); Error.stackTraceLimit = oldLimit; });
    const recW = (n, m) => { if (n && n.ownerDocument === D && n.isConnected && n !== probe) bump(wr, caller() + ' → ' + m); };
    ['appendChild', 'insertBefore', 'removeChild'].forEach(n => wrap(W.Node.prototype, n, t => recW(t, n)));
    ['setAttribute', 'removeAttribute', 'append', 'remove', 'insertAdjacentHTML'].forEach(n => wrap(W.Element.prototype, n, t => recW(t, n)));
    wrap(W.CSSStyleDeclaration.prototype, 'setProperty', () => bump(wr, caller() + ' → style.setProperty')); ['add', 'remove', 'toggle'].forEach(n => wrap(W.DOMTokenList.prototype, n, () => bump(wr, caller() + ' → classList.' + n)));
    loafs.length = 0; const cl = [], hand = [];
    for (let i = 0; i < 12; i++) { await raf(); const t0 = performance.now(); for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) probe.dispatchEvent(new (type.startsWith('pointer') ? W.PointerEvent : W.MouseEvent)(type, { bubbles: true, cancelable: true, view: W, clientX: 2, clientY: 2 })); hand.push(performance.now() - t0); await raf(); cl.push(performance.now() - t0); await sleep(120); }
    undo.forEach(f => f()); Error.stackTraceLimit = oldLimit; restore.pop();
    log(`点击到下一帧 ${med(cl).toFixed(0)}ms（最差 ${Math.max(...cl).toFixed(0)}），其中点击处理函数本身 ${med(hand).toFixed(1)}ms（最差 ${Math.max(...hand).toFixed(0)}）`);
    log('-- 每次点击谁在改页面（12 次合计）--'); top(wr, 10).forEach(([k, v]) => log(`${v}× ${k}`)); loafSum('点击期间');

    // 静止 15s：长帧的内部构成 + 长帧前后是谁在改页面
    log('\n== 静止 15s =='); const muts = []; const mo = new W.MutationObserver(rs => { const t = performance.now(); for (const r of rs) { const e = r.target.nodeType === 1 ? r.target : r.target.parentElement; muts.push([t, (e ? desc(e) : '?') + ' ' + r.type + (r.attributeName ? ':' + r.attributeName : '')]); } }); mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    loafs.length = 0; await sleep(15000); mo.disconnect(); const lo2 = loafs.slice(); loafSum('静止期间');
    const near = new Map(); let hit = 0; lo2.forEach(e => { const m = muts.filter(x => x[0] >= e.startTime - 30 && x[0] <= e.startTime + e.duration + 5); if (m.length) hit++; new Set(m.map(x => x[1])).forEach(k => bump(near, k)); });
    log(`DOM变动 ${muts.length} 次；${lo2.length} 个长帧里有 ${hit} 个与DOM变动同时发生`); top(near, 6).forEach(([k, v]) => log(`    ${v}个长帧 ↔ ${k}`));
    if (lo2.length > 1) log('长帧间隔(ms): ' + lo2.slice(1).map((e, i) => (e.startTime - lo2[i].startTime) | 0).join(' '));
    po && po.disconnect();
    const vv = W.visualViewport; log(`\nDPR ${W.devicePixelRatio} | 视口 ${W.innerWidth}x${W.innerHeight} | 缩放 ${vv ? vv.scale : '?'} | 页面高 ${D.documentElement.scrollHeight} | body类 ${D.body.className.slice(0, 80)}`);
  } catch (e) { log('出错: ' + e.message); } finally { restore.forEach(f => { try { f(); } catch (e) {} }); probe.remove(); D.body.classList.remove('diag5-x'); }
  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（然后关掉本脚本）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag5__.js
