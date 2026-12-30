/* 금색 줄이 마우스를 따라 미끄러짐 (PC만) — 머리줄 밑줄(.v-ul, 각 화면의 vUl이 만듦) + 왼쪽 메뉴 오른쪽 세로줄(.v-rl) */
(function () {
    const q = s => document.querySelector(s);
    const RAIL = 'nav.v-rail:not(#mRail)';   // #mRail = 폰 서랍 메뉴
    function head(item) {
        const h = q('.v-head'), u = h && h.querySelector('.v-ul');
        const t = item || (h && (h.querySelector('.v-np.as.active') || h.querySelector('.v-np.on')));
        if (!u || !t || innerWidth <= 880) return;
        const r = t.getBoundingClientRect(), hr = h.getBoundingClientRect();
        if (!r.width) return;
        u.style.left = Math.round(r.left - hr.left + 14) + 'px';
        u.style.width = Math.round(r.width - 28) + 'px';
    }
    function rail(item) {
        const v = q(RAIL);
        if (!v || innerWidth <= 880) return;
        watch(v);
        let u = v.querySelector('.v-rl');
        const t = item || v.querySelector('.v-ri.on'), r = t && t.getBoundingClientRect();
        if (!r || !r.height) { if (u) u.style.opacity = '0'; return; }
        if (!u) {
            u = document.createElement('i'); u.className = 'v-rl';
            u.style.cssText = 'position:absolute;right:-1px;width:2px;background:#c9a468;pointer-events:none';
            u.style.top = (r.top - v.getBoundingClientRect().top + 8) + 'px'; u.style.height = (r.height - 16) + 'px';
            v.appendChild(u);
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                requestAnimationFrame(() => { u.style.transition = 'top .5s cubic-bezier(.34,1.45,.5,1), height .5s cubic-bezier(.34,1.45,.5,1), opacity .2s'; });
        }
        u.style.opacity = '1';
        u.style.top = Math.round(r.top - v.getBoundingClientRect().top + 8) + 'px';
        u.style.height = Math.round(r.height - 16) + 'px';
    }
    document.addEventListener('mouseover', e => {
        const el = e.target.closest ? e.target : null;
        if (!el) return;
        const np = el.closest('.v-head .v-np');
        if (np && !el.closest('.v-tools')) head(np);
        else if (!el.matches('.v-head, #modPcSlot, .v-mod')) head(null);   // 메뉴 사이 틈에선 그대로
        const ri = el.closest('nav.v-rail:not(#mRail) .v-ri');
        if (ri) rail(ri);
        else if (!el.matches(RAIL + ', #modRailSlot')) rail(null);
    });
    document.documentElement.addEventListener('mouseleave', () => { head(null); rail(null); });
    // 선택이 바뀌거나 메뉴가 늦게 그려지면 세로줄을 다시 맞춤
    function watch(v) {
        if (v.dataset.rl) return;
        v.dataset.rl = '1';
        new MutationObserver(() => { if (!v.matches(':hover')) rail(null); }).observe(v, { subtree: true, childList: true, attributeFilter: ['class'] });
    }
    // 일정·출장비의 왼쪽 메뉴는 로그인 확인 뒤에 그려짐 → 생길 때까지 잠깐 기다림
    addEventListener('load', () => { let n = 0; const t = setInterval(() => { if (q(RAIL) || ++n > 40) { clearInterval(t); rail(null); } }, 250); });
    addEventListener('resize', () => rail(null));
})();
