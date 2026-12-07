/* ═══════════════════════════════════════════════════════════════
   RheaOps 폰 뒤로가기 (v299)
   - 창(상세·시트·메뉴…)이 열리면 폰 "뒤로" 기록을 하나 쌓음 → 뒤로 = 맨 위 창만 닫기
   - 창을 X로 닫으면 쌓아둔 기록도 조용히 지움
   - 앱으로 설치해서 열었을 때(standalone) 첫 화면에서 뒤로 → "한 번 더 누르면 닫혀요" (2초 안에 한 번 더 = 종료)
   - 폰(≤880px)에서만 켬. 쓰는 쪽: RheaBack.init({ layers: [{ open: () => bool, close: () => {} }, …] })
     layers 순서 = 아래 → 위 (뒤에 적은 게 위에 뜨는 창)
   ═══════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    let layers = [], depth = 0, ignore = 0, raf = 0, guardMissing = false, armed = 0, timer = 0, on = false;

    const safe = (f) => { try { return !!f(); } catch (e) { return false; } };
    const openCount = () => layers.reduce((n, L) => n + (safe(L.open) ? 1 : 0), 0);
    function topLayer() { for (let i = layers.length - 1; i >= 0; i--) if (safe(layers[i].open)) return layers[i]; return null; }

    function toast(msg) {
        let t = document.getElementById('rbToast');
        if (!t) {
            t = document.createElement('div'); t.id = 'rbToast';
            t.style.cssText = 'position:fixed;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99999;background:rgba(10,23,41,.92);color:#fff;font:700 14.5px/1.3 "Pretendard","Malgun Gothic",sans-serif;padding:10px 16px;border-radius:20px;box-shadow:0 4px 14px rgba(0,0,0,.3);pointer-events:none;transition:opacity .2s;white-space:nowrap';
            document.body.appendChild(t);
        }
        t.textContent = msg; t.style.opacity = '1';
        clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.opacity = '0'; }, 1900);
    }

    function sync() {
        raf = 0;
        const n = openCount();
        if (n > depth) {
            if (guardMissing) { history.pushState({ rb: 'g' }, ''); guardMissing = false; clearTimeout(timer); }
            for (let i = depth; i < n; i++) history.pushState({ rb: 'l' }, '');
            depth = n;
        } else if (n < depth) {             // X 버튼 등으로 닫힘 → 쌓아둔 기록 지우기
            const k = depth - n; depth = n; ignore++;
            history.go(-k);
        }
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(sync); };

    function onPop() {
        if (ignore > 0) { ignore--; return; }
        if (depth > 0) {                     // 뒤로 = 맨 위 창 닫기
            depth--;
            const L = topLayer(); if (L) L.close();
            later();                         // 닫기를 취소한 경우(게임 확인창 등) 다시 쌓음
            return;
        }
        if (!guardMissing && isApp()) {       // 첫 화면: 한 번 더 누르면 종료
            guardMissing = true; armed = Date.now();
            const back = document.referrer && document.referrer.indexOf(location.origin) === 0;
            toast(back ? '한 번 더 누르면 이전 화면으로 가요' : '한 번 더 누르면 닫혀요');
            clearTimeout(timer);
            timer = setTimeout(() => { if (guardMissing && depth === 0) { history.pushState({ rb: 'g' }, ''); guardMissing = false; } }, 2000);
        }
    }
    const isApp = () => !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone === true;

    function init(o) {
        if (on) { layers = o.layers || layers; return; }
        if (window.innerWidth > (o.maxWidth || 880)) return;
        on = true; layers = o.layers || [];
        if (isApp()) history.pushState({ rb: 'g' }, '');
        window.addEventListener('popstate', onPop);
        new MutationObserver(later).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden', 'open'] });
        new MutationObserver(later).observe(document.body, { childList: true });
        later();
    }
    window.RheaBack = { init, sync: later, _st: () => ({ depth, ignore, guardMissing, len: history.length }) };
})();
