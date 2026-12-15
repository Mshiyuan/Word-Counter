(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const SEC = 20, out = [], log = s => out.push(s);
  const desc = e => { if (!e || !e.tagName) return String(e && e.nodeName); let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); if (c) s += '.' + c; return s.slice(0, 60); };
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  try { W.toastr && W.toastr.info('诊断中，请' + SEC + '秒内不要碰屏幕'); } catch (e) {}

  // 酒馆助手脚本都在 srcdoc iframe 里，栈帧只有 about:srcdoc:行:列，用行列+函数名反查是哪个脚本
  const frames = [...D.querySelectorAll('iframe')].map(f => ({ name: (f.name || f.id || '').replace(/^TH-script--/, '').replace(/--[0-9a-f-]{8,}$/, ''), lines: (f.getAttribute('srcdoc') || '').split('\n') })).filter(f => f.lines.length > 1);
  const who = (fn, L, C) => { const c = frames.filter(f => { const ln = f.lines[L - 1]; return ln != null && ln.length >= C - 1 && (!fn || /^(anonymous|Object|HTML|Array|Timeout|new )/.test(fn) || ln.includes(fn.split('.').pop())); }); return c.length ? c.map(f => f.name).slice(0, 3).join(' 或 ') + (c.length > 3 ? '…' : '') : 'iframe脚本(未匹配)'; };
  const LIB = /jquery|lodash|\/lib\/|toastr|vue|<anonymous>/i;
  const label = fr => { if (!fr) return '(无栈)'; if (fr.url.startsWith('about:srcdoc')) return '助手脚本:' + who(fr.fn, fr.L, fr.C); const m = fr.url.match(/extensions\/(?:third-party\/)?([^/]+)\/(.*)$/); if (m) return '扩展:' + decodeURIComponent(m[1]) + '/' + m[2].split('/').pop(); return (fr.url.startsWith(W.location.origin) ? '酒馆:' : '外部:') + fr.url.split('?')[0].split('/').slice(-2).join('/'); };
  const parse = st => (st || '').split('\n').slice(1).map(l => { const m = l.match(/at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/); return m ? { fn: m[1] || '', url: m[2], L: +m[3], C: +m[4] } : null; }).filter(Boolean).filter(f => !f.url.includes('__diag__'));

  const src = new Map(), srcRx = new Map(), entry = new Map(); let writes = 0, writesRx = 0;
  const rx = D.getElementById('saved_regex_scripts');
  const rec = node => { try { if (!node || node.ownerDocument !== D || !node.isConnected) return; writes++; const fs = parse(new Error().stack); const own = fs.find(f => !LIB.test(f.url)) || fs[0]; const k = label(own); src.set(k, (src.get(k) || 0) + 1); const bottom = fs[fs.length - 1]; const ek = k + '  ←入口 ' + label(bottom) + (bottom && bottom.fn ? '(' + bottom.fn.slice(0, 25) + ')' : ''); entry.set(ek, (entry.get(ek) || 0) + 1); if (rx && (node === rx || rx.contains(node))) { writesRx++; srcRx.set(ek, (srcRx.get(ek) || 0) + 1); } } catch (e) {} };
  const undo = [], oldLimit = W.Error.stackTraceLimit; Error.stackTraceLimit = 40;
  const wrap = (proto, name) => { const o = proto[name]; if (typeof o !== 'function') return; proto[name] = function () { rec(this); return o.apply(this, arguments); }; undo.push(() => { proto[name] = o; }); };
  ['appendChild', 'insertBefore', 'removeChild', 'replaceChild'].forEach(n => wrap(W.Node.prototype, n));
  ['setAttribute', 'removeAttribute', 'append', 'prepend', 'remove', 'replaceChildren', 'replaceWith', 'before', 'after', 'insertAdjacentHTML', 'insertAdjacentElement'].forEach(n => wrap(W.Element.prototype, n));
  const ih = Object.getOwnPropertyDescriptor(W.Element.prototype, 'innerHTML');
  Object.defineProperty(W.Element.prototype, 'innerHTML', { configurable: true, enumerable: ih.enumerable, get: ih.get, set(v) { rec(this); return ih.set.call(this, v); } }); undo.push(() => Object.defineProperty(W.Element.prototype, 'innerHTML', ih));

  let mutN = 0, mutRx = 0; const mo = new W.MutationObserver(rs => { for (const r of rs) { mutN++; if (rx && rx.contains(r.target)) mutRx++; } });
  mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const lo = [], ls = new Map(); let po;
  try { po = new W.PerformanceObserver(l => { for (const e of l.getEntries()) { lo.push(e); for (const s of e.scripts || []) { const k = (s.sourceURL ? s.sourceURL.split('?')[0].split('/').slice(-3).join('/') : '') + ' ' + (s.invoker || '').slice(0, 40) + (s.sourceFunctionName ? ' fn=' + s.sourceFunctionName : ''); ls.set(k, (ls.get(k) || 0) + s.duration); } } }); po.observe({ type: 'long-animation-frame' }); } catch (e) {}
  await new Promise(r => setTimeout(r, SEC * 1000));
  undo.forEach(f => f()); Error.stackTraceLimit = oldLimit; mo.disconnect(); po && po.disconnect();

  log('== v2 概况 =='); log(`节点 ${D.querySelectorAll('*').length} | 正则条目 ${rx ? rx.children.length : '无'} | 正则列表节点 ${rx ? rx.querySelectorAll('*').length : 0}`);
  log(`\n== 静止 ${SEC}s：谁在改页面 ==`);
  log(`DOM变动 ${mutN}（正则列表内 ${mutRx}）| 拦到写操作 ${writes}（正则列表内 ${writesRx}）`);
  log('-- 全部写操作 按来源 --'); top(src, 8).forEach(([k, v]) => log(`${v}× ${k}`));
  log('-- 带入口 --'); top(entry, 8).forEach(([k, v]) => log(`${v}× ${k}`));
  log('-- 仅正则列表内 --'); top(srcRx, 6).forEach(([k, v]) => log(`${v}× ${k}`));
  log(`\n== 长帧 ==`); if (lo.length) { const avg = f => (lo.reduce((a, e) => a + f(e), 0) / lo.length).toFixed(0); log(`${lo.length} 个，平均 ${avg(e => e.duration)}ms，样式排版 ${avg(e => e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0)}ms`); top(ls, 8).forEach(([k, v]) => log(`  ${v.toFixed(0)}ms ${k}`)); } else log('0 个');

  log('\n== 抽屉是否真的隐藏 ==');
  ['#rm_extensions_block', '#right-nav-panel', '#left-nav-panel', '#rm_api_block', '#user-settings-block', '#saved_regex_scripts'].forEach(s => { const e = D.querySelector(s); if (!e) return; const c = W.getComputedStyle(e), r = e.getBoundingClientRect(); log(`${s} display=${c.display} visibility=${c.visibility} opacity=${c.opacity} ${r.width | 0}x${r.height | 0} 可见=${e.checkVisibility ? e.checkVisibility() : '?'}`); });

  log('\n== 节点下钻（≥600 的继续展开）==');
  const drill = (e, d) => { [...e.children].map(c => [c, c.querySelectorAll('*').length + 1]).filter(x => x[1] >= 150).sort((a, b) => b[1] - a[1]).slice(0, 7).forEach(([c, n]) => { const h = c.querySelector(':scope > .inline-drawer-toggle b, :scope > .inline-drawer > .inline-drawer-toggle b, :scope > h3, :scope > h4'); log(`${'  '.repeat(d)}${n} ${desc(c)}${h ? ' 「' + h.textContent.trim().slice(0, 20) + '」' : ''}`); if (n >= 600 && d < 6) drill(c, d + 1); }); };
  ['#rm_extensions_block', '#right-nav-panel', '#left-nav-panel'].forEach(s => { const e = D.querySelector(s); if (e) { log(s + ' ' + e.querySelectorAll('*').length); drill(e, 1); } });
  const sel = [...D.querySelectorAll('select')].map(s => [s, s.options.length]).sort((a, b) => b[1] - a[1]).slice(0, 5); log('option 最多的下拉框: ' + sel.map(([s, n]) => `${n} ${desc(s)}`).join(' | '));

  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（复制后记得关掉这个脚本）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag__.js
