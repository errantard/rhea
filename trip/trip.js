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
    const Z2CITY = { 경북: ['포항시', '경주시'], 전북: ['남원시', '정읍시', '순창군', '고창군'] };
    const $ = s => document.querySelector(s);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = n => Number(n || 0).toLocaleString('ko-KR');
    const pad = n => String(n).padStart(2, '0');
    const WD = ['일', '월', '화', '수', '목', '금', '토'];

    let sb, me = { email: '', name: '' };
    let trip = { zones: {}, def: {}, days: {}, extra: [], name: '김대환' };
    let ym = new Date(); ym = new Date(ym.getFullYear(), ym.getMonth(), 1);
    let tab = 'calc', filt = 'all', selDay = null, selReg = null, selSi = null, openSi = new Set(['전북', '경북']);
    const comps = new Map(), parts = new Map();
    let items = [];
    const REG = {}; (window.KMAP ? KMAP.regions : []).forEach(r => { REG[r.k] = r; });

    function shortSi(s) { s = String(s || '').trim(); return SI_SHORT[s] || s.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '').trim(); }
    function toast(msg, err) { const t = $('#scToast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), err ? 3200 : 1800); }

    /* ───── 권역 판정 ───── */
    function defZone(k) {
        const si = k.split(' ')[0], city = k.split(' ')[1] || '';
        if (Z0.has(si)) return 0;
        if (Z2SI.has(si)) return 2;
        if (Z2CITY[si] && Z2CITY[si].includes(city)) return 2;
        return 1;
    }
    const zoneOfKey = k => (k in trip.zones) ? trip.zones[k] : defZone(k);
    function mk(si, g) {
        si = shortSi(si); if (!si) return null;
        if (METRO.has(si)) return si;
        g = String(g || '').trim().split(/\s+/)[0]; if (!g) return null;
        const m = g.match(/^(.+시)(.+구)$/); if (m) g = m[1];
        const k = si + ' ' + g;
        return (REG[k] || (k in trip.zones)) ? k : null;
    }
    function addrKey(addr) {
        const w = String(addr || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return null;
        let k = mk(w[0], w[1]); if (k) return k;
        for (const x of w) { const y = x.replace(/(.+시)(.+구)$/, '$1'); const f = Object.keys(REG).filter(q => q.split(' ')[1] === y); if (f.length === 1) return f[0]; }
        for (const x of w) { const s = shortSi(x); if (METRO.has(s)) return s; }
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
            put(it.day, { name: i.name, key: i.key, addr: i.addr, work: it.kind || '', z: i.key ? zoneOfKey(i.key) : null });
        });
        trip.extra.forEach(e => {
            if (e.date.slice(0, 7) !== mkey) return;
            const k = addrKey(e.addr);
            put(e.date, { name: e.place, key: k, addr: e.addr, work: e.work || '', z: k ? zoneOfKey(k) : null, xid: e.id });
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
    const dtLabel = date => { const [y, m, dd] = date.split('-').map(Number); return `${pad(m)}/${pad(dd)}<i>${WD[new Date(y, m - 1, dd).getDay()]}</i>`; };
    const zbHtml = z => z == null ? '<span class="zb zn">지역 미확인</span>' : `<span class="zb z${z}">${ZN[z]}</span>`;
    function placeOf(r) { const n = r.its[0].name; return r.its.length > 1 ? `${n} 외 ${r.its.length - 1}곳` : n; }
    const regionsHtml = r => [...new Set(r.its.filter(x => x.key).map(x => esc(keyLabel(x.key))))].join(' · ') || '–';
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
        if (t) trip = Object.assign({ zones: {}, def: {}, days: {}, extra: [], name: '김대환' }, t);
    }
    async function loadMonth() {
        const from = monthKey() + '-01', to = monthKey() + '-31';
        const r = await sb.from('sch_items').select('id,day,status,kind,target,ref_id,title,note,grp,ord,created_at').eq('status', '완료').gte('day', from).lte('day', to);
        if (r.error) throw r.error;
        items = (r.data || []).filter(x => x.note !== SKIP);
    }
    async function loadRefs() {
        const [a, b] = await Promise.all([
            sb.from('companies').select('id,place_name,region_si,region_gu,install_address'),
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
        gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'
    };
    function frame(inner) {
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
        <header class="v-head">
            <a class="v-brand" href="${DASH}" title="업체관리로"><span class="v-emb"><img class="v-logo" src="../assets/logo-shield.png?v=461" alt=""><span class="v-sheen"></span></span><span class="v-wm"><b>RHEAVISION</b><i>COMMAND LEDGER</i></span></a>
            <a class="v-np" href="${DASH}"><span class="v-pi"><svg class="ic ic-building" viewBox="0 0 24 24" aria-hidden="true"><path class="ic-f" d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4zm11-9h3a2 2 0 0 1 2 2v7h-5v-9z"/><path d="M3 20h18M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14M15 11h3a2 2 0 0 1 2 2v7"/><path d="M8 8h2M8 12h2M8 16h2M17 15h1"/></svg></span><img class="v-pim" src="../assets/hd-office.png?v=390" alt="" width="28" height="28"><span class="v-lb">업체관리</span></a>
            <a class="v-np" href="../schedule/"><span class="v-pi"><svg class="ic ic-calendar" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="3" y="5" width="18" height="16" rx="2.5"/><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18"/><path class="rings" d="M8 3v4M16 3v4"/><circle cx="15" cy="15" r="1.4"/></svg></span><img class="v-pim" src="../schedule/hd.png?v=390" alt="" width="28" height="28"><span class="v-lb">일정관리</span></a>
            <a class="v-np" href="${DASH}#partners"><span class="v-pi"><svg class="ic ic-directory" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="4" y="3" width="14" height="18" rx="2"/><rect x="4" y="3" width="14" height="18" rx="2"/><circle cx="11" cy="9.5" r="2.2"/><path d="M7.5 16.5c.6-2 2-3 3.5-3s2.9 1 3.5 3"/><path d="M18 7h2M18 12h2M18 17h2"/></svg></span><img class="v-pim" src="../assets/hd-partner.png?v=390" alt="" width="28" height="28"><span class="v-lb">거래처</span></a>
            <a class="v-np as is-empty" href="${DASH}"><span class="v-pi"><svg class="ic ic-wrench" viewBox="0 0 24 24" aria-hidden="true"><g class="body"><path class="ic-f" d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/><path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/></g></svg></span><img class="v-pim" src="../assets/hd-as.png" alt="" width="28" height="28"><span class="v-lb">AS 요청</span></a>
            <div class="v-sp"></div>
            <span class="sc-sync" id="scSync">☁ 저장됨</span>
            <span class="v-vl"></span>
            <span class="v-me"><b>${esc(me.name)}</b></span>
        </header>
        ${inner}
        </div>`;
    }
    function render() {
        const rows = buildDays(), inc = rows.filter(r => r.inc);
        const n1 = inc.filter(r => r.z === 1).length, n2 = inc.filter(r => r.z === 2).length;
        const total = inc.reduce((s, r) => s + r.amt, 0);
        const unk = rows.filter(needChk).length;
        const band = `<section class="v-band">
            <div class="v-tab"><img src="../assets/band-compass.png" alt=""><i>Travel Allowance</i><b>지방 출장비 정산</b></div>
            <div class="v-bin">
                <div class="sc-wk"><button class="nb" data-a="mo" data-n="-1">◀</button><b>${ym.getFullYear()}년 ${ym.getMonth() + 1}월</b><button class="nb" data-a="mo" data-n="1">▶</button></div>
                <div class="sc-vt"><button class="${tab === 'calc' ? 'on' : ''}" data-a="tab" data-t="calc">정산</button><button class="${tab === 'reg' ? 'on' : ''}" data-a="tab" data-t="reg">지역 설정</button></div>
                <span class="tp-chip">매월 말일 보고 · 익월 15일 수령</span>
                <div class="sc-sp"></div>
                <div class="tp-kpi"><small>청구 출장일</small><b>${inc.length}<u>일</u></b></div>
                <div class="tp-kpi"><small>권역별</small><b style="font-size:15px"><span class="g">1권역 ${n1}</span> / <span class="r">2권역 ${n2}</span></b></div>
                <div class="tp-kpi gold"><small>이달 총 청구 금액</small><b>${fmt(total)}<u>원</u></b></div>
                <button class="nb" data-a="reload" title="일정관리에서 다시 불러오기">↻ 일정 불러오기</button>
                <button class="nb gold" data-a="rep">A4 보고서 출력</button>
            </div>
        </section>`;
        $('#tpApp').innerHTML = frame(band) + (tab === 'calc' ? calcHtml(rows, inc, total, unk) : regHtml());
        if (tab === 'reg') $('#tpApp').querySelector('.tp-main').classList.add('one');
    }

    function calcHtml(rows, inc, total, unk) {
        const list = rows.filter(r => filt === 'all' ? true : filt === '1' ? r.z === 1 : filt === '2' ? r.z === 2 : r.z !== 0);
        if (!rows.find(r => r.date === selDay)) selDay = (rows.find(r => r.inc) || rows[0] || {}).date || null;
        const body = list.length ? list.map(r => `<tr data-a="sel" data-d="${r.date}" class="${r.date === selDay ? 'sel' : ''}${r.inc ? '' : ' off'}">
            <td style="width:34px;text-align:center" data-stop="1"><input type="checkbox" data-a="inc" data-d="${r.date}" ${r.inc ? 'checked' : ''}></td>
            <td class="dt">${dtLabel(r.date)}</td>
            <td class="pl"><b>${esc(placeOf(r))}</b><small>${esc([...new Set(r.its.map(x => x.work).filter(Boolean))].join(', ') || '-')}</small></td>
            <td style="color:#6b6d74;white-space:nowrap">${regionsHtml(r)}</td>
            <td style="text-align:center"><span class="zw">${zbHtml(r.z)}${r.z != null && needChk(r) ? '<i class="zdot" title="지역을 못 읽은 곳이 있어"></i>' : ''}</span></td>
            <td class="amt">${fmt(r.amt)}원</td>
            <td style="text-align:center"><span class="st ${r.st === '보고완료' ? 'd' : 'w'}">${r.st}</span></td></tr>`).join('')
            : `<tr><td colspan="7" class="tp-empty">이 달에 완료한 일정이 없어. 일정관리에서 ‘완료’를 누르거나 ‘+ 수동 추가’로 넣어줘.</td></tr>`;
        const visited = new Set(inc.flatMap(r => r.its.map(x => x.key).filter(Boolean)));
        const selR = rows.find(r => r.date === selDay);
        return `<main class="tp-main cal">
        <div style="display:grid;gap:18px">
            ${mapCard(false, visited)}
            <div class="tp-card"><div class="tp-ch" style="display:block"><h3 style="font-size:14px">권역 기준 요약표</h3><small style="color:#8d8f95">출발지: 고양시 덕양구 향동로 217 기준</small></div><div class="tp-ref">${refHtml()}</div></div>
        </div>
        <div style="display:grid;gap:18px">
            <div class="tp-card">
                <div class="tp-ch"><h3>출장 내역 상세</h3>
                    <div class="tp-flt">${[['all', '전체'], ['1', '1권역'], ['2', '2권역'], ['x', '수도권 제외']].map(([k, l]) => `<button class="${filt === k ? 'on' : ''}" data-a="flt" data-f="${k}">${l}</button>`).join('')}</div>
                    <span class="zb zn hd">지역 미확인&nbsp;<b${unk ? ' class="rd"' : ''}>${unk}</b></span>
                    <span class="sp"></span><button class="tp-btn gold" data-a="addm">+ 수동 추가</button></div>
                <table class="tp-t"><thead><tr><th></th><th>출장일</th><th>방문처</th><th>지역</th><th style="text-align:center">권역</th><th style="text-align:right">금액</th><th style="text-align:center">상태</th></tr></thead><tbody>${body}</tbody></table>
                <div class="tp-foot"><span>총 ${rows.length}일 중 ${inc.length}일 청구 · 합계 ${fmt(total)}원</span><span>* 같은 날 여러 곳을 가도 하루 1건, 가장 먼 권역 기준이야. 완료한 일정만 세.</span></div>
            </div>
        </div>
        <div class="tp-dcol">
            <div class="tp-card"><div class="tp-dk"><h3>선택한 출장 상세</h3>${selR ? zbHtml(selR.z) : ''}</div>${detailHtml(selR)}</div>
        </div></main>`;
    }
    function detailHtml(r) {
        if (!r) return '<div class="tp-empty">왼쪽 목록에서 날짜를 골라줘.</div>';
        const [y, m, d] = r.date.split('-').map(Number);
        const sel = (v, l) => `<option value="${v}" ${(r.d.z == null ? 'a' : String(r.d.z)) === String(v) ? 'selected' : ''}>${l}</option>`;
        return `<div class="tp-dp">
            <div><div class="d1">${y}-${pad(m)}-${pad(d)} (${WD[new Date(y, m - 1, d).getDay()]})</div><div class="d2">${esc(placeOf(r))}</div></div>
            <div class="tp-box">${r.its.map(x => `<div class="it"><b>${esc(x.name)}</b><span class="${x.z == null ? 'q' : ''}">${x.z == null ? '⚠ 지역을 못 찾았어 (아래 권역을 직접 골라줘)' : esc(keyLabel(x.key)) + ' · ' + ZN[x.z]}${x.work ? ' · ' + esc(x.work) : ''}</span>${x.addr ? `<span>${esc(x.addr)}</span>` : ''}${x.xid ? `<button data-a="xdel" data-x="${x.xid}">수동 추가한 항목 삭제</button>` : ''}</div>`).join('')}</div>
            <div class="tp-g2">
                <div><label class="tp-lb">권역</label><select class="tp-sel" data-a="zset" data-d="${r.date}">${sel('a', '자동' + (r.auto == null ? '' : ' (' + ZN[r.auto] + ')'))}${sel(0, '수도권')}${sel(1, '1권역')}${sel(2, '2권역')}</select></div>
                <div><label class="tp-lb">지급 금액 (비우면 자동)</label><input class="tp-in" type="number" step="1000" min="0" data-a="aset" data-d="${r.date}" value="${r.d.amt != null ? r.d.amt : ''}" placeholder="${r.z == null ? 0 : RATE[r.z]}"></div>
            </div>
            <div><label class="tp-lb">정산 상태</label><button class="tp-btn ${r.st === '보고완료' ? 'ok' : 'wt'}" style="width:100%" data-a="st" data-d="${r.date}">${r.st === '보고완료' ? '✓ 보고완료' : '● 대기 중 (눌러서 변경)'}</button></div>
            <div><label class="tp-lb">비고 (자차 · KTX · 합산 메모)</label><textarea class="tp-ta" rows="2" data-a="nset" data-d="${r.date}" placeholder="예: 자차 왕복 당일 복귀">${esc(r.note)}</textarea></div>
            <div class="ft"><label><input type="checkbox" data-a="inc" data-d="${r.date}" ${r.inc ? 'checked' : ''}> 이번 달 청구에 포함</label>${r.d.z != null || r.d.amt != null || r.note ? `<button class="del" data-a="dreset" data-d="${r.date}">수정 되돌리기</button>` : ''}</div>
        </div>`;
    }
    function refHtml() {
        const by = [[], [], []];
        SI_ORDER.forEach(si => {
            const regs = Object.keys(REG).filter(k => REG[k].si === si).concat(Object.keys(trip.zones).filter(k => !REG[k] && k.split(' ')[0] === si));
            if (!regs.length) return;
            const zs = regs.map(zoneOfKey);
            if (zs.every(z => z === zs[0])) { by[zs[0]].push(si); return; }
            const cnt = [0, 0, 0]; zs.forEach(z => cnt[z]++);
            const maj = cnt.indexOf(Math.max(...cnt));
            const short = k => keyLabel(k).replace(/[시군]$/, '');
            const minors = [0, 1, 2].filter(z => z !== maj && cnt[z]);
            by[maj].push(si + '(' + minors.map(z => regs.filter((k, i) => zs[i] === z).map(short).join('·')).join('·') + ' 제외)');
            minors.forEach(z => by[z].push(si + ' ' + regs.filter((k, i) => zs[i] === z).map(short).join('·')));
        });
        const bd = z => `<span class="zb z${z}">${ZN[z]}</span>`;
        return `<table><tr><th style="width:62px">구분</th><th>대상 행정지역</th><th style="text-align:right">지급액</th></tr>
        ${[0, 1, 2].map(z => `<tr><td>${bd(z)}</td><td>${esc(by[z].join(', ') || '-')}</td><td class="r" style="color:${['#9a9ca3', '#16a34a', '#dc2626'][z]}">${fmt(RATE[z])}원</td></tr>`).join('')}</table>`;
    }

    /* ───── 지역 설정 ───── */
    function mapSvg(interactive, visited) {
        const paths = KMAP.regions.map(r => `<path class="r z${zoneOfKey(r.k)}${selReg === r.k ? ' sel' : ''}${visited && visited.has(r.k) ? ' vis' : ''}"${interactive ? ` data-a="rg" data-k="${esc(r.k)}"` : ' style="cursor:default"'} d="${r.d}"><title>${esc(r.k)} · ${ZN[zoneOfKey(r.k)]}</title></path>`).join('');
        return `<svg viewBox="0 0 ${KMAP.w} ${KMAP.h}" role="img" aria-label="대한민국 시군 권역 지도">${paths}${KMAP.sido.map(x => `<path class="s" d="${x.d}"/>`).join('')}</svg>`;
    }
    function mapCard(edit, visited) {
        return `<div class="tp-card"><div class="tp-ch"><h3>📍 출장비 기준 지도</h3><span class="sp"></span><button class="tp-btn" data-a="tab" data-t="${edit ? 'calc' : 'reg'}">${edit ? '정산 보기' : '지역 설정'}</button></div>
            <div class="tp-map flat">${mapSvg(edit, visited)}</div>
            <div class="tp-zc"><div><b style="color:#7b7d84">수도권</b><strong>제외</strong><small>서울·경기·인천</small></div><div><b style="color:#16a34a">1권역</b><strong>10,000원</strong><small>일반지방 · 당일</small></div><div><b style="color:#dc2626">2권역</b><strong>20,000원</strong><small>장거리 · 1일</small></div></div>
            <div class="tp-mn">금색 테두리 = 이번 달에 다녀온 지역 · ${edit ? '지도나 칩을 눌러 권역을 바꿔' : '색은 ‘지역 설정’에서 바꿔'}</div></div>`;
    }
    function regHtml() {
        const keysOf = si => Object.keys(REG).filter(k => REG[k].si === si).concat(Object.keys(trip.zones).filter(k => !REG[k] && k.split(' ')[0] === si));
        const zsOf = si => [...new Set(keysOf(si).map(zoneOfKey))];
        const SPLIT = ['전북', '경북'];
        const split = SI_ORDER.filter(si => SPLIT.includes(si) || zsOf(si).length > 1);
        const whole = SI_ORDER.filter(si => !split.includes(si));
        const sch = si => `<button class="chip z${zsOf(si)[0]}${selSi === si ? ' sel' : ''}" data-a="sipick" data-s="${si}">${si}</button>`;
        const cols = [0, 1, 2].map(z => `<div class="tp-zcol z${z}"><div class="zh"><span class="zb z${z}">${ZN[z]}</span><small>${z ? fmt(RATE[z]) + '원' : '지급 없음'}</small></div><div class="tp-chips">${whole.filter(si => zsOf(si)[0] === z).map(sch).join('') || '<small style="color:#aaa">없음</small>'}</div></div>`).join('');
        const det = split.map(si => {
            const all = keysOf(si).sort((x, y) => x.localeCompare(y, 'ko'));
            const chip = k => `<button class="chip z${zoneOfKey(k)}${selReg === k ? ' sel' : ''}${REG[k] ? '' : ' cu'}" data-a="chip" data-k="${esc(k)}">${esc(keyLabel(k))}</button>`;
            const cnt = [0, 1, 2].map(z => [z, all.filter(k => zoneOfKey(k) === z).length]).filter(x => x[1]).map(([z, n]) => `<i class="dot z${z}"></i>${n}`).join('');
            return `<details class="tp-sg" data-si="${si}"${openSi.has(si) || (selReg && (REG[selReg] || {}).si === si) ? ' open' : ''}><summary><b>${si}</b><em>${all.length}곳 · 시군별로 나눠서 정해</em><span class="cn">${cnt}</span></summary><div class="tp-sgb">${[1, 2].map(z => `<button data-a="siset" data-s="${si}" data-z="${z}">전체 ${ZN[z]}</button>`).join('')}<button data-a="sidef" data-s="${si}">기본값</button></div><div class="tp-chips">${all.map(chip).join('')}</div></details>`;
        }).join('');
        let pick = '<span style="color:#8d8f95">시도(또는 지도·시군 칩)를 눌러서 고르면 여기서 권역을 바꿀 수 있어.</span>';
        if (selSi) {
            const z = zsOf(selSi)[0], metro = ['서울', '경기', '인천'].includes(selSi);
            pick = `<b>${selSi} 전체</b>${(metro ? [0, 1, 2] : [1, 2]).map(x => `<button class="tp-btn ${x === z ? 'gold' : ''}" data-a="siset" data-s="${selSi}" data-z="${x}">${ZN[x]}</button>`).join('')}<button class="tp-btn" data-a="sidef" data-s="${selSi}">기본값으로</button>`;
        } else if (selReg) {
            const z = zoneOfKey(selReg);
            pick = `<b>${esc(selReg)}</b>${[0, 1, 2].map(x => `<button class="tp-btn ${x === z ? 'gold' : ''}" data-a="zk" data-k="${esc(selReg)}" data-z="${x}">${ZN[x]}</button>`).join('')}${REG[selReg] ? `<button class="tp-btn" data-a="zdef" data-k="${esc(selReg)}">기본값으로</button>` : `<button class="tp-btn" data-a="zdel" data-k="${esc(selReg)}">삭제</button>`}`;
        }
        const visited = new Set(buildDays().filter(r => r.inc).flatMap(r => r.its.map(x => x.key).filter(Boolean)));
        return `<main class="tp-main cal reg"><div style="display:grid;gap:18px">${mapCard(true, visited)}<div class="tp-card"><div class="tp-pick" style="margin:12px">${pick}</div></div></div>
        <div class="tp-card" style="grid-column:2/-1"><div class="tp-ch"><h3>지역 설정</h3><small style="color:#8d8f95">시도는 통째로, 경북·전북만 시군별로 나눠. 정산에 바로 반영돼.</small><span class="tp-zb"><button class="tp-btn" data-a="zsave">기본값 저장</button><button class="tp-btn" data-a="zreset">↺ 기본값으로 초기화</button><button class="tp-btn" data-a="zfac" title="저장한 기본값을 지우고 처음 승인 기준으로">승인 기준</button></span></div>
        <div style="padding:18px"><div class="tp-zcols">${cols}</div><h4 class="tp-h4">세부 조정 <small>시군별로 권역이 갈리는 곳</small></h4>${det}<div class="tp-addr"><b style="font-size:13px">지도에 없는 지역 추가</b><select class="tp-sel" id="nrSi" style="width:auto">${SI_ORDER.map(s => `<option>${s}</option>`).join('')}</select><input class="tp-in" id="nrNm" style="width:140px" placeholder="예: 울릉도"><select class="tp-sel" id="nrZ" style="width:auto">${[0, 1, 2].map(z => `<option value="${z}" ${z === 1 ? 'selected' : ''}>${ZN[z]}</option>`).join('')}</select><button class="tp-btn gold" data-a="nradd">추가</button></div></div></div></main>`;
    }
    function resetKey(k) { if (k in trip.def) trip.zones[k] = trip.def[k]; else delete trip.zones[k]; }
    function setZone(k, z) { if (REG[k] && z === defZone(k)) delete trip.zones[k]; else trip.zones[k] = z; saveTrip(); render(); }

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
        const upd = () => { const k = addrKey($('#aAd').value); const z = k ? zoneOfKey(k) : null; $('#aBd').className = 'zb ' + (z == null ? 'zn' : 'z' + z); $('#aBd').textContent = z == null ? '지역 미확인' : ZN[z]; $('#aAm').textContent = fmt(z == null ? 0 : RATE[z]) + '원'; };
        $('#aAd').addEventListener('input', upd);
        $('#addF').addEventListener('submit', e => {
            e.preventDefault();
            trip.extra.push({ id: 'x' + Date.now(), date: $('#aDt').value, place: $('#aPl').value.trim(), addr: $('#aAd').value.trim(), work: $('#aWk').value.trim() });
            const [y, m] = $('#aDt').value.split('-').map(Number); if (y !== ym.getFullYear() || m !== ym.getMonth() + 1) { ym = new Date(y, m - 1, 1); loadMonth().then(render); }
            selDay = $('#aDt').value; ov.remove(); saveTrip(); render(); toast('추가했어 ✅');
        });
        $('#aPl').focus();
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
            <div class="sb"><small style="color:#15803d">● 1권역 · 일반 지방</small><strong>${s(1).length}일 &nbsp;${fmt(sum(s(1)))}원</strong></div>
            <div class="sb"><small style="color:#b91c1c">● 2권역 · 장거리</small><strong>${s(2).length}일 &nbsp;${fmt(sum(s(2)))}원</strong></div>
            <div class="gr"><small>최종 출장비 합계</small><strong>${fmt(total)}원</strong></div></div>
        <div class="rf"><span>※ 1권역 10,000원 · 2권역 20,000원 (1일 1건, 같은 날 여러 곳이면 먼 권역 기준) · 수도권(서울·경기·인천) 지급 제외 · 출장보고서 필수</span><span>청구인 : <b>${esc(trip.name)}</b> &nbsp; (인)</span></div>
        </div></div>`;
        $('#tpRep').classList.add('on');
    }

    /* ───── 이벤트 ───── */
    function dset(date, patch) { const d = Object.assign({}, trip.days[date] || {}, patch); Object.keys(d).forEach(k => { if (d[k] == null || d[k] === '') delete d[k]; }); if (Object.keys(d).length) trip.days[date] = d; else delete trip.days[date]; saveTrip(); }
    async function onClick(e) {
        if (e.target.closest('[data-stop]') && e.target.tagName !== 'INPUT') return;
        const t = e.target.closest('[data-a]'); if (!t) return;
        const a = t.dataset.a, d = t.dataset.d, k = t.dataset.k;
        if (t.tagName === 'INPUT' && t.type === 'checkbox' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'number')) return;
        if (a === 'mo') { ym = new Date(ym.getFullYear(), ym.getMonth() + Number(t.dataset.n), 1); selDay = null; try { await loadMonth(); } catch (er) { toast('불러오기 실패', true); } render(); }
        else if (a === 'tab') { tab = t.dataset.t; selSi = null; selReg = null; render(); }
        else if (a === 'reload') { try { await loadRefs(); await loadMonth(); render(); toast('일정을 다시 불러왔어 ✅'); } catch (er) { toast('불러오기 실패', true); } }
        else if (a === 'rep') openReport();
        else if (a === 'repx') $('#tpRep').classList.remove('on');
        else if (a === 'prn') window.print();
        else if (a === 'flt') { filt = t.dataset.f; render(); }
        else if (a === 'sel') { selDay = d; render(); }
        else if (a === 'addm') openAdd();
        else if (a === 'addx') { const o = $('#tpAdd'); if (o) o.remove(); }
        else if (a === 'st') { const r = trip.days[d] || {}; dset(d, { st: r.st === '보고완료' ? null : '보고완료' }); render(); }
        else if (a === 'dreset') { delete trip.days[d]; saveTrip(); render(); }
        else if (a === 'xdel') { trip.extra = trip.extra.filter(x => x.id !== t.dataset.x); saveTrip(); render(); }
        else if (a === 'rg' || a === 'chip') {
            if (a === 'chip' && selReg === k) { setZone(k, (zoneOfKey(k) + 1) % 3); return; }
            selReg = k; selSi = null; if (REG[k]) openSi.add(REG[k].si); render();
        }
        else if (a === 'zk') setZone(k, Number(t.dataset.z));
        else if (a === 'zdef') { resetKey(k); saveTrip(); render(); }
        else if (a === 'zdel') { delete trip.zones[k]; selReg = null; saveTrip(); render(); }
        else if (a === 'sipick') { selSi = t.dataset.s; selReg = null; render(); }
        else if (a === 'zreset') { if (!confirm('지역 설정을 저장해 둔 기본값으로 되돌릴까?')) return; trip.zones = Object.assign({}, trip.def); selReg = null; selSi = null; saveTrip(); render(); toast('기본값으로 되돌렸어 ✅'); }
        else if (a === 'zsave') { if (!confirm('지금 설정을 기본값으로 저장할까?')) return; trip.def = Object.assign({}, trip.zones); saveTrip(); render(); toast('기본값으로 저장했어 ✅'); }
        else if (a === 'zfac') { if (!confirm('저장한 기본값을 지우고 처음 승인 기준으로 되돌릴까? (직접 추가한 지역도 지워져)')) return; trip.def = {}; trip.zones = {}; selReg = null; selSi = null; saveTrip(); render(); toast('승인 기준으로 되돌렸어 ✅'); }
        else if (a === 'sidef') {
            const si = t.dataset.s; Object.keys(REG).filter(q => REG[q].si === si).forEach(resetKey); saveTrip(); render();
        }
        else if (a === 'siset') {
            const z = Number(t.dataset.z), si = t.dataset.s;
            Object.keys(REG).filter(q => REG[q].si === si).forEach(q => { if (z === defZone(q)) delete trip.zones[q]; else trip.zones[q] = z; });
            Object.keys(trip.zones).filter(q => !REG[q] && q.split(' ')[0] === si).forEach(q => { trip.zones[q] = z; });
            saveTrip(); render();
        }
        else if (a === 'nradd') {
            const nm = $('#nrNm').value.trim(); if (!nm) { toast('지역 이름을 적어줘', true); return; }
            const key = $('#nrSi').value + ' ' + nm; trip.zones[key] = Number($('#nrZ').value); selReg = key; saveTrip(); render(); toast('추가했어 ✅');
        }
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
        document.documentElement.classList.remove('authWait');
        $('#tpApp').innerHTML = '<div class="sc-load" style="padding:80px;text-align:center">💰 출장비 불러오는 중…</div>';
        try { await Promise.all([loadTrip(), loadRefs()]); await loadMonth(); }
        catch (e) { console.error(e); $('#tpApp').innerHTML = '<div style="padding:60px;text-align:center">불러오지 못했어: ' + esc(e.message || e) + '</div>'; return; }
        render();
        document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.si) { if (d.open) openSi.add(d.dataset.si); else openSi.delete(d.dataset.si); } }, true);
        document.addEventListener('click', onClick);
        document.addEventListener('change', onChange);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = $('#tpAdd'); if (o) o.remove(); $('#tpRep').classList.remove('on'); } });
    }
    boot();
})();
