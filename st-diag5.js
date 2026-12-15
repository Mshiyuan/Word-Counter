(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const out = [], log = s => out.push(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const raf = () => new Promise(r => W.requestAnimationFrame(r));
  const desc = e => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); if (c) s += '.' + c; return s.slice(0, 50); };
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  try { W.toastr && W.toastr.info('约1分钟，屏幕会一块块闪，正常，请不要碰', '卡顿诊断v5', { timeOut: 5000 }); } catch (e) {}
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
    const best = [...res].sort((a, b) => a[0] - b[0])[0]; log(`\n降得最多: ${best[1]}`);
    log('基线复测: ' + fmt(await run('layout', 12)));
    const vv = W.visualViewport; log(`\nDPR ${W.devicePixelRatio} | 视口 ${W.innerWidth}x${W.innerHeight} | 缩放 ${vv ? vv.scale : '?'} | 页面高 ${D.documentElement.scrollHeight} | body类 ${D.body.className.slice(0, 80)}`);
  } catch (e) { log('出错: ' + e.message); } finally { restore.forEach(f => { try { f(); } catch (e) {} }); probe.remove(); D.body.classList.remove('diag5-x'); }
  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（然后关掉本脚本）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag5__.js
