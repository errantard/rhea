/* 머리줄 오른쪽(데이터 · 로그아웃 · 이름표) — 일정 · 출장비 화면용. 업체관리(dashboard.html)와 같은 모양 · 같은 자리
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

    window.RheaTools = {
        init(sb, user) {
            email = (user.email || '').toLowerCase();
            name = (user.user_metadata && user.user_metadata.nickname) || email;
            if (window.RheaRPG) { RheaRPG.load(user); RheaRPG.ensureDefs(); }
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
