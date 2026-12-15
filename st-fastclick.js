// 点击加速：只替换酒馆 jQuery 里"这次点击归哪些监听器管"的核对方式，用浏览器原生的 matches 代替较慢的 Sizzle。
// 不改任何设置和文件；关闭本脚本或刷新页面即恢复原样。
(() => {
  const W = (window.parent && window.parent !== window) ? window.parent : window, D = W.document, J = W.jQuery;
  const say = (m, t) => { try { W.toastr && W.toastr[t || 'info'](m, '点击加速', { timeOut: 7000 }); } catch (e) {} };
  if (!J || !J.event || typeof J.event.handlers !== 'function' || !/^3\./.test(J.fn.jquery || '') || !/delegateCount/.test(String(J.event.handlers)) || !/needsContext/.test(String(J.event.handlers))) { say('酒馆的 jQuery 版本和预期不同，没有启用，什么都没改', 'warning'); return; }
  if (J.event.handlers.__fastclick) return;
  const orig = J.event.handlers, K = 30, S = new Map(), bad = [];
  // 每个选择器前 K 次同时用原方法核对，结果一致才信任快速方法；不一致的选择器永远走原方法
  const matchDoc = (sel, cur, root) => {
    let st = S.get(sel);
    if (!st) { st = { n: 0, ok: true, t: sel.trim() }; try { D.documentElement.matches(st.t); } catch (e) { st.ok = false; } S.set(sel, st); }
    if (!st.ok) return J.find(sel, root, null, [cur]).length;
    let fast; try { fast = cur.matches(st.t); } catch (e) { st.ok = false; return J.find(sel, root, null, [cur]).length; }
    if (st.n < K) { st.n++; const slow = !!J.find(sel, root, null, [cur]).length; if (slow !== fast) { st.ok = false; bad.push(st.t); return slow ? 1 : 0; } }
    return fast ? 1 : 0;
  };
  // 下面的流程照抄 jQuery 3.5.1 的 jQuery.event.handlers，只换了核对那一行
  const fast = function (event, handlers) {
    var i, handleObj, sel, matchedHandlers, matchedSelectors, ctxSets, handlerQueue = [], delegateCount = handlers.delegateCount, cur = event.target;
    if (delegateCount && cur.nodeType && !(event.type === 'click' && event.button >= 1)) {
      var isDoc = this.nodeType === 9 && this === D;
      for (; cur !== this; cur = cur.parentNode || this) {
        if (cur.nodeType === 1 && !(event.type === 'click' && cur.disabled === true)) {
          matchedHandlers = []; matchedSelectors = {};
          for (i = 0; i < delegateCount; i++) {
            handleObj = handlers[i]; sel = handleObj.selector + ' ';
            if (matchedSelectors[sel] === undefined) {
              if (handleObj.needsContext) { ctxSets = ctxSets || {}; matchedSelectors[sel] = (ctxSets[sel] || (ctxSets[sel] = J(sel, this))).index(cur) > -1; }
              else matchedSelectors[sel] = isDoc ? matchDoc(sel, cur, this) : J.find(sel, this, null, [cur]).length;
            }
            if (matchedSelectors[sel]) matchedHandlers.push(handleObj);
          }
          if (matchedHandlers.length) handlerQueue.push({ elem: cur, handlers: matchedHandlers });
        }
      }
    }
    cur = this;
    if (delegateCount < handlers.length) handlerQueue.push({ elem: cur, handlers: handlers.slice(delegateCount) });
    return handlerQueue;
  };
  fast.__fastclick = true;
  const restore = () => { if (J.event.handlers === fast) J.event.handlers = orig; };
  window.addEventListener('pagehide', restore);

  // 自测：在一个看不见的小点上模拟点击，量启用前后的处理耗时（不会点到任何按钮）
  const probeCost = async n => { const host = D.querySelector('#chat .mes:last-child .mes_text') || D.body, p = D.createElement('span'); p.style.cssText = 'display:inline-block;width:1px;height:1px;opacity:0'; host.append(p); const ts = [];
    try { for (let i = 0; i < n; i++) { await new Promise(r => W.requestAnimationFrame(r)); const t0 = performance.now(); for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) p.dispatchEvent(new (type.startsWith('pointer') ? W.PointerEvent : W.MouseEvent)(type, { bubbles: true, cancelable: true, view: W, clientX: 3, clientY: 3 })); ts.push(performance.now() - t0); await new Promise(r => setTimeout(r, 60)); } } finally { p.remove(); }
    return ts.sort((a, b) => a - b)[ts.length >> 1]; };
  (async () => {
    await new Promise(r => setTimeout(r, 3000));
    const before = await probeCost(12);
    J.event.handlers = fast;
    await probeCost(8);              // 让各选择器先过完核对期
    const after = await probeCost(12);
    W.__fastclick = { before, after, bad, selectors: S.size, restore };
    say(`已启用。一次点击的处理耗时：${before.toFixed(1)}ms → ${after.toFixed(1)}ms` + (bad.length ? `（${bad.length} 个选择器保持原方式）` : ''), 'success');
  })().catch(e => { restore(); say('出错，已恢复原样：' + e.message, 'error'); });
})();
