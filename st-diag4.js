(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const SEC = 12, out = [], log = s => out.push(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const desc = e => { if (!e || !e.tagName) return String(e && e.nodeName); let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); if (c) s += '.' + c; return s.slice(0, 55); };
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const tip = s => { try { W.toastr && W.toastr.info(s, '卡顿诊断v4', { timeOut: 4000 }); } catch (e) {} };
  const rx = D.getElementById('saved_regex_scripts');

  // 0. 等启用脚本引起的那阵刷新过去
  log('== v4 =='); tip('全自动，约2分钟，请全程不要碰屏幕（中途页面会变丑十几秒，正常）');
  { let n = 0, nRx = 0, quiet = 0, burst = 0; const mo = new W.MutationObserver(rs => { n += rs.length; for (const r of rs) if (rx && rx.contains(r.target)) nRx++; }); mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    const t0 = performance.now(); let prev = 0; while (quiet < 3 && performance.now() - t0 < 25000) { await sleep(1000); if (n - prev < 8) quiet++; else { quiet = 0; burst = performance.now() - t0; } prev = n; } mo.disconnect();
    log(`启用后的刷新: ${n} 次DOM变动（正则列表内 ${nRx}），持续约 ${(burst / 1000).toFixed(0)}s 后安静`); }

  const measure = async (sec = SEC) => {
    let mutN = 0, mutRx = 0, last = 0, run = true; const lo = [], tg = new Map(), dts = [];
    const mo = new W.MutationObserver(rs => { for (const r of rs) { mutN++; const t = r.target.nodeType === 1 ? r.target : r.target.parentElement; if (rx && rx.contains(t)) mutRx++; const k = desc(t) + ' ' + r.type + (r.attributeName ? ':' + r.attributeName : ''); tg.set(k, (tg.get(k) || 0) + 1); } });
    mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    let po; try { po = new W.PerformanceObserver(l => lo.push(...l.getEntries())); po.observe({ type: 'long-animation-frame' }); } catch (e) {}
    const tick = t => { if (last) dts.push(t - last); last = t; run && W.requestAnimationFrame(tick); }; W.requestAnimationFrame(tick);
    await sleep(sec * 1000); run = false; mo.disconnect(); po && po.disconnect();
    const sum = f => lo.reduce((a, e) => a + f(e), 0) | 0; const med = [...dts].sort((x, y) => x - y)[dts.length >> 1] || 16.7, frames = dts.length, f25 = dts.filter(d => d > 25).length, f50 = dts.filter(d => d > 50).length, over = dts.reduce((a, d) => a + Math.max(0, d - med * 1.5), 0);
    return { txt: `帧${frames} >25ms:${f25} >50ms:${f50} 掉帧耗时${over | 0}ms | 长帧${lo.length}个/${sum(e => e.duration)}ms 脚本${sum(e => (e.scripts || []).reduce((a, s) => a + s.duration, 0))} 样式排版${sum(e => e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0)} | DOM变动${mutN}(正则${mutRx})`, tg };
  };
  const withCss = async (name, css) => { const s = D.createElement('style'); s.id = 'diag4-tmp'; s.textContent = css; D.head.append(s); await sleep(1500); const r = await measure(); s.remove(); await sleep(1200); log(`${name}: ${r.txt}`); };
  const isCore = s => { if (!s.href) return false; const p = new URL(s.href).pathname; return /^\/(css|lib)\//.test(p) || p === '/style.css'; };
  const withSheetsOff = async (name, pick) => { const off = [...D.styleSheets].filter(s => !s.disabled && pick(s)); off.forEach(s => { s.disabled = true; }); await sleep(1800); let r; try { r = await measure(); } finally { off.forEach(s => { s.disabled = false; }); } await sleep(1500); log(`${name}（关了${off.length}张）: ${r.txt}`); };

  log(`\n== 逐项对比（各 ${SEC}s 静止，测完即还原）==`);
  const base = await measure(); log('1 基线: ' + base.txt);
  await withCss('2 关动画和过渡', '*,*::before,*::after{animation:none!important;transition:none!important}');
  await withCss('3 关backdrop-filter', '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}');
  await withSheetsOff('4 关书摘样式', s => s.ownerNode && /^be-(custom-)?style$/.test(s.ownerNode.id || ''));
  await withSheetsOff('5 关全部非本体样式', s => !isCore(s));
  const base2 = await measure(); log('6 基线复测: ' + base2.txt);
  log('-- 基线期间被改的元素 top10 --'); top(base.tg, 10).forEach(([k, v]) => log(`${v}× ${k}`));

  // 7. 归因：谁在静止时写页面 / 谁在跑 rAF 和定时器
  const frames = [...D.querySelectorAll('iframe')].map(f => ({ name: (f.name || f.id || '').replace(/^TH-script--/, '').replace(/--[0-9a-f-]{8,}$/, ''), lines: (f.getAttribute('srcdoc') || '').split('\n') })).filter(f => f.lines.length > 1);
  const who = (fn, L, C) => { fn = (fn || '').replace(/^async /, '').split('.').pop(); const ok = f => { const ln = f.lines[L - 1]; return ln != null && ln.length >= C - 1; }; let c = frames.filter(f => ok(f) && fn && !/^(anonymous|<anonymous>|Object|Timeout)$/.test(fn) && f.lines[L - 1].includes(fn)); if (!c.length) c = frames.filter(ok); return c.length ? c.map(f => f.name).slice(0, 3).join(' 或 ') : '?'; };
  const LIB = /jquery|lodash|\/lib\/|toastr|<anonymous>/i;
  const label = fr => { if (!fr) return '(无栈)'; if (fr.url.startsWith('about:srcdoc')) return '助手脚本:' + who(fr.fn, fr.L, fr.C); const m = fr.url.match(/extensions\/(?:third-party\/)?([^/]+)\/(.*)$/); if (m) return '扩展:' + decodeURIComponent(m[1]) + '/' + m[2].split('?')[0].split('/').pop(); return (fr.url.startsWith(W.location.origin) ? '酒馆:' : '外部:') + fr.url.split('?')[0].split('/').slice(-2).join('/'); };
  const parse = st => (st || '').split('\n').slice(1).map(l => { const m = l.match(/at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/); return m ? { fn: m[1] || '', url: m[2], L: +m[3], C: +m[4] } : null; }).filter(Boolean).filter(f => !f.url.includes('__diag4__'));
  const caller = () => { const fs = parse(new Error().stack); const own = fs.find(f => !LIB.test(f.url)) || fs[0]; const b = fs[fs.length - 1]; return label(own) + (b && b !== own ? ' ←' + label(b) : '') + (own && own.fn ? ' (' + own.fn.slice(0, 22) + ')' : ''); };
  const wr = new Map(), raf = new Map(), tm = new Map(), undo = [], oldLimit = Error.stackTraceLimit; Error.stackTraceLimit = 40;
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const wrap = (obj, name, fn) => { const o = obj[name]; if (typeof o !== 'function') return; obj[name] = function () { try { fn(this, arguments); } catch (e) {} return o.apply(this, arguments); }; undo.push(() => { obj[name] = o; }); };
  const recW = (n, a, m) => { if (n && n.ownerDocument === D && n.isConnected) bump(wr, caller() + ' → ' + desc(n) + '.' + m + (m.endsWith('Attribute') || m === 'setProperty' ? '(' + String(a[0]).slice(0, 25) + ')' : '')); };
  ['appendChild', 'insertBefore', 'removeChild', 'replaceChild'].forEach(n => wrap(W.Node.prototype, n, (t, a) => recW(t, a, n)));
  ['setAttribute', 'removeAttribute', 'append', 'prepend', 'remove', 'replaceChildren', 'insertAdjacentHTML'].forEach(n => wrap(W.Element.prototype, n, (t, a) => recW(t, a, n)));
  wrap(W.CSSStyleDeclaration.prototype, 'setProperty', (t, a) => bump(wr, caller() + ' → style.setProperty(' + String(a[0]).slice(0, 30) + ')'));
  wrap(W.DOMTokenList.prototype, 'add', (t, a) => bump(wr, caller() + ' → classList.add(' + a[0] + ')')); wrap(W.DOMTokenList.prototype, 'remove', (t, a) => bump(wr, caller() + ' → classList.remove(' + a[0] + ')')); wrap(W.DOMTokenList.prototype, 'toggle', (t, a) => bump(wr, caller() + ' → classList.toggle(' + a[0] + ')'));
  wrap(W, 'requestAnimationFrame', () => bump(raf, caller())); wrap(W, 'setTimeout', (t, a) => bump(tm, caller() + ' ' + (a[1] | 0) + 'ms')); wrap(W, 'setInterval', (t, a) => bump(tm, caller() + ' 每' + (a[1] | 0) + 'ms'));
  await sleep(10000); undo.forEach(f => f()); Error.stackTraceLimit = oldLimit;
  log('\n== 归因 10s（只看主窗口）=='); log('-- 写页面 --'); top(wr, 12).forEach(([k, v]) => log(`${v}× ${k}`)); log('-- requestAnimationFrame --'); top(raf, 6).forEach(([k, v]) => log(`${v}× ${k}`)); log('-- 定时器 --'); top(tm, 8).forEach(([k, v]) => log(`${v}× ${k}`));
  log('-- 此刻的动画 --'); try { D.getAnimations().slice(0, 8).forEach(a => { const t = a.effect && a.effect.target; log(`${a.animationName || a.transitionProperty || 'anim'} ${a.playState} 目标=${desc(t)}`); }); } catch (e) {}

  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（然后关掉本脚本）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag4__.js
