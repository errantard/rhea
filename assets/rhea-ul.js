/* 머리줄 금색 밑줄이 마우스를 따라감 (업체관리 · 일정 공용, PC만). 밑줄(.v-ul)은 각 화면의 vUl이 만듦 */
(function () {
    function move(item) {
        const h = document.querySelector('.v-head'), u = h && h.querySelector('.v-ul');
        const t = item || (h && (h.querySelector('.v-np.as.active') || h.querySelector('.v-np.on')));
        if (!u || !t || innerWidth <= 880) return;
        const r = t.getBoundingClientRect(), hr = h.getBoundingClientRect();
        if (!r.width) return;
        u.style.left = Math.round(r.left - hr.left + 14) + 'px';
        u.style.width = Math.round(r.width - 28) + 'px';
    }
    document.addEventListener('mouseover', e => {
        const el = e.target.closest ? e.target : null;
        if (!el) return;
        const item = el.closest('.v-head .v-np');
        if (item && !el.closest('.v-tools')) move(item);
        else if (!el.matches('.v-head, #modPcSlot, .v-mod')) move(null);   // 메뉴 사이 틈에선 그대로
    });
    document.documentElement.addEventListener('mouseleave', () => move(null));
})();
