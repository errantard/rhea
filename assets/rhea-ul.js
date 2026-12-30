/* 금색 줄이 마우스를 따라 미끄러짐 (PC만) — 머리줄 밑줄(.v-ul, 각 화면의 vUl이 만듦) */
(function () {
    const q = s => document.querySelector(s);
    function head(item) {
        const h = q('.v-head');
        if (!h || innerWidth <= 880) return;
        let u = h.querySelector('.v-ul');
        const t = item || h.querySelector('.v-np.as.active') || h.querySelector('.v-np.on');
        if (!t) { if (u) u.style.opacity = '0'; return; }   // 출장비: 선택된 메뉴가 없어 올렸을 때만 보임
        if (!u) {   // 출장비 화면은 밑줄을 만드는 곳이 없어 여기서 만듦
            if (!item) return;
            u = document.createElement('i'); u.className = 'v-ul';
            u.style.cssText = 'position:absolute;bottom:-1px;height:2px;background:#c9a468;pointer-events:none;z-index:3';
            h.style.position = 'relative'; h.appendChild(u);
            const r0 = item.getBoundingClientRect(), h0 = h.getBoundingClientRect();
            u.style.left = Math.round(r0.left - h0.left + 14) + 'px'; u.style.width = Math.round(r0.width - 28) + 'px';
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                requestAnimationFrame(() => { u.style.transition = 'left .5s cubic-bezier(.34,1.45,.5,1), width .5s cubic-bezier(.34,1.45,.5,1), opacity .2s'; });
        }
        u.style.opacity = '1';
        const r = t.getBoundingClientRect(), hr = h.getBoundingClientRect();
        if (!r.width) return;
        u.style.left = Math.round(r.left - hr.left + 14) + 'px';
        u.style.width = Math.round(r.width - 28) + 'px';
    }
    document.addEventListener('mouseover', e => {
        const el = e.target.closest ? e.target : null;
        if (!el) return;
        const np = el.closest('.v-head .v-np');
        if (np && !el.closest('.v-tools')) head(np);
        else if (!el.matches('.v-head, #modPcSlot, .v-mod')) head(null);   // 메뉴 사이 틈에선 그대로
    });
    document.documentElement.addEventListener('mouseleave', () => { head(null); });
})();
