(async () => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document;
  const SEC = 15, KEY = 'debounceUI', out = [], log = s => out.push(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rx = D.getElementById('saved_regex_scripts');
  const measure = async () => {
    let mutN = 0, mutRx = 0, frames = 0, slow = 0, last = 0, run = true; const lo = [];
    const mo = new W.MutationObserver(rs => { for (const r of rs) { mutN++; if (rx && rx.contains(r.target)) mutRx++; } });
    mo.observe(D.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    let po; try { po = new W.PerformanceObserver(l => lo.push(...l.getEntries())); po.observe({ type: 'long-animation-frame' }); } catch (e) {}
    const tick = t => { if (last) { frames++; if (t - last > 50) slow++; } last = t; run && W.requestAnimationFrame(tick); }; W.requestAnimationFrame(tick);
    await sleep(SEC * 1000); run = false; mo.disconnect(); po && po.disconnect();
    const sum = f => lo.reduce((a, e) => a + f(e), 0);
    return `DOM变动 ${mutN}（正则列表内 ${mutRx}）| rAF帧 ${frames}，>50ms ${slow} | 长帧 ${lo.length} 个，总时长 ${sum(e => e.duration) | 0}ms，其中脚本 ${sum(e => (e.scripts || []).reduce((a, s) => a + s.duration, 0)) | 0}ms、样式排版 ${sum(e => e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0) | 0}ms`;
  };
  const ths = [...D.querySelectorAll('iframe')].map(f => ({ f, name: (f.name || f.id || '').replace(/^TH-script--/, '').replace(/--[0-9a-f-]{8,}$/, ''), code: f.getAttribute('srcdoc') || '' }));
  const cands = ths.filter(t => t.code.includes(KEY) && !t.code.includes('__diag3__'));
  log('== v3 ==');
  log(`含 ${KEY} 的助手脚本: ${cands.map(c => c.name + '（' + c.code.length + '字）').join(' | ') || '没找到'}`);
  const target = cands.find(c => c.name.includes('正则')) || cands[0];
  if (target) {
    log('\n== 代码片段：' + target.name + ' =='); const code = target.code, seen = []; let budget = 4500;
    for (const kw of [KEY, 'MutationObserver', '.observe(', 'setInterval']) { let i = -1, n = 0; while ((i = code.indexOf(kw, i + 1)) >= 0 && n < 4 && budget > 0) { if (seen.some(p => Math.abs(p - i) < 300)) continue; seen.push(i); n++; const s = code.slice(Math.max(0, i - 220), i + 380).replace(/\s+/g, ' '); budget -= s.length; log(`[${kw} @${i}] …${s}…`); } }
  }
  try { W.toastr && W.toastr.info('第1轮测量，请' + SEC + '秒内不要碰屏幕'); } catch (e) {}
  log('\n== 对比（各 ' + SEC + 's 静止）=='); log('停用前: ' + await measure());
  if (target && W.confirm(`对比测试：临时停掉脚本「${target.name}」再测 ${SEC} 秒。\n\n不改任何设置，测完刷新页面就恢复。\n\n继续吗？点确定后请不要碰屏幕。`)) {
    target.f.remove(); await sleep(2500);
    log(`停用「${target.name}」后: ` + await measure());
    log('（该脚本只是临时停掉，刷新页面即恢复）');
  } else log('未做停用对比');
  const txt = out.join('\n'); console.log(txt);
  const box = D.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;padding:8px;display:flex;flex-direction:column;gap:6px;filter:none';
  const ta = D.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'flex:1;width:100%;font:11px monospace;background:#000;color:#0f0';
  const mk = (t, fn) => { const b = D.createElement('button'); b.textContent = t; b.style.cssText = 'padding:12px;font-size:16px;color:#000;background:#ddd'; b.onclick = fn; return b; };
  box.append(ta, mk('复制全部（然后关掉本脚本并刷新页面）', async () => { try { await W.navigator.clipboard.writeText(txt); } catch (e) { ta.select(); D.execCommand('copy'); } }), mk('关闭', () => box.remove())); D.body.append(box);
})();
//# sourceURL=__diag3__.js
