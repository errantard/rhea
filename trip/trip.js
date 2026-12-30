/* v418 출장비 — 일정관리에서 "완료"한 일정으로 지방 출장비를 계산 (관리자 전용)
   저장: app_settings.dashboard_settings.trip (읽고→합치고→쓰기) */
(function () {
    'use strict';
    const SUPABASE_URL = 'https://ioqxulvuasjsabcvikug.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_ZDDxH_TUePOMfhVZCGY1pw_1mgtfK9G';
    const ADMIN = ['rv@rv.com'];
    const DASH = '../dashboard.html';
    const RATE = [0, 10000, 20000], ZN = ['수도권', '1권역', '2권역'];
    const SKIP = '자동넘김';
    const SI_SHORT = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북', 강원도: '강원', 강원특별자치도: '강원', 제주도: '제주', 제주특별자치도: '제주', 세종특별자치시: '세종' };
    const SI_ORDER = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '전남', '광주', '경북', '대구', '경남', '부산', '울산', '제주'];
    const METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종']);
    const Z0 = new Set(['서울', '경기', '인천']);
    const Z2SI = new Set(['경남', '부산', '울산', '전남', '광주', '제주']);
    const Z2CITY = { 경북: ['포항시', '경주시', '울릉군'], 전북: ['남원시', '정읍시', '순창군', '고창군'] };
    const $ = s => document.querySelector(s);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = n => Number(n || 0).toLocaleString('ko-KR');
    const pad = n => String(n).padStart(2, '0');
    const WD = ['일', '월', '화', '수', '목', '금', '토'];

    let sb, me = { email: '', name: '' };
    let trip = { days: {}, extra: [], name: '김대환' };
    let ym = new Date(); ym = new Date(ym.getFullYear(), ym.getMonth(), 1);
    let filt = 'all', selDay = null;
    const PHONE = window.matchMedia('(max-width:880px)'); // 폰은 짙은 띠 모양, PC는 업체관리·일정관리 틀
    const comps = new Map(), parts = new Map();
    let items = [];
    const REG = new Set(window.KREG || []); // 시도·시군 이름 (../schedule/regions.js)

    function shortSi(s, g) { s = String(s || '').trim(); if (s.startsWith('전남광주')) return /^\S*구(\s|$)/.test(String(g || '').trim()) ? '광주' : '전남'; return SI_SHORT[s] || s.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '').trim(); }
    function toast(msg, err) { const t = $('#scToast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), err ? 3200 : 1800); }

    /* ───── 권역 판정 ───── */
    function zoneOf(k) {
        const si = k.split(' ')[0], city = k.split(' ')[1] || '';
        if (Z0.has(si)) return 0;
        if (Z2SI.has(si)) return 2;
        if (Z2CITY[si] && Z2CITY[si].includes(city)) return 2;
        return 1;
    }
    function mk(si, g) {
        si = shortSi(si, g); if (!si) return null;
        if (METRO.has(si)) return si;
        g = String(g || '').trim().split(/\s+/)[0]; if (!g) return null;
        const m = g.match(/^(.+시)(.+구)$/); if (m) g = m[1];
        const k = si + ' ' + g;
        return REG.has(k) ? k : null;
    }
    function addrKey(addr) {
        const w = String(addr || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return null;
        let k = mk(w[0], w[1]); if (k) return k;
        for (const x of w) { const y = x.replace(/(.+시)(.+구)$/, '$1'); const f = [...REG].filter(q => q.split(' ')[1] === y); if (f.length === 1) return f[0]; }
        for (let i = 0; i < w.length; i++) { const s = shortSi(w[i], w[i + 1]); if (METRO.has(s)) return s; }
        return null;
    }
    function infoOf(it) {
        if (it.target === 'company') {
            const c = comps.get(String(it.ref_id));
            if (c) return { name: c.place_name || it.title || '(이름 없음)', key: mk(c.region_si, c.region_gu) || addrKey(c.install_address), addr: c.install_address || [c.region_si, c.region_gu].filter(Boolean).join(' ') };
        } else if (it.target === 'partner') {
            const p = parts.get(String(it.ref_id));
            if (p) return { name: p.name, key: addrKey(p.address), addr: p.address || '' };
        }
        return { name: it.title || '(제목 없음)', key: addrKey(it.note), addr: '' };
    }
    const keyLabel = k => k ? (k.indexOf(' ') > 0 ? k.split(' ')[1] : k) : '지역 미확인';

    /* ───── 월 데이터 → 날짜별 묶음 ───── */
    function monthKey() { return ym.getFullYear() + '-' + pad(ym.getMonth() + 1); }
    function buildDays() {
        const mkey = monthKey(), map = new Map();
        const put = (date, o) => { if (!map.has(date)) map.set(date, []); map.get(date).push(o); };
        const seq = [...items].sort((a, b) => (a.ord - b.ord) || String(a.created_at).localeCompare(String(b.created_at))), gi = {};
        seq.forEach(it => { const k = it.day + '|' + (it.grp || ''); if (!(k in gi)) gi[k] = Object.keys(gi).length; });
        seq.sort((a, b) => gi[a.day + '|' + (a.grp || '')] - gi[b.day + '|' + (b.grp || '')]);
        seq.forEach(it => {
            if (!it.day || it.day.slice(0, 7) !== mkey) return;
            const i = infoOf(it);
            put(it.day, { name: i.name, key: i.key, addr: i.addr, time: it.time || '', work: it.kind || '', z: i.key ? zoneOf(i.key) : null });
        });
        trip.extra.forEach(e => {
            if (e.date.slice(0, 7) !== mkey) return;
            const k = addrKey(e.addr);
            put(e.date, { name: e.place, key: k, addr: e.addr, work: e.work || '', z: k ? zoneOf(k) : null, xid: e.id });
        });
        return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, its]) => {
            const d = trip.days[date] || {};
            const known = its.filter(x => x.z != null).map(x => x.z);
            const auto = known.length ? Math.max(...known) : null;
            const z = d.z != null ? d.z : auto;
            const amt = d.amt != null ? d.amt : (z == null ? 0 : RATE[z]);
            const inc = d.inc != null ? d.inc : (z != null && z > 0);
            return { date, its, d, auto, z, amt, inc, unk: its.some(x => x.z == null), st: d.st || '대기', note: d.note || '' };
        });
    }
    const dayLabel = date => { const [y, m, d] = date.split('-').map(Number); return `${m}월 ${d}일 (${WD[new Date(y, m - 1, d).getDay()]})`; };
    const dtLabel = date => { const [y, m, dd] = date.split('-').map(Number); return `${pad(m)}/${pad(dd)}<i>${WD[new Date(y, m - 1, dd).getDay()]}</i>`; };
    const zbHtml = z => z == null ? '<span class="zb zn">지역 미확인</span>' : `<span class="zb z${z}">${ZN[z]}</span>`;
    function placeOf(r) { const n = r.its[0].name; return r.its.length > 1 ? `${n} 외 ${r.its.length - 1}곳` : n; }
    // 지역을 읽은 곳은 지역 이름, 못 읽은 곳은 그 곳 이름을 다른 색으로
    function regionsHtml(r) {
        const known = [...new Set(r.its.filter(x => x.key).map(x => keyLabel(x.key)))].map(n => `<span>${esc(n)}</span>`);
        const unknown = [...new Set(r.its.filter(x => !x.key).map(x => x.name))].map(n => `<span class="tp-unk" title="지역을 못 읽었어">${esc(n)}</span>`);
        return known.concat(unknown).join(' · ') || '–';
    }
    // 못 읽은 곳이 있어 금액이 덜 잡혔을 수 있는 날 (2권역이거나 직접 고른 날은 제외)
    const needChk = r => r.unk && r.d.z == null && r.z !== 2;
    const regionsOf = r => [...new Set(r.its.map(x => keyLabel(x.key)))].join(' · ');

    /* ───── 저장 ───── */
    async function saveTrip() {
        const el = $('#scSync'); if (el) el.textContent = '☁ 저장 중…';
        try {
            const r = await sb.from('app_settings').select('dashboard_settings').eq('id', 1).single();
            if (r.error) throw r.error;
            const cur = (r.data && r.data.dashboard_settings) || {};
            const { error } = await sb.from('app_settings').update({ dashboard_settings: Object.assign({}, cur, { trip }) }).eq('id', 1);
            if (error) throw error;
            if (el) el.textContent = '☁ 저장됨';
        } catch (e) { console.error(e); if (el) el.textContent = '⚠ 저장 실패'; toast('저장 실패: ' + (e.message || e), true); }
    }
    async function loadTrip() {
        const r = await sb.from('app_settings').select('dashboard_settings').eq('id', 1).single();
        const t = r.data && r.data.dashboard_settings && r.data.dashboard_settings.trip;
        if (t) trip = Object.assign({ days: {}, extra: [], name: '김대환' }, t);
    }
    async function loadMonth() {
        const from = monthKey() + '-01', to = monthKey() + '-31';
        const r = await sb.from('sch_items').select('id,day,time,status,kind,target,ref_id,title,note,grp,ord,created_at').eq('status', '완료').gte('day', from).lte('day', to);
        if (r.error) throw r.error;
        items = (r.data || []).filter(x => x.note !== SKIP);
    }
    async function loadRefs() {
        const [a, b] = await Promise.all([
            sb.from('companies').select('id,place_name,region_si,region_gu,install_address,status'),
            sb.from('partners').select('id,name,address')
        ]);
        (a.data || []).forEach(c => comps.set(String(c.id), c)); (b.data || []).forEach(p => parts.set(String(p.id), p));
    }

    /* ───── 화면 ───── */
    const svg = i => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i}</svg>`;
    const IC = {
        grid: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
        bld: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
        cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
        book: '<path d="M15 13a3 3 0 1 0-6 0"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><circle cx="12" cy="8" r="2"/>',
        wr: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>',
        db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
        gear: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
        prev: '<path d="M15 18l-6-6 6-6"/>',
        next: '<path d="M9 18l6-6-6-6"/>',
        re: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
        print: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
    };
    // 폰 머리줄 오른쪽: 업체관리 폰과 같은 AS · 일정 · 거래처 · 사용자
    function thNav(asN) {
        const nav = (href, label, d, extra = '') => `<a class="th-nav" href="${href}">${svg(d)}<span>${label}</span>${extra}</a>`;
        return `<nav class="th-navs">${nav(DASH + '#as', 'AS', '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/>', asN ? `<i>${asN}</i>` : '')}
            ${nav('../schedule/', '일정', '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>')}
            ${nav(DASH + '#partners', '거래처', '<rect x="4" y="3" width="14" height="18" rx="2"/><circle cx="11" cy="9.5" r="2.2"/><path d="M7.5 16.5c.6-2 2-3 3.5-3s2.9 1 3.5 3M18 7h2M18 12h2M18 17h2"/>')}
            <a class="th-me" href="${DASH}#armory" aria-label="내 정보 · 무기고">${window.RheaRPG ? RheaRPG.badgeIcon() : ''}</a></nav>`;
    }
    function frame(inner) {
        const asN = [...comps.values()].filter(c => c.status === '요청').length;
        return `<div class="v-top">
        <nav class="v-rail" aria-label="바로가기">
            <a class="v-ri" href="${DASH}" title="처음 화면">${svg(IC.grid)}</a>
            <a class="v-ri" href="${DASH}" title="업체관리">${svg(IC.bld)}</a>
            <a class="v-ri" href="../schedule/" title="일정관리">${svg(IC.cal)}</a>
            <a class="v-ri" href="${DASH}#partners" title="거래처 수첩">${svg(IC.book)}</a>
            <a class="v-ri" href="${DASH}" title="AS 요청 (업체관리에서 모아보기)">${svg(IC.wr)}</a>
            <span class="v-ri on" title="출장비">${svg(IC.db)}</span>
            <div class="v-fill"></div>
            <a class="v-ri" href="${DASH}" title="설정 (업체관리에서)">${svg(IC.gear)}</a>
        </nav>
        ${PHONE.matches ? `<header class="th-top"><a class="mh-brand" href="${DASH}" aria-label="메뉴"><img src="../assets/logo-shield.png?v=491" alt=""><span><small>RHEAVISION</small><strong>출장비</strong></span></a>${thNav(asN)}</header>` : `<header class="v-head">
            <a class="v-brand" href="${DASH}" title="업체관리로"><span class="v-emb"><img class="v-logo" src="../assets/logo-shield.png?v=491" alt=""><span class="v-sheen"></span></span><span class="v-wm"><b>RHEAVISION</b><i>COMMAND LEDGER</i></span></a>
            <a class="v-np" href="${DASH}"><span class="v-pi"><svg class="ic ic-building" viewBox="0 0 24 24" aria-hidden="true"><path class="ic-f" d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4zm11-9h3a2 2 0 0 1 2 2v7h-5v-9z"/><path d="M3 20h18M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14M15 11h3a2 2 0 0 1 2 2v7"/><path d="M8 8h2M8 12h2M8 16h2M17 15h1"/></svg></span><span class="v-lb">업체관리</span></a>
            <a class="v-np" href="../schedule/"><span class="v-pi"><svg class="ic ic-calendar" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="3" y="5" width="18" height="16" rx="2.5"/><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18"/><path class="rings" d="M8 3v4M16 3v4"/><circle cx="15" cy="15" r="1.4"/></svg></span><span class="v-lb">일정관리</span></a>
            <a class="v-np" href="${DASH}#partners"><span class="v-pi"><svg class="ic ic-directory" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="4" y="3" width="14" height="18" rx="2"/><rect x="4" y="3" width="14" height="18" rx="2"/><circle cx="11" cy="9.5" r="2.2"/><path d="M7.5 16.5c.6-2 2-3 3.5-3s2.9 1 3.5 3"/><path d="M18 7h2M18 12h2M18 17h2"/></svg></span><span class="v-lb">거래처</span></a>
            <a class="v-np as${asN ? '' : ' is-empty'}" href="${DASH}" title="AS 요청 업체 (업체관리에서 모아보기)"><span class="v-pi"><svg class="ic ic-wrench" viewBox="0 0 24 24" aria-hidden="true"><g class="body"><path class="ic-f" d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/><path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/></g></svg></span><span class="v-lb">AS 요청</span>${asN ? `<span class="v-bdg">${asN}</span>` : ''}</a>
            <div class="v-sp"></div>
            <span class="sc-sync" id="scSync">☁ 저장됨</span>
            ${RheaTools.html(DASH)}
        </header>`}
        ${inner}
        </div>`;
    }
    const FILTERS = [['all', '전체'], ['1', '1권역'], ['2', '2권역'], ['x', '수도권 제외']];
    const inFilter = (r, f) => f === 'all' || (f === 'x' ? r.z !== 0 : r.z === Number(f));
    const monthName = () => `${ym.getFullYear()}년 ${ym.getMonth() + 1}월`;
    const SCROLLS = ['.tp-scroll', '.tp-side', '.tp-dcol']; // PC는 칸마다 따로 스크롤
    function render() {
        const rows = buildDays(), inc = rows.filter(r => r.inc);
        if (!rows.find(r => r.date === selDay)) selDay = (rows.find(r => r.inc) || rows[0] || {}).date || null;
        const v = {
            rows, inc, total: inc.reduce((s, r) => s + r.amt, 0),
            n1: inc.filter(r => r.z === 1).length, n2: inc.filter(r => r.z === 2).length,
            unk: rows.filter(needChk).length, sel: rows.find(r => r.date === selDay)
        };
        const tops = SCROLLS.map(s => ($(s) || {}).scrollTop || 0); // 다시 그려도 보던 자리 그대로
        mapKeep();
        $('#tpApp').innerHTML = PHONE.matches ? frame(bandHtml(v)) + phoneHtml(v) : frame('') + pcHtml(v);
        $('#tpMapSlot').replaceWith(mapNode());
        SCROLLS.forEach((s, i) => { const el = $(s); if (el) el.scrollTop = tops[i]; });
    }

    // 목록 표 · 아래 합계 · 요약표 (PC·폰 같이 씀)
    function tableHtml(rows) {
        const list = rows.filter(r => inFilter(r, filt));
        const body = list.length ? list.map(r => `<tr data-a="sel" data-d="${r.date}"${r.z ? ` data-z="${r.z}"` : ''} class="${r.date === selDay ? 'sel' : ''}${r.inc && r.amt ? '' : ' off'}">
            <td style="width:34px;text-align:center" data-stop="1"><input type="checkbox" data-a="inc" data-d="${r.date}" ${r.inc ? 'checked' : ''}></td>
            <td class="dt">${dtLabel(r.date)}</td>
            <td class="pl"><b>${esc(placeOf(r))}</b><small>${esc([...new Set(r.its.map(x => x.work).filter(Boolean))].join(', ') || '-')}</small></td>
            <td class="rg">${regionsHtml(r)}</td>
            <td style="text-align:center"><span class="zw">${zbHtml(r.z)}${r.z != null && needChk(r) ? '<i class="zdot" title="지역을 못 읽은 곳이 있어"></i>' : ''}</span></td>
            <td class="amt">${fmt(r.amt)}원</td>
            <td style="text-align:center">${r.amt || r.st === '보고완료' ? `<span class="st ${r.st === '보고완료' ? 'd' : 'w'}">${r.st}</span>` : '–'}</td></tr>`).join('')
            : `<tr><td colspan="7" class="tp-empty">이 달에 완료한 일정이 없어. 일정관리에서 ‘완료’를 누르거나 ‘+ 수동 추가’로 넣어줘.</td></tr>`;
        return `<table class="tp-t"><thead><tr><th></th><th>출장일</th><th>방문처</th><th>지역</th><th style="text-align:center">권역</th><th style="text-align:right">금액</th><th style="text-align:center">상태</th></tr></thead><tbody>${body}</tbody></table>`;
    }
    const footHtml = v => `<div class="tp-foot"><span>총 ${v.rows.length}일 중 ${v.inc.length}일 청구 · 합계 ${fmt(v.total)}원</span><span>* 같은 날 여러 곳을 가도 하루 1건, 가장 먼 권역 기준이야. 완료한 일정만 세.</span></div>`;
    const refCard = () => `<div class="tp-card tp-refc"><div class="tp-ch"><h3 style="font-size:14px">권역 기준 요약표</h3></div><div class="tp-ref">${refHtml()}</div></div>`;

    // 폰: 짙은 띠 + 세로로 쌓기
    function bandHtml(v) {
        const nb = (n, k, tip) => `<button class="th-arr" data-a="mo" data-n="${n}" aria-label="${tip}">${k}</button>`;
        return `<div class="th-band">${nb(-1, '‹', '지난달')}<div class="th-mo"><b>${monthName()}</b><small>매월 말일 보고 · 익월 15일 수령</small></div>${nb(1, '›', '다음 달')}</div>
        <section class="th-sum">
            <div class="th-kpi">
                <div><small>출장일</small><b>${v.inc.length}<u>일</u></b></div>
                <div><small>1권역 · 2권역</small><b>${v.n1}<u>·</u>${v.n2}</b></div>
                <div class="tot"><small>이달 청구 금액</small><b>${fmt(v.total)}<u>원</u></b></div>
            </div>
            <div class="th-act">
                <button data-a="reload" title="일정관리에서 다시 불러오기">↻ 일정 불러오기</button>
                <button class="main" data-a="rep">A4 보고서</button>
                <button data-a="mmap">${$('#tpApp').classList.contains('mmap') ? '지도 닫기' : '기준 지도'}</button>
            </div>
        </section>`;
    }
    function phoneHtml(v) {
        return `<main class="tp-main cal">
        <div class="tp-mmap"><div id="tpMapSlot"></div>${refCard()}</div>
        <div style="display:grid;gap:18px">
            <div class="tp-card">
                <div class="tp-ch"><h3>출장 내역 상세</h3>
                    <div class="tp-flt">${FILTERS.map(([k, l]) => `<button class="${filt === k ? 'on' : ''}" data-a="flt" data-f="${k}">${l}</button>`).join('')}</div>
                    <span class="zb zn hd">지역 미확인&nbsp;<b${v.unk ? ' class="rd"' : ''}>${v.unk}</b></span>
                    <span class="sp"></span><button class="tp-btn gold" data-a="addm">+ 수동 추가</button></div>
                ${tableHtml(v.rows)}
                ${footHtml(v)}
            </div>
        </div>
        <div class="tp-dcol">
            <div class="tp-card"><div class="tp-dk"><h3>출장 상세${v.sel ? `<small>${dayLabel(v.sel.date)}</small>` : ''}</h3>${v.sel ? zbHtml(v.sel.z) : ''}</div>${detailHtml(v.sel)}</div>
        </div></main>`;
    }

    // PC: 왼쪽 지도 · 라벨 탭 + 현황 칩 + 흰 카드 · 오른쪽 상세 (누르면 나오는 정보)
    function pcHtml(v) {
        const tabs = FILTERS.map(([k, l]) => `<button class="tp-tb${filt === k ? ' on' : ''}" data-a="flt" data-f="${k}">${l}${filt === k ? `<b>${v.rows.filter(r => inFilter(r, k)).length}</b>` : ''}</button>`).join('');
        const nb = (a, ic, label, cls = '', tip = '') => `<button class="nb${cls}" data-a="${a}"${tip ? ` title="${tip}"` : ''}>${svg(IC[ic])}${label}</button>`;
        const arrow = (n, ic, tip) => `<button class="nb ar" data-a="mo" data-n="${n}" title="${tip}">${svg(IC[ic])}</button>`;
        return `<main class="tp-main pc">
        <aside class="tp-side"><div id="tpMapSlot"></div>${refCard()}</aside>
        <div class="tp-tabrow">
            <div class="tp-tabs">${tabs}</div>
            <div class="tp-sum"><em>출장비 현황</em><span>청구<b>${v.inc.length}일</b></span><span class="pz">1권역<b>${v.n1}</b></span><span class="pz">2권역<b>${v.n2}</b></span><span>지역 미확인<b${v.unk ? ' class="warn"' : ''}>${v.unk}</b></span><span class="amt">청구 금액<b>${fmt(v.total)}원</b></span></div>
        </div>
        <section class="tp-card tp-board">
            <div class="tp-tool">
                ${arrow(-1, 'prev', '지난달')}<b class="tp-mo">${monthName()}</b>${arrow(1, 'next', '다음 달')}
                <span class="tp-note">매월 말일 보고 · 익월 15일 수령</span><span class="sp"></span>
                ${nb('reload', 're', '일정 불러오기', '', '일정관리에서 다시 불러오기')}${nb('rep', 'print', 'A4 보고서 출력')}${nb('addm', 'plus', '수동 추가', ' go')}
            </div>
            <div class="tp-scroll">${tableHtml(v.rows)}</div>
            ${footHtml(v)}
        </section>
        <div class="tp-dcol"><div class="tp-card">
            <div class="tp-hero"><h3>출장 상세${v.sel ? zbHtml(v.sel.z) : ''}</h3>${v.sel ? `<p>${dayLabel(v.sel.date)} · ${v.sel.its.length}곳</p>` : ''}</div>
            ${detailHtml(v.sel)}
        </div></div></main>`;
    }
    // 그날 들른 곳: 업체관리 '이력'처럼 점·선 타임라인 (점 색 = 권역)
    function stopHtml(x) {
        const meta = (x.time ? `<b>${esc(x.time)}</b>` : '') + (x.work ? `<span>${esc(x.work)}</span>` : '') + (x.xid ? '<span>수동 추가</span>' : '');
        const where = x.z == null ? '<em>지역을 못 찾았어 — 아래에서 권역을 골라줘</em>' : `${esc(keyLabel(x.key))} · ${ZN[x.z]}`;
        return `<li class="${x.z == null ? 'zq' : 'z' + x.z}">${meta ? `<div class="m">${meta}</div>` : ''}<div class="n">${esc(x.name)}</div>
            <div class="r">${where}${x.addr ? `<span>${esc(x.addr)}</span>` : ''}</div>${x.xid ? `<button data-a="xdel" data-x="${x.xid}">이 항목 삭제</button>` : ''}</li>`;
    }
    function detailHtml(r) {
        if (!r) return '<div class="tp-empty">목록에서 날짜를 골라줘.</div>';
        const sel = (v, l) => `<option value="${v}" ${(r.d.z == null ? 'a' : String(r.d.z)) === String(v) ? 'selected' : ''}>${l}</option>`;
        return `<div class="tp-dp">
            <ol class="tp-tl">${r.its.map(stopHtml).join('')}</ol>
            <div class="tp-set">
                <div class="tp-g2">
                    <div><label class="tp-lb">권역</label><select class="tp-sel" data-a="zset" data-d="${r.date}">${sel('a', '자동' + (r.auto == null ? '' : ' (' + ZN[r.auto] + ')'))}${sel(0, '수도권')}${sel(1, '1권역')}${sel(2, '2권역')}</select></div>
                    <div><label class="tp-lb">지급 금액 (비우면 자동)</label><input class="tp-in" type="number" step="1000" min="0" data-a="aset" data-d="${r.date}" value="${r.d.amt != null ? r.d.amt : ''}" placeholder="${r.z == null ? 0 : RATE[r.z]}"></div>
                </div>
                <div><label class="tp-lb">정산 상태</label><button class="tp-btn ${r.st === '보고완료' ? 'ok' : 'wt'}" style="width:100%" data-a="st" data-d="${r.date}">${r.st === '보고완료' ? '✓ 보고완료' : '● 대기 중 (눌러서 변경)'}</button></div>
                <div><label class="tp-lb">비고 (자차 · KTX · 합산 메모)</label><textarea class="tp-ta" rows="2" data-a="nset" data-d="${r.date}" placeholder="예: 자차 왕복 당일 복귀">${esc(r.note)}</textarea></div>
                <div class="ft"><label><input type="checkbox" data-a="inc" data-d="${r.date}" ${r.inc ? 'checked' : ''}> 이번 달 청구에 포함</label>${r.d.z != null || r.d.amt != null || r.note ? `<button class="del" data-a="dreset" data-d="${r.date}">수정 되돌리기</button>` : ''}</div>
            </div>
        </div>`;
    }
    // 권역별 행정지역 이름 (요약표와 지도 말풍선이 같이 씀)
    function zoneRegions() {
        const by = [[], [], []];
        SI_ORDER.forEach(si => {
            const regs = [...REG].filter(k => k.split(' ')[0] === si);
            if (!regs.length) return;
            const zs = regs.map(zoneOf);
            if (zs.every(z => z === zs[0])) { by[zs[0]].push(si); return; }
            const cnt = [0, 0, 0]; zs.forEach(z => cnt[z]++);
            const maj = cnt.indexOf(Math.max(...cnt));
            const short = k => keyLabel(k).replace(/[시군]$/, '');
            const minors = [0, 1, 2].filter(z => z !== maj && cnt[z]);
            by[maj].push(si + '(' + minors.map(z => regs.filter((k, i) => zs[i] === z).map(short).join('·')).join('·') + ' 제외)');
            minors.forEach(z => by[z].push(si + ' ' + regs.filter((k, i) => zs[i] === z).map(short).join('·')));
        });
        return by;
    }
    // 요약표 칸 내용 [수도권, 1권역, 2권역] — 화면 요약표와 인쇄물이 같이 씀
    function refCells() {
        const names = z => SI_ORDER.filter(s => (Z0.has(s) ? 0 : Z2SI.has(s) ? 2 : 1) === z);
        const whole = names(1).filter(s => !Z2CITY[s]), split = names(1).filter(s => Z2CITY[s]);
        const text = [names(0).join('·'), whole.concat(split).join('·').replace('충북·충남', '충청'), names(2).join('·')];
        const part = split.map(s => `<span>${s} <b>${Z2CITY[s].map(c => c.replace(/[시군]$/, '')).join('·')}</b></span>`).join(', ');
        const tail = ['', ' <small>(아래 빼고)</small>', `<div class="tp-x">${part}</div>`];
        return [0, 1, 2].map(z => text[z] + tail[z]);
    }
    const zoneBadge = z => `<span class="zb z${z}">${ZN[z]}</span>`;
    function refHtml() {
        return `<table><tr><th style="width:74px">구분</th><th>대상 행정지역</th></tr>
        ${refCells().map((t, z) => `<tr${z ? ` data-z="${z}"` : ''}><td>${zoneBadge(z)}</td><td>${t}</td></tr>`).join('')}</table>`;
    }

    /* ───── 기준 지도: 올리면 그 권역이 쏙 올라오고 말풍선 ───── */
    // 그림: map.webp(전체) + map-z1·z2.webp(권역별 조각). 지도를 바꾸면 조각·MAP_AT·MAP_HIT도 같이 다시 만들어야 함
    const MAP_AT = { 1: 45, 2: 30 }, LIFT = 10; // 꼬리가 노리는 가로 위치(%) · 떠오르는 높이(px, trip.css와 같게)
    const MAP_HIT = 'data:image/png;base64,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'; // 마우스 위치 → 권역 (작은 번호 그림: 80·160·240 = 수도권·1·2)
    let mapEl = null, mapSel = null, mapCur = null, mapPx = null, mapPhase = 0;
    (function () { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); mapPx = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; mapPx.edge = [null, zoneEdge(1), zoneEdge(2)]; }; im.src = MAP_HIT; })();
    // 말풍선 자리용: 권역 본토(가장 큰 덩어리, 울릉도 같은 섬은 뺌)의 세로줄마다 맨 위(top)·맨 아래(bot)
    function zoneEdge(z) {
        const { w, h, d } = mapPx, on = i => Math.abs(d[i * 4] - (z + 1) * 80) < 40, seen = new Uint8Array(w * h);
        let main = [];
        for (let s = 0; s < w * h; s++) {
            if (seen[s] || !on(s)) continue;
            const blob = [s]; seen[s] = 1;
            for (let n = 0; n < blob.length; n++) {
                const i = blob[n], x = i % w;
                [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].forEach(j => { if (j >= 0 && j < w * h && !seen[j] && on(j)) { seen[j] = 1; blob.push(j); } });
            }
            if (blob.length > main.length) main = blob;
        }
        const top = new Array(w).fill(null), bot = new Array(w).fill(null);
        main.forEach(i => { const x = i % w, y = (i - x) / w; if (top[x] == null || y < top[x]) top[x] = y; if (bot[x] == null || y + 1 > bot[x]) bot[x] = y + 1; });
        return { top, bot };
    }
    function mapNode() {
        if (!mapEl) {
            const legend = [['수도권', '제외', '서울·경기·인천'], ['1권역', fmt(RATE[1]) + '원', '일반지방 · 당일'], ['2권역', fmt(RATE[2]) + '원', '장거리 · 1일']];
            const layers = cls => [1, 2].map(z => `<img class="${cls} tp-k${z}" src="map-z${z}.webp?v=2" alt="">`).join('');
            mapEl = document.createElement('div'); mapEl.className = 'tp-card tp-mapcard';
            mapEl.innerHTML = `<div class="tp-ch"><h3>${svg(IC.pin)}출장비 기준 지도</h3><span class="sp"></span><button type="button" class="tp-pr" data-a="mprn" title="지도·요약표 인쇄" aria-label="지도·요약표 인쇄">${svg(IC.print)}</button></div>
                <div class="tp-stage"><div class="tp-mapbox tp-rise"><div class="tp-bob">
                    <img src="map.webp?v=2" width="800" height="1124" alt="권역 지도: 흰색 수도권, 파랑 1권역, 붉은색 2권역">${layers('tp-sd')}${layers('tp-lay')}<div class="tp-bub" aria-live="polite"></div>
                </div></div></div>
                <div class="tp-leg">${legend.map(([n, amt, sub], z) => { const t = z ? 'button' : 'div'; return `<${t}${z ? ` type="button" data-z="${z}"` : ''}><i class="tp-sw tp-k${z}"></i><span><b class="z${z}">${n}</b><strong>${amt}</strong><small>${sub}</small></span></${t}>`; }).join('')}</div>`;
            const box = mapEl.querySelector('.tp-mapbox');
            box.addEventListener('animationend', e => { if (e.target === box) box.classList.remove('tp-rise'); });
        }
        mapEl.querySelector('.tp-stage').style.setProperty('--bobd', -mapPhase + 'ms');
        return mapEl;
    }
    // 다시 그려도 둥실둥실이 튀지 않게, 화면을 갈기 전에 지금 박자를 기억
    function mapKeep() {
        const a = mapEl && mapEl.isConnected && mapEl.querySelector('.tp-bob').getAnimations()[0];
        if (a) mapPhase = (a.effect.getComputedTiming().progress || 0) * 5500;
    }
    function mapShow(z) {
        if (!mapEl || z === mapCur) return;
        mapCur = z;
        const st = mapEl.querySelector('.tp-stage'), bub = st.querySelector('.tp-bub');
        if (z == null || !mapPx) { delete st.dataset.f; bub.classList.remove('on'); return; }
        st.dataset.f = z;
        bub.innerHTML = `<b><i class="tp-sw tp-k${z}"></i>${ZN[z]}</b><span>${esc(zoneRegions()[z].join(', '))}</span>`;
        placeBub(st.querySelector('.tp-mapbox'), bub, z);
        bub.classList.add('on');
    }
    // 말풍선은 뜨는 권역 바로 옆: 1권역은 바로 아래, 2권역은 바로 위. 꼬리 끝이 가장자리에 걸침
    // (말풍선 폭 안에서 권역이 가장 튀어나온 곳을 기준으로 잡아서 권역은 안 가림)
    function placeBub(box, bub, z) {
        const k = box.offsetWidth / mapPx.w, below = z === 1, row = mapPx.edge[z][below ? 'bot' : 'top'];
        const tx = box.offsetWidth * MAP_AT[z] / 100, at = row[Math.round(MAP_AT[z] / 100 * mapPx.w)];
        bub.classList.toggle('below', below); // below = 꼬리가 위쪽
        bub.style.left = '0px';
        const bw = bub.offsetWidth, bh = bub.offsetHeight;
        const lo = 8 - box.offsetLeft, hi = box.parentNode.clientWidth - 8 - bw - box.offsetLeft; // 카드 밖으로 안 나가게
        let best = null;
        for (let x = lo; x <= hi; x += 2) {
            const c0 = Math.max(0, Math.ceil(x / k - .5)), c1 = Math.min(mapPx.w - 1, Math.floor((x + bw) / k - .5));
            let edge = null, tail = null;
            for (let c = c0; c <= c1; c++) if (row[c] != null) edge = edge == null ? row[c] : below ? Math.max(edge, row[c]) : Math.min(edge, row[c]);
            for (let c = c0; c <= c1; c++) {
                const px = (c + .5) * k;
                if (row[c] != null && Math.abs(row[c] - edge) <= 1 && px >= x + 18 && px <= x + bw - 18 && (tail == null || Math.abs(px - tx) < Math.abs(tail - tx))) tail = px;
            }
            if (tail == null) continue;
            const score = 3 * Math.abs(edge - at) * k + Math.abs(tail - tx) + .1 * Math.abs(x + bw / 2 - tx);
            if (!best || score < best.score) best = { score, x, edge, tail: tail - x };
        }
        if (!best) best = { x: lo, edge: at, tail: tx - lo };
        const y = best.edge * k - LIFT;
        bub.style.left = best.x + 'px';
        bub.style.top = (below ? y + 5 : y - 5 - bh) + 'px';
        bub.style.setProperty('--tail', best.tail + 'px');
    }
    function mapZoneAt(e) {
        if (!mapPx) return null;
        const r = mapEl.querySelector('.tp-mapbox').getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left) / r.width * mapPx.w), y = Math.floor((e.clientY - r.top) / r.height * mapPx.h);
        if (x < 0 || y < 0 || x >= mapPx.w || y >= mapPx.h) return null;
        const v = mapPx.d[(y * mapPx.w + x) * 4];
        return v ? Math.round(v / 80) - 1 || null : null; // 수도권(0)은 반응 없음
    }
    // 마우스: 지도·범례·기준표·내역 줄에 올리면 그 권역 (터치는 누르기만)
    function onMapMove(e) {
        if (e.pointerType === 'touch' || !mapEl) return;
        const el = e.target.closest('.tp-leg [data-z], .tp-ref tr[data-z], .tp-t tr[data-z]');
        const z = e.target.closest('.tp-stage') ? mapZoneAt(e) : el ? Number(el.dataset.z) || null : null;
        mapShow(z == null ? mapSel : z);
    }
    // 누르기: 지도·범례·기준표는 고정/해제, 다른 곳을 누르면 해제
    function onMapClick(e) {
        if (!mapEl || e.target.closest('.tp-t tr[data-z]')) return; // 내역 줄 클릭은 지도 그대로 (깜빡임 방지)
        const el = e.target.closest('.tp-leg [data-z], .tp-ref tr[data-z]');
        const z = e.target.closest('.tp-stage') ? mapZoneAt(e) : el ? Number(el.dataset.z) || null : null;
        mapSel = z == null || z === mapSel ? null : z;
        mapShow(mapSel);
    }

    /* ───── 수동 추가 / 보고서 ───── */
    function openAdd() {
        const ov = document.createElement('div'); ov.className = 'tp-ov on'; ov.id = 'tpAdd';
        const today = new Date(); const dv = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
        ov.innerHTML = `<div class="tp-md"><div class="tp-dk"><h3>출장 내역 수동 추가</h3><button class="tp-btn" data-a="addx">✕</button></div>
        <form id="addF"><div class="tp-g2"><div><label class="tp-lb">출장일 *</label><input class="tp-in" type="date" id="aDt" required value="${dv}"></div><div><label class="tp-lb">자동 판정</label><div class="tp-pv"><span id="aBd" class="zb zn">주소 입력</span><b id="aAm">0원</b></div></div></div>
        <div><label class="tp-lb">방문처 *</label><input class="tp-in" id="aPl" required placeholder="예: 포항시 장애인복지관"></div>
        <div><label class="tp-lb">주소 (입력하면 권역 자동 판정) *</label><input class="tp-in" id="aAd" required placeholder="예: 경북 포항시 남구 ..."></div>
        <div><label class="tp-lb">작업 내용</label><input class="tp-in" id="aWk" placeholder="예: 키오스크 점검"></div>
        <div class="ac"><button type="button" class="tp-btn" data-a="addx">취소</button><button class="tp-btn gold" type="submit">목록에 추가</button></div></form></div>`;
        document.body.appendChild(ov);
        const upd = () => { const k = addrKey($('#aAd').value); const z = k ? zoneOf(k) : null; $('#aBd').className = 'zb ' + (z == null ? 'zn' : 'z' + z); $('#aBd').textContent = z == null ? '지역 미확인' : ZN[z]; $('#aAm').textContent = fmt(z == null ? 0 : RATE[z]) + '원'; };
        $('#aAd').addEventListener('input', upd);
        $('#addF').addEventListener('submit', e => {
            e.preventDefault();
            trip.extra.push({ id: 'x' + Date.now(), date: $('#aDt').value, place: $('#aPl').value.trim(), addr: $('#aAd').value.trim(), work: $('#aWk').value.trim() });
            const [y, m] = $('#aDt').value.split('-').map(Number); if (y !== ym.getFullYear() || m !== ym.getMonth() + 1) { ym = new Date(y, m - 1, 1); loadMonth().then(render); }
            selDay = $('#aDt').value; ov.remove(); saveTrip(); render(); toast('추가했어 ✅');
        });
        $('#aPl').focus();
    }
    // 좁은 화면에선 A4 미리보기를 폭에 맞춰 줄임 (인쇄는 CSS 가 원래 크기로)
    function fitSheet() {
        const a = $('#tpRep .a4');
        if (a) a.style.zoom = Math.min(1, (window.innerWidth - 16) / 794);
    }

    // 인쇄 지도 글자 자리 [x, y] — map-print.webp 1400×1967 좌표, 지도 그림을 바꾸면 여기도 맞추기
    const MAP_NAME = { '서울': [432, 385], '인천': [265, 425], '경기': [500, 535], '강원': [905, 340], '충북': [700, 630], '충남': [340, 705], '세종': [537, 780], '대전': [590, 893], '전북': [580, 1045], '광주': [362, 1256], '전남': [450, 1400], '경북': [1055, 715], '대구': [988, 992], '경남': [890, 1190], '울산': [1222, 1130], '부산': [1175, 1285], '제주도': [243, 1872] };
    // 지도와 글자를 그림 한 장으로 — SVG 글자 테두리는 PDF 뷰어에 따라 안 그려지거나 글자를 덮음
    async function mapCanvas() {
        const cities = s => Z2CITY[s].map(c => c.replace(/[시군]$/, ''));
        const jb = cities('전북'), gb = cities('경북').filter(c => c !== '울릉');
        const tags = [...Object.entries(MAP_NAME).map(([n, at]) => [[n], at]),
            [[jb.slice(0, 2).join('·'), jb.slice(2).join('·')], [425, 1125]], [[gb.join('·')], [1240, 950]], [['울릉도'], [1369, 490]]];
        const font = '700 52px "Pretendard Variable", Pretendard, sans-serif', img = new Image();
        img.src = 'map-print.webp?v=1';
        await Promise.all([img.decode(), document.fonts.load(font, tags.map(t => t[0].join('')).join(''))]);
        const c = document.createElement('canvas'); c.width = 1540; c.height = 1967; // 오른쪽 여백 = 울릉도 글자 자리
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', '권역 지도');
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 1400, 1967);
        Object.assign(g, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 12, strokeStyle: '#fff', fillStyle: '#000' });
        tags.forEach(([lines, [x, y]]) => lines.forEach((l, i) => {
            const ty = y - (lines.length - 1) * 27 + i * 54;
            g.strokeText(l, x, ty); g.fillText(l, x, ty);
        }));
        return c;
    }

    // 참고용 인쇄: 기준 지도 + 권역 요약표를 A4 한 장에
    function openMapPrint() {
        const d = new Date(), cells = refCells(), pay = z => z ? fmt(RATE[z]) + '원' : '제외';
        $('#tpRep').innerHTML = `<div class="bar"><b>기준 지도 인쇄 미리보기</b><span>인쇄 창에서 ‘PDF로 저장’을 고르면 파일로 보관할 수 있어. (머리글/바닥글은 끄면 깔끔해)</span><button class="tp-btn gold" data-a="prn">인쇄 / PDF 저장</button><button class="tp-btn" data-a="repx">닫기</button></div>
        <div class="scr"><div class="a4 mp">
        <div class="mh"><h1>지방 출장비 권역 기준</h1><p>(주)레아비전 · ${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} 기준</p></div>
        <div class="mm"></div>
        <table class="mt"><thead><tr><th style="width:80px">구분</th><th style="width:92px">출장비</th><th>대상 행정지역</th></tr></thead><tbody>
        ${cells.map((t, z) => `<tr><td>${zoneBadge(z)}</td><td class="am">${pay(z)}</td><td>${t}</td></tr>`).join('')}
        </tbody></table>
        <p class="mn">※ 1일 1건, 같은 날 여러 곳이면 먼 권역 기준입니다. 지도는 이해를 돕는 그림이며, 지급 기준은 표의 행정지역을 따릅니다.</p>
        </div></div>`;
        $('#tpRep').classList.add('on'); fitSheet();
        const box = $('#tpRep .mm');
        mapCanvas().then(c => box.append(c));
    }

    function openReport() {
        const rows = buildDays().filter(r => r.inc).sort((a, b) => a.date.localeCompare(b.date));
        const y = ym.getFullYear(), m = ym.getMonth() + 1, last = new Date(y, m, 0).getDate();
        const py = m === 12 ? y + 1 : y, pm = m === 12 ? 1 : m + 1;
        const s = z => rows.filter(r => r.z === z), sum = a => a.reduce((t, r) => t + r.amt, 0), total = sum(rows);
        const its = rows.flatMap(r => r.its).filter(x => x.work !== '이동'), vn = new Set(its.map(x => x.name)).size, wc = {}; its.forEach(x => { if (x.work) wc[x.work] = (wc[x.work] || 0) + 1; }); const wk = Object.entries(wc).map(([k, n]) => k + ' ' + n).join(' · ');
        const WDK = r => { const [yy, mm, dd] = r.date.split('-').map(Number); return pad(mm) + '.' + pad(dd) + ' (' + WD[new Date(yy, mm - 1, dd).getDay()] + ')'; };
        const pill = z => z == null ? '<span class="pl0">지역 미확인</span>' : `<span class="pl${z}">${ZN[z]}</span>`;
        $('#tpRep').innerHTML = `<div class="bar"><b>A4 보고서 미리보기</b><span>인쇄 창에서 ‘PDF로 저장’을 고르면 파일로 보관할 수 있어. (머리글/바닥글은 끄면 깔끔해)</span><button class="tp-btn gold" data-a="prn">인쇄 / PDF 저장</button><button class="tp-btn" data-a="repx">닫기</button></div>
        <div class="scr"><div class="a4">
        <div class="rh"><div class="rc">✥</div><div style="flex:1"><h1>${y}년 ${m}월 지방출장비 정산 보고서</h1><p>정산기간 ${y}.${pad(m)}.01 ~ ${pad(m)}.${last} · 지급 예정 ${py}.${pad(pm)}.15</p></div>
            <table class="appr"><tr><th rowspan="2">결재</th><th>담당</th><th>검토</th><th>승인</th></tr><tr><td>${esc(trip.name)}</td><td></td><td></td></tr></table></div>
        <div class="rm"><div><small>청구 출장일</small><b>${rows.length}일</b><em>완료한 일정 기준</em></div><div><small>방문 업체</small><b>${vn}곳</b><em>${esc(wk || '작업 내용 미입력')}</em></div><div><small>정산 일정</small><b style="font-size:14px">월말 마감<br>익월 15일 지급</b><em>청구인 ${esc(trip.name)} · (주)레아비전</em></div></div>
        <div class="rt"><div class="rth"><b>출장 내역 상세</b><span>${y}년 ${m}월 기준</span></div>
        <table><thead><tr><th style="width:34px">No.</th><th style="width:84px">출장일자</th><th>방문업체</th><th style="width:130px">지역</th><th style="width:70px">권역</th><th style="width:78px">출장비</th><th>비고</th></tr></thead><tbody>
        ${rows.length ? rows.map((r, i) => `<tr><td>${i + 1}</td><td>${WDK(r)}</td><td><b>${esc(r.its.map(x => x.name).join(', '))}</b></td><td>${esc(regionsOf(r))}</td><td>${pill(r.z)}</td><td class="am">${fmt(r.amt)}원</td><td>${esc([...new Set(r.its.map(x => x.work).filter(Boolean))].join(', '))}${r.note ? ' · ' + esc(r.note) : ''}</td></tr>`).join('') : '<tr><td colspan="7" style="text-align:center;padding:24px;color:#888">청구할 출장 내역이 없습니다.</td></tr>'}
        </tbody></table></div>
        <div class="rb"><b class="bt">권역별 정산 합계</b>
            <div class="sb"><small class="z1">● 1권역 · 일반 지방</small><strong>${s(1).length}일 &nbsp;${fmt(sum(s(1)))}원</strong></div>
            <div class="sb"><small class="z2">● 2권역 · 장거리</small><strong>${s(2).length}일 &nbsp;${fmt(sum(s(2)))}원</strong></div>
            <div class="gr"><small>최종 출장비 합계</small><strong>${fmt(total)}원</strong></div></div>
        <div class="rf"><span>※ 1권역 10,000원 · 2권역 20,000원 (1일 1건, 같은 날 여러 곳이면 먼 권역 기준) · 수도권(서울·경기·인천) 지급 제외 · 출장보고서 필수</span><span>청구인 : <b>${esc(trip.name)}</b> &nbsp; (인)</span></div>
        </div></div>`;
        $('#tpRep').classList.add('on'); fitSheet();
    }

    /* ───── 이벤트 ───── */
    function dset(date, patch) { const d = Object.assign({}, trip.days[date] || {}, patch); Object.keys(d).forEach(k => { if (d[k] == null || d[k] === '') delete d[k]; }); if (Object.keys(d).length) trip.days[date] = d; else delete trip.days[date]; saveTrip(); }
    async function onClick(e) {
        if (e.target.closest('[data-stop]') && e.target.tagName !== 'INPUT') return;
        const t = e.target.closest('[data-a]'); if (!t) return;
        const a = t.dataset.a, d = t.dataset.d;
        if (t.tagName === 'INPUT' && t.type === 'checkbox' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'number')) return;
        if (a === 'mo' || a === 'flt') { const sc = $('.tp-scroll'); if (sc) sc.scrollTop = 0; }
        if (a === 'mo') { ym = new Date(ym.getFullYear(), ym.getMonth() + Number(t.dataset.n), 1); selDay = null; try { await loadMonth(); } catch (er) { toast('불러오기 실패', true); } render(); }
        else if (a === 'reload') { try { await loadRefs(); await loadMonth(); render(); toast('일정을 다시 불러왔어 ✅'); } catch (er) { toast('불러오기 실패', true); } }
        else if (a === 'rep') openReport();
        else if (a === 'mprn') openMapPrint();
        else if (a === 'mmap') { const on = $('#tpApp').classList.toggle('mmap'); render(); if (on) $('.tp-mmap').scrollIntoView({ behavior: 'smooth' }); }
        else if (a === 'repx') $('#tpRep').classList.remove('on');
        else if (a === 'prn') window.print();
        else if (a === 'flt') { filt = t.dataset.f; render(); }
        else if (a === 'sel') { selDay = d; render(); }
        else if (a === 'addm') openAdd();
        else if (a === 'addx') { const o = $('#tpAdd'); if (o) o.remove(); }
        else if (a === 'st') { const r = trip.days[d] || {}; dset(d, { st: r.st === '보고완료' ? null : '보고완료' }); render(); }
        else if (a === 'dreset') { delete trip.days[d]; saveTrip(); render(); }
        else if (a === 'xdel') { trip.extra = trip.extra.filter(x => x.id !== t.dataset.x); saveTrip(); render(); }
    }
    function onChange(e) {
        const t = e.target, a = t.dataset && t.dataset.a, d = t.dataset && t.dataset.d; if (!a) return;
        if (a === 'inc') { const r = buildDays().find(x => x.date === d); dset(d, { inc: t.checked }); if (r && (t.checked === (r.z != null && r.z > 0))) { const cur = trip.days[d]; if (cur) { delete cur.inc; if (!Object.keys(cur).length) delete trip.days[d]; } } render(); }
        else if (a === 'zset') { dset(d, { z: t.value === 'a' ? null : Number(t.value) }); render(); }
        else if (a === 'aset') { dset(d, { amt: t.value === '' ? null : Number(t.value) }); render(); }
        else if (a === 'nset') { dset(d, { note: t.value.trim() }); render(); }
    }

    async function boot() {
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        let data = null; try { ({ data } = await sb.auth.getSession()); } catch (e) { console.error(e); }
        if (!data || !data.session) { location.replace('../index.html'); return; }
        const u = data.session.user || {};
        me.email = (u.email || '').toLowerCase();
        me.name = (u.user_metadata && u.user_metadata.nickname) || me.email.split('@')[0] || '사용자';
        if (!ADMIN.includes(me.email)) { location.replace(DASH); return; }
        RheaTools.init(sb, u, DASH);
        document.documentElement.classList.remove('authWait');
        $('#tpApp').innerHTML = '<div class="sc-load" style="padding:80px;text-align:center">💰 출장비 불러오는 중…</div>';
        try { await Promise.all([loadTrip(), loadRefs()]); await loadMonth(); }
        catch (e) { console.error(e); $('#tpApp').innerHTML = '<div style="padding:60px;text-align:center">불러오지 못했어: ' + esc(e.message || e) + '</div>'; return; }
        render();
        PHONE.addEventListener('change', render);
        document.addEventListener('click', onClick);
        document.addEventListener('change', onChange);
        document.addEventListener('pointermove', onMapMove);
        document.addEventListener('click', onMapClick);
        document.documentElement.addEventListener('pointerleave', () => mapShow(mapSel));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = $('#tpAdd'); if (o) o.remove(); $('#tpRep').classList.remove('on'); mapSel = null; mapShow(null); } });
    }
    boot();
})();
