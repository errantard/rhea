/* 머리줄 오른쪽(데이터 · 로그아웃 · 이름표)과 폰 왼쪽 메뉴 — 일정 · 출장비 화면용. 업체관리(dashboard.html)와 같은 모양 · 같은 자리
   데이터 · 이름표는 업체관리로 넘어가 거기서 열림(#data · #armory). 이름표 그림은 rpg/ 모듈(rpg-data.js · rpg-core.js)을 같이 씀 */
(function () {
    const ADMIN = ['rv@rv.com'], GUEST = ['guest@guest.com'];
    let email = '', name = '';
    const admin = () => ADMIN.includes(email), guest = () => GUEST.includes(email);
    window.isAdminUser = admin; window.isGuestUser = guest;   // rpg-core 가 부르는 이름
    const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const ic = (cls, path) => `<span class="v-pi"><svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${path}</svg></span>`;
    const DATA = ic('ic-data', '<ellipse class="top" cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>');
    const DOOR = ic('ic-door', '<path d="M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h7"/><path class="arrow" d="M10 12h10M17 8.5l3.5 3.5-3.5 3.5"/>');

    const R_HOME = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>';
    const R_OFFICE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/></svg>';
    const R_SCH = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/></svg>';
    const R_PT = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 13a3 3 0 1 0-6 0"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><circle cx="12" cy="8" r="2"/></svg>';
    const R_AS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/></svg>';
    const R_TRIP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>';
    const R_GRP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg>';

    // 폰: 방패 로고 → 왼쪽 메뉴 (업체관리의 #vRail 과 같은 칸 · 같은 순서)
    function drawer(dash) {
        const here = location.pathname.includes('/trip/') ? 'trip' : 'schedule';
        const it = (id, href, title, icon) => `<a class="v-ri${id === here ? ' on' : ''}" href="${href}" data-id="${id}" title="${title}" aria-label="${title}">${icon}</a>`;
        const box = document.createElement('div');
        box.innerHTML = `<nav class="v-rail" id="mRail" aria-label="바로가기">${it('home', dash, '처음 화면', R_HOME)}${it('office', dash, '업체관리', R_OFFICE)}${it('schedule', '../schedule/', '일정관리', R_SCH)}`
            + `${it('pt', dash + '#partners', '거래처 수첩', R_PT)}${it('as', dash + '#as', 'AS 요청 모아보기', R_AS)}${admin() ? it('trip', '../trip/', '출장비 (지방 출장비 정산)', R_TRIP) : ''}`
            + `<div class="v-fill"></div>${it('grp', dash + '#groups', '그룹 설정 · 숨김 · 순서', R_GRP)}</nav><div class="m-scrim" id="mRailScrim"></div>`;
        const rail = box.firstElementChild, scrim = box.lastElementChild;
        document.body.append(rail, scrim);
        const open = (o) => { rail.classList.toggle('m-open', o); scrim.classList.toggle('on', o); };
        scrim.addEventListener('click', () => open(false));
        rail.addEventListener('click', (e) => { const a = e.target.closest('.v-ri'); if (!a) return; if (a.dataset.id === here) e.preventDefault(); open(false); });
        window.addEventListener('pageshow', () => open(false));
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.mh-brand, .v-head .v-brand') || !window.matchMedia('(max-width:880px)').matches) return;
            e.preventDefault(); open(true);
        });
    }

    window.RheaTools = {
        init(sb, user, dash) {
            email = (user.email || '').toLowerCase();
            name = (user.user_metadata && user.user_metadata.nickname) || email;
            if (window.RheaRPG) { RheaRPG.load(user); RheaRPG.ensureDefs(); }
            drawer(dash);
            document.addEventListener('click', async (e) => {
                if (!e.target.closest('[data-rhea="logout"]') || !confirm('로그아웃 하시겠습니까?')) return;
                await sb.auth.signOut();
                location.replace('../index.html');
            });
        },
        html(dash) {
            const R = window.RheaRPG;
            const nm = guest() ? '이방인' : name;
            const role = guest() ? '방랑자' : admin() ? '마스터' + (R ? ` · Lv.${R.level()}` : '') : (R ? R.roleText() : '모험가');
            return `<div class="v-tools">${guest() ? '' : `<a class="v-np" href="${dash}#data" title="데이터 · 내려받기 / 올리기 / 백업">${DATA}<span class="v-lb">데이터</span></a>`}`
                + `<button type="button" class="v-np sq" data-rhea="logout" title="로그아웃" aria-label="로그아웃">${DOOR}</button><span class="v-vl"></span>`
                + `<a class="user-profile" href="${dash}#armory" title="내 정보 · 무기고">${R ? R.badgeIcon() : ''}<span class="up-nm">${esc(nm)}</span><span class="up-role">${role}</span></a></div>`;
        }
    };
})();
