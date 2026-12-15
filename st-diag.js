(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const SEC = 20, out = [], log = s => out.push(s);
  const desc = e => { if (!e || !e.tagName) return String(e && e.nodeName); let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.'); if (c) s += '.' + c; return s.slice(0, 70); };
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const vw = W.innerWidth, vh = W.innerHeight;
  try { W.toastr && W.toastr.info('诊断中，请' + SEC + '秒内不要碰屏幕'); } catch (e) {}

  // 先开始静止期采样
  const mutT = new Map(), mutA = new Map(); let mutN = 0;
  const mo = new W.MutationObserver(rs => { for (const r of rs) { mutN++; const k = desc(r.target.nodeType === 1 ? r.target : r.target.parentElement); mutT.set(k, (mutT.get(k) || 0) + 1); const a = r.type + (r.attributeName ? ':' + r.attributeName : ''); mutA.set(a, (mutA.get(a) || 0) + 1); } });
  mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const lo = [], src = new Map(); let po;
  try { po = new W.PerformanceObserver(l => { for (const e of l.getEntries()) { lo.push(e); for (const s of e.scripts || []) { const k = (s.sourceURL || s.invoker || '?').split('?')[0].slice(-70); src.set(k, (src.get(k) || 0) + s.duration); } } }); po.observe({ type: 'long-animation-frame', buffered: false }); } catch (e) { log('LoAF 不支持: ' + e.message); }
  let frames = 0, slow = 0, last = 0, run = true;
  const tick = t => { if (last) { frames++; if (t - last > 50) slow++; } last = t; run && W.requestAnimationFrame(tick); };
  W.requestAnimationFrame(tick);
  await new Promise(r => setTimeout(r, SEC * 1000));
  run = false; mo.disconnect(); po && po.disconnect();

  log('== 概况 ==');
  const all = D.querySelectorAll('*');
  log(`节点 ${all.length} | 样式表 ${D.styleSheets.length} | style标签 ${D.querySelectorAll('style').length} | iframe ${D.querySelectorAll('iframe').length} | 楼层 ${D.querySelectorAll('#chat .mes').length} | 视口 ${vw}x${vh}`);

  log(`\n== 静止 ${SEC}s ==`);
  log(`rAF帧 ${frames}，其中>50ms ${slow}`);
  if (lo.length) { const avg = f => (lo.reduce((a, e) => a + f(e), 0) / lo.length).toFixed(1); log(`长帧 ${lo.length} 个，平均 ${avg(e => e.duration)}ms，样式排版平均 ${avg(e => e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0)}ms，阻塞平均 ${avg(e => e.blockingDuration || 0)}ms`); top(src, 8).forEach(([k, v]) => log(`  脚本 ${v.toFixed(0)}ms ${k}`)); } else log('长帧 0 个');
  log(`DOM变动 ${mutN} 次`); top(mutT, 10).forEach(([k, v]) => log(`  ${v}× ${k}`)); top(mutA, 6).forEach(([k, v]) => log(`  类型 ${v}× ${k}`));

  log('\n== 节点分布（body 子元素 top15，大的再展开）==');
  const kids = [...D.body.children].map(e => [e, e.querySelectorAll('*').length + 1]).sort((a, b) => b[1] - a[1]);
  kids.slice(0, 15).forEach(([e, n]) => { log(`${n}  ${desc(e)}`); if (n > 1500) [...e.children].map(c => [c, c.querySelectorAll('*').length + 1]).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([c, m]) => { log(`    ${m}  ${desc(c)}`); if (m > 1500) [...c.children].map(g => [g, g.querySelectorAll('*').length + 1]).sort((a, b) => b[1] - a[1]).slice(0, 6).forEach(([g, k]) => log(`        ${k}  ${desc(g)}`)); }); });
  log(`head 内 ${D.head.querySelectorAll('*').length}`);
  const tags = new Map(); all.forEach(e => tags.set(e.tagName, (tags.get(e.tagName) || 0) + 1)); log('标签 top: ' + top(tags, 8).map(([k, v]) => k.toLowerCase() + ' ' + v).join(', '));

  log('\n== 样式表（按来源）==');
  const grp = new Map(), sheets = []; let has = 0, flt = 0, bdf = 0, ani = 0, total = 0;
  for (const s of D.styleSheets) { let n = 0, h = 0, f = 0, b = 0; try { const walk = rs => { for (const r of rs) { if (r.cssRules && r.type !== 1) { walk(r.cssRules); continue; } n++; const t = r.cssText || ''; if ((r.selectorText || '').includes(':has(')) h++; if (/backdrop-filter\s*:/.test(t)) b++; else if (/[^-]filter\s*:/.test(t)) f++; if (/animation(-name)?\s*:/.test(t)) ani++; if (r.cssRules) walk(r.cssRules); } }; walk(s.cssRules); } catch (e) { n = -1; }
    const o = s.ownerNode; let name, g;
    if (s.href) { const p = new URL(s.href).pathname; name = p.slice(-60); const m = p.match(/extensions\/(third-party\/)?([^/]+)/); g = m ? '扩展:' + decodeURIComponent(m[2]) : (/^\/(css|lib|style)/.test(p) ? '酒馆本体' : 'link:' + p.split('/').slice(0, 3).join('/')); }
    else { const a = o ? [...o.attributes].filter(x => x.name !== 'type').map(x => x.name + '=' + x.value.slice(0, 30)).join(' ') : ''; name = '<style ' + a + '> in ' + desc(o && o.parentElement); g = o && o.id ? 'style#' + o.id.replace(/[-_]?\d+$/, '*') : (a ? 'style[' + a.replace(/\d{3,}/g, '*').slice(0, 40) + ']' : 'style(无标识) in ' + desc(o && o.parentElement)); }
    if (n > 0) { total += n; has += h; flt += f; bdf += b; } const x = grp.get(g) || [0, 0]; x[0]++; x[1] += Math.max(n, 0); grp.set(g, x); sheets.push([n, h, f, b, name]); }
  log(`规则合计 ${total} | 含:has ${has} | filter ${flt} | backdrop-filter ${bdf} | animation ${ani}`);
  [...grp.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, 25).forEach(([k, v]) => log(`${v[1]}条/${v[0]}张  ${k}`));
  log('-- 单张 top12（规则/has/filter/backdrop）--'); sheets.sort((a, b) => b[0] - a[0]).slice(0, 12).forEach(s => log(`${s[0]}/${s[1]}/${s[2]}/${s[3]}  ${s[4]}`));
  log('-- 无标识 style 内容开头 --'); [...D.querySelectorAll('style')].filter(s => !s.id && s.attributes.length === 0).slice(0, 12).forEach(s => log('  [' + s.textContent.length + '字] ' + s.textContent.trim().slice(0, 70).replace(/\s+/g, ' ')));

  log('\n== iframe =='); D.querySelectorAll('iframe').forEach(f => { let n = '?'; try { n = f.contentDocument.querySelectorAll('*').length; } catch (e) {} const r = f.getBoundingClientRect(); log(`${desc(f)} name=${f.name || ''} src=${(f.getAttribute('src') || 'srcdoc').slice(0, 50)} ${r.width | 0}x${r.height | 0} 内部节点${n} 父:${desc(f.parentElement)}`); });

  log('\n== 运行中的动画 ==');
  const docs = [D]; D.querySelectorAll('iframe').forEach(f => { try { f.contentDocument && docs.push(f.contentDocument); } catch (e) {} });
  docs.forEach((d, i) => { let as = []; try { as = d.getAnimations(); } catch (e) {} as.forEach(a => { const ef = a.effect, t = ef && ef.target, tm = ef && ef.getTiming ? ef.getTiming() : {}; let props = ''; try { props = [...new Set(ef.getKeyframes().flatMap(k => Object.keys(k)))].filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join(','); } catch (e) {} const r = t && t.getBoundingClientRect ? t.getBoundingClientRect() : {}; log(`${i ? '[iframe' + i + '] ' : ''}${a.animationName || a.transitionProperty || a.constructor.name} ${a.playState} 次数=${tm.iterations} 时长=${tm.duration} 属性=[${props}] 目标=${desc(t)}${ef && ef.pseudoElement || ''} ${r.width | 0}x${r.height | 0} 后代${t && t.querySelectorAll ? t.querySelectorAll('*').length : '?'}`); }); });

  log('\n== 滤镜/合成层（面积≥视口10%）==');
  let nf = 0, nb = 0; const big = [];
  for (const e of all) { const c = W.getComputedStyle(e); const f = c.filter !== 'none', b = c.backdropFilter && c.backdropFilter !== 'none', wc = c.willChange !== 'auto', mb = c.mixBlendMode !== 'normal'; if (!(f || b || wc || mb)) continue; if (f) nf++; if (b) nb++; const r = e.getBoundingClientRect(); const area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / (vw * vh); if (area >= 0.1 || e === D.body || e === D.documentElement) big.push([area, `${(area * 100) | 0}% ${desc(e)}${f ? ' filter=' + c.filter.slice(0, 50) : ''}${b ? ' backdrop=' + c.backdropFilter.slice(0, 40) : ''}${wc ? ' will-change=' + c.willChange : ''}${mb ? ' blend=' + c.mixBlendMode : ''} 后代${e.querySelectorAll('*').length}`]); }
  log(`带filter元素 ${nf}，带backdrop-filter ${nb}`); big.sort((a, b) => b[0] - a[0]).slice(0, 25).forEach(x => log(x[1]));
  const m = W.performance.memory; if (m) log(`\nJS内存 ${(m.usedJSHeapSize / 1048576) | 0}MB`);

  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
