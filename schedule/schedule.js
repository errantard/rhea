(function () {
    'use strict';

    const SUPABASE_URL = 'https://ioqxulvuasjsabcvikug.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_ZDDxH_TUePOMfhVZCGY1pw_1mgtfK9G';
    const GUEST_EMAILS = ['guest@guest.com'];
    const ADMIN_EMAILS = ['rv@rv.com'];
    const MOBILE_MAX = 880;
    const DAY_KO = ['월', '화', '수', '목', '금', '토', '일'];
    const GRPS = ['A', 'B', 'C', 'D', 'E', 'F'];
    const KINDS = ['설치', 'AS', '회수', '방문', '기타', '이동'];
    const STATUS = ['예정', '완료'];
    const COMP_COLS = 'id,place_name,region_si,region_gu,install_address,install_location,contacts,status,memo_list,devices';
    const PART_COLS = 'id,name,kind,address,address_detail,contacts';
    const DASH = '../dashboard.html';
    const NAVER_KEY = 'c8b50rp3at';
    const GEO_KEY = 'rheaSchGeo';

    let sb = null;
    const me = { email: '', name: '', guest: false };
    let items = [], memos = [];
    const comps = new Map(), parts = new Map();
    let weekStart = mondayOf(new Date());
    let mSel = null;
    let openId = null;
    let ckOpen = {};
    let drag = null;
    let sheet = null;
    let ready = false;
    const mapPick = new Set();
    const VIEW_KEY = 'rheaSchView';
    let view = (() => { try { return localStorage.getItem(VIEW_KEY) === 'm' ? 'm' : 'w'; } catch (e) { return 'w'; } })();
    const W1_KEY = 'rheaSchW1';
    let pcW1 = (() => { try { return localStorage.getItem(W1_KEY) === '1'; } catch (e) { return false; } })();
    function setPcW1(v) { pcW1 = !!v; try { localStorage.setItem(W1_KEY, pcW1 ? '1' : '0'); } catch (e) { } }
    const MW_KEY = 'rheaSchMW';
    let mWeek = (() => { try { return localStorage.getItem(MW_KEY) === '1'; } catch (e) { return false; } })();
    function setMWeek(v) { mWeek = !!v; try { localStorage.setItem(MW_KEY, mWeek ? '1' : '0'); } catch (e) { } }
    let monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    let flashDay = null;
    const UI_KEY = 'rheaSchUI';
    const SKIP = '자동넘김';
    const SORT_KEY = 'rheaSchPoolSort';
    const SORTS = { old: '오래된순', new: '최신순', name: '이름순' };
    let poolSort = (() => { try { const v = localStorage.getItem(SORT_KEY); return SORTS[v] ? v : 'old'; } catch (e) { return 'old'; } })();
    function saveUI() {
        try { sessionStorage.setItem(UI_KEY, JSON.stringify({ d: todayISO(), ws: iso(weekStart), ms: iso(monthStart), sel: mSel, open: openId, y: Math.round(window.scrollY) })); } catch (e) { }
    }
    function loadUI() {
        try {
            const u = JSON.parse(sessionStorage.getItem(UI_KEY) || 'null');
            if (!u || u.d !== todayISO()) return null;
            weekStart = parseISO(u.ws); monthStart = parseISO(u.ms); mSel = u.sel || null; openId = u.open || null;
            return u;
        } catch (e) { return null; }
    }
    const KCLS = { 설치: 'k-in', AS: 'k-as', 회수: 'k-rt', 방문: 'k-vi', 기타: 'k-et', 이동: 'k-mv' };
    const HOLI = {
        '2026-01-01': '신정', '2026-02-16': '설날 연휴', '2026-02-17': '설날', '2026-02-18': '설날 연휴', '2026-03-01': '삼일절', '2026-03-02': '대체공휴일',
        '2026-05-01': '노동절', '2026-05-05': '어린이날', '2026-05-24': '부처님오신날', '2026-05-25': '대체공휴일', '2026-06-03': '지방선거', '2026-06-06': '현충일',
        '2026-07-17': '제헌절', '2026-08-15': '광복절', '2026-08-17': '대체공휴일', '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴',
        '2026-10-03': '개천절', '2026-10-05': '대체공휴일', '2026-10-09': '한글날', '2026-12-25': '성탄절',
        '2027-01-01': '신정', '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴', '2027-02-09': '대체공휴일', '2027-03-01': '삼일절',
        '2027-05-01': '노동절', '2027-05-03': '대체공휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일', '2027-07-17': '제헌절',
        '2027-07-19': '대체공휴일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일', '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴',
        '2027-10-03': '개천절', '2027-10-04': '대체공휴일', '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일'
    };

    const $ = (s, r) => (r || document).querySelector(s);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const isMobile = () => window.innerWidth <= MOBILE_MAX;
    const pad = (n) => String(n).padStart(2, '0');
    function iso(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); }
    function addDays(d, n) { const r = new Date(d.getFullYear(), d.getMonth(), d.getDate()); r.setDate(r.getDate() + n); return r; }
    function mondayOf(d) { const r = new Date(d.getFullYear(), d.getMonth(), d.getDate()); r.setDate(r.getDate() - (r.getDay() + 6) % 7); return r; }
    const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
    const todayISO = () => iso(new Date());
    const dowKo = (s) => DAY_KO[(parseISO(s).getDay() + 6) % 7];
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    const nowISO = () => new Date().toISOString();

    function toast(msg, err) {
        const t = $('#scToast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), err ? 3200 : 1800);
    }
    let syncBusy = 0;
    function setSync(state, msg) {
        const el = $('#scSync'); if (!el) return;
        el.className = 'sc-sync ' + (state || '');
        el.textContent = msg || (state === 'busy' ? '저장 중…' : state === 'err' ? '⚠ 저장 실패' : (isMobile() ? '' : '☁ 저장됨'));
    }

    const M_PHONE_RE = /(?:\+82[-.\s]?|\b0)(?:\d{1,2})[-.\s)]{0,2}\d{3,4}[-.\s]?\d{4}|\b1[5-9]\d{2}[-.\s]?\d{4}\b/g;
    function cleanName(t) {
        return String(t || '').replace(/[\/,;|·•:()\[\]~\-–—]+/g, ' ').replace(/(담당자|담당|연락처|휴대폰|핸드폰|전화|번호|tel|TEL|HP|hp)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 12);
    }
    function parsePhones(text) {
        const str = String(text || ''); const hits = []; let m; M_PHONE_RE.lastIndex = 0;
        while ((m = M_PHONE_RE.exec(str))) {
            let tel = m[0].replace(/[^\d+]/g, ''); if (tel.startsWith('+82')) tel = '0' + tel.slice(3);
            hits.push({ tel, shown: m[0].trim(), start: m.index, end: m.index + m[0].length });
        }
        const seg = (i) => ({ before: cleanName(str.slice(i ? hits[i - 1].end : 0, hits[i].start)), after: cleanName(str.slice(hits[i].end, i + 1 < hits.length ? hits[i + 1].start : str.length)) });
        const numberFirst = hits.length && !seg(0).before && !!seg(0).after;
        return hits.map((h, i) => { const g = seg(i); return { tel: h.tel, shown: h.shown, name: numberFirst ? g.after : (g.before || (i === hits.length - 1 ? g.after : '')) }; });
    }
    function phonesOf(it) {
        const seen = new Set(); const out = [];
        const add = (arr, tag) => arr.forEach(p => { if (!seen.has(p.tel)) { seen.add(p.tel); out.push(Object.assign(p, { tag })); } });
        if (it.target === 'company') {
            const c = comps.get(it.ref_id); if (!c) return out;
            (Array.isArray(c.contacts) ? c.contacts : []).forEach(x => add(parsePhones([x.tel, x.tel2].filter(Boolean).join(' / ')).map(p => Object.assign(p, { name: x.name || p.name || '' })), x.title || '담당'));
        } else if (it.target === 'partner') {
            const p = parts.get(it.ref_id); if (!p) return out;
            (Array.isArray(p.contacts) ? p.contacts : []).forEach(x => add(parsePhones([x.tel, x.tel2].filter(Boolean).join(' / ')).map(o => Object.assign(o, { name: x.name || o.name || '' })), x.title || '거래처'));
        }
        return out;
    }
    const kiosksOf = (c) => (Array.isArray(c.devices) ? c.devices : []).filter(x => !x.kind || x.kind === 'kiosk');
    const leaseLive = (c) => kiosksOf(c).filter(x => x.lease && !x.returned);
    const SI_SHORT = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북', 강원도: '강원', 강원특별자치도: '강원', 제주도: '제주', 제주특별자치도: '제주', 세종특별자치시: '세종' };
    function shortSi(s, g) { s = String(s || '').trim(); if (s.startsWith('전남광주')) return /^\S*구(\s|$)/.test(String(g || '').trim()) ? '광주' : '전남'; return SI_SHORT[s] || s.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '').trim(); }
    /* 임시 주소: 업체에 주소가 아직 없을 때 이 일정에만 적어두는 위치 (note = '임시주소:…'). 업체에 진짜 주소가 생기면 그쪽이 이김 */
    const TMP = '임시주소:';
    const isFullAddr = a => /(로|길|동|리|가)\s*(지하\s*|산\s*)?\d/.test(String(a || ''));
    const noAddr = ref => { const c = comps.get(ref); return !!c && !String(c.install_address || '').trim(); };
    const tmpOf = it => it.target === 'company' && String(it.note || '').startsWith(TMP) ? it.note.slice(TMP.length).trim() : '';
    function regionOfAddr(a) { const w = String(a).trim().split(/\s+/); return { si: shortSi(w[0], w[1]), gu: /(시|군|구)$/.test(w[1] || '') ? w[1] : '' }; }
    function infoOf(it) {
        if (it.target === 'company') {
            const c = comps.get(it.ref_id);
            const t = c && noAddr(it.ref_id) ? tmpOf(it) : '';
            if (t) {
                const r = isFullAddr(t) || !c.region_si ? regionOfAddr(t) : { si: shortSi(c.region_si, c.region_gu), gu: c.region_gu || '' };
                return { name: c.place_name || it.title || '(이름 없음)', si: r.si || '기타', gu: r.gu, addr: t, tmp: t, loc: '', ended: c.status === '종료', tag: leaseLive(c).length ? '임대' : '' };
            }
            if (c) return { name: c.place_name || it.title || '(이름 없음)', si: shortSi(c.region_si, c.region_gu) || '기타', gu: c.region_gu || '', addr: c.install_address || '', loc: c.install_location || '', ended: c.status === '종료', tag: leaseLive(c).length ? '임대' : '' };
        } else if (it.target === 'partner') {
            const p = parts.get(it.ref_id);
            if (p) { const a = String(p.address || ''); const w = a.split(/\s+/); return { name: p.name, si: shortSi(w[0], w[1]) || '기타', gu: w[1] || '', addr: [a, p.address_detail].filter(Boolean).join(' '), naviAddr: a, loc: '', tag: '거래처' }; }
        }
        const w = it.target === 'free' ? String(it.note || '').trim().split(/\s+/).filter(Boolean) : [];
        const full = /(로|길|동|리|가)\s+(지하\s+|산\s+)?\d/.test(w.join(' '));
        const gu = full ? (/(시|군|구)$/.test(w[1] || '') ? w[1] : '') : w.slice(1).join(' ');
        return { name: it.title || '(이름 없음)', si: shortSi(w[0], w[1]) || '기타', gu, addr: full ? w.join(' ') : '', loc: '', tag: '' };
    }
    const noReg = it => it.target === 'free' && it.status === '완료' && !String(it.note || '').trim();
    const RQ = '<span class="rq">지역 미확인</span>';
    const noteOf = (it) => (it.target === 'free' || tmpOf(it) ? '' : it.note || '');
    const regionText = (inf) => [inf.si === '기타' ? '' : inf.si, inf.gu].filter(Boolean).join(' ');
    function shortRegion(inf) {
        if (!inf.gu) return inf.si === '기타' ? '' : inf.si;
        const g = inf.gu.replace(/(시|군|구)$/, '');
        return g.length >= 2 ? g : [inf.si === '기타' ? '' : inf.si, inf.gu].filter(Boolean).join(' ');
    }
    function memoHtml(m) { return esc(m).replace(/\n+/g, ' ').replace(/\[([^\]]*)\]/g, '<b>[$1]</b>'); }
    function checksOf(it) {
        const out = [];
        String(it.memo || '').replace(/\[([^\]]*)\]/g, (_, inner) => { inner.split(/\s*\/\s*/).map(x => x.trim()).filter(Boolean).forEach(x => out.push(x)); return ''; });
        return [...new Set(out)];
    }

    function weekDays(start) {
        start = start || weekStart;
        const days = [0, 1, 2, 3, 4].map(i => iso(addDays(start, i)));
        [5, 6].forEach(i => { const d = iso(addDays(start, i)); if (d === todayISO() || items.some(x => x.day === d)) days.push(d); });
        return days;
    }
    function pcWeeks() {
        const starts = [weekStart, addDays(weekStart, 7)];
        const offs = [0, 1, 2, 3, 4].concat([5, 6].filter(i => starts.some(st => items.some(x => x.day === iso(addDays(st, i))))));
        return (pcW1 ? starts.slice(0, 1) : starts).map(st => offs.map(i => iso(addDays(st, i))));
    }
    const inWeek = (d) => d && d >= iso(weekStart) && d <= iso(addDays(weekStart, 6));
    function gridDays() {
        const s0 = addDays(monthStart, -monthStart.getDay());
        const last = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
        const n = Math.ceil((last + monthStart.getDay()) / 7) * 7;
        return Array.from({ length: n }, (_, i) => iso(addDays(s0, i)));
    }
    function rangeOf() {
        if (view === 'm') { const g = gridDays(); return [g[0], g[g.length - 1]]; }
        return [iso(weekStart), iso(addDays(weekStart, 13))];
    }
    const inRange = (d) => { const [a, b] = rangeOf(); return !!d && d >= a && d <= b; };
    const ymKey = (d) => iso(d).slice(0, 7);
    const monthLabel = () => `${monthStart.getFullYear()}년 ${monthStart.getMonth() + 1}월`;
    const byOrd = (a, b) => (a.ord - b.ord) || String(a.created_at).localeCompare(String(b.created_at));
    function dayList(d) { return items.filter(x => (d === null ? !x.day : x.day === d)).sort(byOrd); }
    function groupsOf(list) {
        const order = [], map = {};
        list.forEach(it => { const g = it.grp || ''; if (!map[g]) { map[g] = []; order.push(g); } map[g].push(it); });
        return order.map(g => ({ g, list: map[g] }));
    }
    function displayOrder(d) { return groupsOf(dayList(d)).flatMap(x => x.list); }
    function labelOf(it) {
        if (!it.grp || !it.day) return '';
        const same = displayOrder(it.day).filter(x => x.grp === it.grp);
        return it.grp + (same.indexOf(it) + 1);
    }
    function grpRegions(list) {
        const r = []; list.forEach(it => { const s = shortRegion(infoOf(it)); if (s && !r.includes(s)) r.push(s); });
        return r.slice(0, 3).join('·');
    }

    const isJwt = (e) => !!e && (e.code === 'PGRST301' || /jwt|token/i.test(String(e.message || e)));
    async function fresh(force) { try { if (force) await sb.auth.refreshSession(); else await sb.auth.getSession(); } catch (e) { } }
    async function loadItems() {
        const [from, to] = rangeOf();
        const [a, b] = await Promise.all([
            sb.from('sch_items').select('*').is('day', null),
            sb.from('sch_items').select('*').gte('day', from).lte('day', to)
        ]);
        if (a.error) throw a.error; if (b.error) throw b.error;
        items = (a.data || []).concat(b.data || []).filter(x => x.note !== SKIP);
    }
    async function loadAll() {
        const [r1, r2, r3] = await Promise.all([
            sb.from('sch_memos').select('*').order('ord', { ascending: true }),
            sb.from('companies').select(COMP_COLS),
            sb.from('partners').select(PART_COLS)
        ]);
        if (r1.error) throw r1.error;
        memos = (r1.data || []).sort((x, y) => (x.ord - y.ord) || String(x.created_at).localeCompare(String(y.created_at)));
        comps.clear(); (r2.data || []).forEach(c => comps.set(String(c.id), c));
        parts.clear(); (r3.data || []).forEach(p => parts.set(String(p.id), p));
        await loadItems();
    }
    async function save(table, rows, isNew) {
        if (me.guest) { toast('🔒 게스트는 보기만 할 수 있어요', true); return false; }
        rows = [].concat(rows); if (!rows.length) return true;
        syncBusy++; setSync('busy');
        try {
            for (const r of rows) {
                const body = Object.assign({}, r); delete body.id; delete body.created_at;
                body.updated_at = nowISO();
                const send = () => isNew ? sb.from(table).insert(Object.assign({}, body, { id: r.id })).select()
                                         : sb.from(table).update(body).eq('id', r.id).select();
                let { data, error } = await send();
                if (error && isJwt(error)) { await fresh(true); ({ data, error } = await send()); }
                if (error) throw error;
                if (!data || !data.length) throw new Error('저장 권한이 없거나 이미 지워진 일정이에요');
                Object.assign(r, data[0]);
            }
            syncBusy--; if (!syncBusy) setSync('');
            return true;
        } catch (e) {
            console.error(e); syncBusy--; setSync('err');
            toast('저장 실패: ' + (e.message || e), true);
            return false;
        }
    }
    async function remove(table, id) {
        if (me.guest) return false;
        setSync('busy');
        const del = () => sb.from(table).delete().eq('id', id);
        let { error } = await del();
        if (error && isJwt(error)) { await fresh(true); ({ error } = await del()); }
        if (error) { setSync('err'); toast('삭제 실패: ' + error.message, true); return false; }
        setSync(''); return true;
    }
    const pick = (it, keys) => keys.reduce((o, k) => (o[k] = it[k], o), { id: it.id });

    function vUl(n) {
        const h = document.querySelector('.v-head'), on = h && (h.querySelector('.v-np.as.active') || h.querySelector('.v-np.on'));
        if (!on || innerWidth <= 880) return;
        const r = on.getBoundingClientRect(), hr = h.getBoundingClientRect();
        if (!r.width) { if ((n || 0) < 10) setTimeout(() => vUl((n || 0) + 1), 200); return; }
        let u = h.querySelector('.v-ul'); if (!u) { u = document.createElement('i'); u.className = 'v-ul'; h.appendChild(u); }
        const x = Math.round(r.left - hr.left + 14), w = Math.round(r.width - 28);
        let p = null; try { p = JSON.parse(sessionStorage.getItem('rvUl')); } catch (e) { }
        u.style.transition = 'none'; u.style.left = (p ? p.x : x) + 'px'; u.style.width = (p ? p.w : w) + 'px'; void u.offsetWidth;
        u.style.transition = ''; requestAnimationFrame(() => { u.style.left = x + 'px'; u.style.width = w + 'px'; });
        try { sessionStorage.setItem('rvUl', JSON.stringify({ x, w })); } catch (e) { }
    }
    if (document.fonts) document.fonts.addEventListener('loadingdone', () => vUl()); // 글꼴이 늦게 뜨면 밑줄 다시 맞춤
    function render() {
        if (!ready) return;
        document.body.classList.toggle('m', isMobile());
        document.body.classList.toggle('v-pc', !isMobile());
        if (isMobile()) renderMobile(); else renderPC();
        vUl();
        saveUI();
    }

    const IC = {
        l: '<path d="M15 6l-6 6 6 6"/>', r: '<path d="M9 6l6 6-6 6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
        sort: '<path d="M8 4v16M8 4L4 8M8 4l4 4M16 20V4M16 20l-4-4M16 20l4-4"/>',
        print: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
        copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16a2 2 0 0 1-1-1.7V5a2 2 0 0 1 2-2h9.3A2 2 0 0 1 16 4"/>',
        fwd: '<path d="M4 12h15"/><path d="M13 6l6 6-6 6"/>',
        pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
        map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
        cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
        kit: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
        bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
    };
    const ic = (k) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
    function stats() {
        const mk = ymKey(monthStart);
        const wk = items.filter(x => view === 'm' ? x.day && x.day.slice(0, 7) === mk : isMobile() || pcW1 ? inWeek(x.day) : inRange(x.day));
        return { all: wk.length, done: wk.filter(x => x.status === '완료').length, none: items.filter(x => !x.day).length };
    }
    function weekLabel() {
        const a = weekStart, b = pcW1 ? parseISO(pcWeeks()[0].slice(-1)[0]) : addDays(weekStart, 11);
        return a.getMonth() === b.getMonth() ? `${a.getMonth() + 1}월 ${a.getDate()}일 ~ ${b.getDate()}일` : `${md(a)} ~ ${md(b)}`;
    }

    function renderPC() {
        const s = stats(), today = todayISO(), mo = view === 'm';
        const arrow = (act, n, tip, k) => `<button class="nb ar" data-act="${act}" data-n="${n}" title="${tip}">${ic(k)}</button>`;
        const nav = mo
            ? `${arrow('mo', -1, '지난달', 'l')}<b>${monthLabel()}</b>${arrow('mo', 1, '다음 달', 'r')}<button class="nb" data-act="today" title="오늘이 있는 달로">오늘</button>`
            : `${arrow('wk', -1, '지난주', 'l')}<b>${weekLabel()}</b>${arrow('wk', 1, '다음 주', 'r')}<button class="nb" data-act="today" title="오늘이 있는 주로">오늘</button>`;
        const asN = [...comps.values()].filter(c => c.status === '요청').length;
        $('#scApp').innerHTML = `
<div class="v-top">
        <nav class="v-rail" aria-label="바로가기">
            <a class="v-ri" href="${DASH}" title="처음 화면"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg></a>
            <a class="v-ri" href="${DASH}" title="업체관리"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/></svg></a>
            <span class="v-ri on" title="일정관리"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span>
            ${isMobile() ? '' : `<a class="v-ri" href="${DASH}#partners" title="거래처 수첩"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 13a3 3 0 1 0-6 0"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><circle cx="12" cy="8" r="2"/></svg></a>`}
            <a class="v-ri" href="${DASH}" title="AS 요청 (업체관리에서 모아보기)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/></svg></a>
            <a class="v-ri" id="railTrip" href="../trip/" title="출장비 (지방 출장비 정산)"${me.admin ? '' : ' hidden'}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg></a>
            <div class="v-fill"></div>
            <a class="v-ri" href="${DASH}" title="설정 (업체관리에서)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg></a>
        </nav>
        <header class="v-head">
            <a class="v-brand" href="${DASH}" title="업체관리로"><span class="v-emb"><img class="v-logo" src="../assets/logo-shield.png?v=491" alt=""><span class="v-sheen"></span></span><span class="v-wm"><b>RHEAVISION</b><i>COMMAND LEDGER</i></span></a>
            <a class="v-np" href="${DASH}"><span class="v-pi"><svg class="ic ic-building" viewBox="0 0 24 24" aria-hidden="true"><path class="ic-f" d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4zm11-9h3a2 2 0 0 1 2 2v7h-5v-9z"/><path d="M3 20h18M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14M15 11h3a2 2 0 0 1 2 2v7"/><path d="M8 8h2M8 12h2M8 16h2M17 15h1"/></svg></span><span class="v-lb">업체관리</span></a>
            <span class="v-np on"><span class="v-pi"><svg class="ic ic-calendar" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="3" y="5" width="18" height="16" rx="2.5"/><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18"/><path class="rings" d="M8 3v4M16 3v4"/><circle cx="15" cy="15" r="1.4"/></svg></span><span class="v-lb">일정관리</span></span>
            ${isMobile() ? '' : `<a class="v-np" href="${DASH}#partners" title="거래처 수첩 (업체관리에서 열려요)"><span class="v-pi"><svg class="ic ic-directory" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="4" y="3" width="14" height="18" rx="2"/><rect x="4" y="3" width="14" height="18" rx="2"/><circle cx="11" cy="9.5" r="2.2"/><path d="M7.5 16.5c.6-2 2-3 3.5-3s2.9 1 3.5 3"/><path d="M18 7h2M18 12h2M18 17h2"/></svg></span><span class="v-lb">거래처</span></a>`}
            <a class="v-np as${asN ? '' : ' is-empty'}" href="${DASH}" title="AS 요청 업체 (업체관리에서 모아보기)"><span class="v-pi"><svg class="ic ic-wrench" viewBox="0 0 24 24" aria-hidden="true"><g class="body"><path class="ic-f" d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/><path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5 2.6-2.6z"/></g></svg></span><span class="v-lb">AS 요청</span>${asN ? `<span class="v-bdg">${asN}</span>` : ''}</a>
            <div class="v-sp"></div>
            <span class="sc-sync" id="scSync">☁ 저장됨</span>
            ${RheaTools.html(DASH)}
        </header>
        </div>
        <div class="sc-main">
            <section class="sc-pool" data-drop="none">${poolHtml()}</section>
            <div class="sc-tabrow">
                <div class="sc-tabs">${[['w1', '주간1', !mo && pcW1, '이번 주 월~금만 길게'], ['w2', '주간2', !mo && !pcW1, '두 주 한 번에'], ['m', '월간', mo, '한 달']].map(([v, t, on, tip]) => `<button class="sc-tb${on ? ' on' : ''}" data-act="view" data-v="${v}" title="${tip}">${t}${on ? `<b>${s.all}</b>` : ''}</button>`).join('')}</div>
                <div class="sc-sum"><em>일정 현황</em><span>완료<b>${s.done}</b></span><span>남음<b>${s.all - s.done}</b></span><span>날짜 미정<b>${s.none}</b></span></div>
            </div>
            <div class="sc-right">
                <div class="sc-tool">
                    <div class="sc-wk">${nav}</div>
                    <div class="sc-sp"></div>
                    <button class="nb${mo ? ' inv' : ''}" data-act="copy" title="카톡·업무보고용 글자로 복사">${ic('copy')}복사</button>
                    <button class="nb w-only${mo ? ' inv' : ''}" data-act="carry" title="이번 주 미완료 일정을 다음 주 같은 요일로">${ic('fwd')}다음 주로</button>
                    <button class="nb" data-act="print" title="${mo ? '월간 일정 인쇄 (주 고르기)' : '보이는 두 주 그대로 A4 한 장 인쇄'} · PDF 저장">${ic('print')}인쇄</button>
                    <button class="nb w-only" data-act="bases" title="지도에 ★로 뜨는 회사·집 (출발·도착)">${ic('pin')}기준점</button>
                    <button class="nb gold w-only" data-act="add" data-day="">${ic('plus')}새 일정</button>
                </div>
                ${mo ? monthHtml(today) : `<div class="sc-weeks">${pcWeeks().map(ds => `<div class="sc-board" style="--cols:${ds.length}">${ds.map(d => dayHtml(d, d === today)).join('')}</div>`).join('')}</div>`}
                <div class="sc-memo"><h4>${ic('bell')}잊지 말 것</h4>${memoBar()}<button class="mi-add w-only" data-act="memo-add">＋ 추가</button></div>
            </div>
        </div>`;
        if (mo) fitMonth();
        if (flashDay) { const f = document.querySelector(`[data-drop="${flashDay}"]`); if (f) f.classList.add('flash'); flashDay = null; }
    }
    function moChip(it) {
        const inf = infoOf(it);
        const st = it.status === '완료' ? 'st-done' : '', nr = noReg(it) ? ' nr' : '';
        const tip = [it.time, inf.name, it.kind, it.memo].filter(Boolean).join(' · ');
        return `<div class="mo-it ${KCLS[it.kind] || 'k-et'} ${st}${nr}" data-id="${it.id}" data-act="edit" ${me.guest ? '' : 'draggable="true"'} title="${esc(tip)}"><span class="nm">${esc(inf.name)}</span>${noReg(it) ? RQ : ''}${it.kind ? `<span class="mo-k">${esc(it.kind)}</span>` : ''}</div>`;
    }
    function monthHtml(today) {
        const mk = ymKey(monthStart);
        const cells = gridDays().map(d => {
            const dt = parseISO(d), dw = dt.getDay(), hol = HOLI[d], list = displayOrder(d);
            const cls = [d.slice(0, 7) !== mk ? 'out' : '', d === today ? 'today' : '', dw === 0 || hol ? 'red' : dw === 6 ? 'sat' : ''].join(' ');
            return `<div class="mo-c ${cls}" data-drop="${d}" data-act="mo-day" data-day="${d}">
                <div class="mo-h"><span class="mo-n">${dt.getDate()}</span>${hol ? `<span class="mo-hol">${esc(hol)}</span>` : ''}${d === today ? '<span class="sc-tchip">오늘</span>' : ''}<button class="mo-add w-only" data-act="add" data-day="${d}" title="이 날 일정 추가">＋</button></div>
                <div class="mo-b">${list.map(moChip).join('')}<button class="mo-more" data-act="mo-day" data-day="${d}" hidden></button></div></div>`;
        }).join('');
        const leg = Object.keys(KCLS).map(k => `<span class="${KCLS[k]}"><i></i>${k}</span>`).join('');
        return `<div class="sc-month">
            <div class="mo-top"><span class="mo-tip">빈 곳 누르면 그 주 주간 보기 · 끌어서 날짜 옮기기</span><span class="mo-leg">${leg}</span></div>
            <div class="mo-wk">${['일', '월', '화', '수', '목', '금', '토'].map(x => `<span>${x}</span>`).join('')}</div>
            <div class="mo-grid">${cells}</div></div>`;
    }
    function fitMonth() {
        document.querySelectorAll('.mo-c').forEach(c => {
            const b = c.querySelector('.mo-b'), more = c.querySelector('.mo-more'); if (!b || !more) return;
            const chips = [...b.querySelectorAll('.mo-it')];
            chips.forEach(x => { x.hidden = false; }); more.hidden = true;
            let n = 0;
            while (b.scrollHeight > b.clientHeight + 1 && n < chips.length) { n++; chips[chips.length - n].hidden = true; more.hidden = false; more.textContent = `+${n}건 더`; }
        });
    }
    function sortPool(list) {
        const t = (x) => String(x.created_at || '');
        const f = poolSort === 'new' ? (a, b) => t(b).localeCompare(t(a)) : poolSort === 'name' ? (a, b) => infoOf(a).name.localeCompare(infoOf(b).name, 'ko') : (a, b) => (t(a) ? 0 : 1) - (t(b) ? 0 : 1) || t(a).localeCompare(t(b));
        return list.slice().sort(f);
    }
    const sortBtn = (cls, mark = '↕ ') => `<button class="${cls}" data-act="pool-sort" title="날짜 미정 정렬 바꾸기">${mark}${SORTS[poolSort]}</button>`;
    function poolHtml() {
        const list = sortPool(dayList(null));
        const regs = {}; list.forEach(it => { const r = infoOf(it).si; (regs[r] = regs[r] || []).push(it); });
        const keys = Object.keys(regs);
        const body = list.length ? keys.map(k => `<div class="sc-reg"><span>${esc(k)}</span><span>${regs[k].length}</span></div>` + regs[k].map(poolRow).join('')).join('')
            : `<div class="sc-pempty">날짜 안 정한 곳이 여기 모여.<br>요일 칸으로 끌어다 놓으면 일정이 돼.</div>`;
        return `<div class="sc-ph"><div class="sc-phero"><h3>날짜 미정<small>${list.length}곳</small></h3><p>끌어서 요일 칸에 놓으면 일정이 돼</p></div>
            <div class="sc-ptools w-only"><button class="sc-psearch" data-act="add" data-day="none">${ic('search')}검색해서 넣기</button>${sortBtn('sc-pbtn sc-psort', ic('sort'))}<button class="sc-pbtn" data-act="import" title="임대 기간이 끝난 회수대기 업체 골라서 넣기">${ic('box')}회수대기</button></div></div>
            <div class="sc-plist">${body}</div>
            ${list.length ? `<div class="sc-pmap"><button class="sc-pbtn map" data-act="map" data-day="none">${ic('map')}${mapPick.size ? `고른 ${mapPick.size}곳 지도` : '전체 지도'}</button>${mapPick.size ? `${me.guest ? '' : `<button class="sc-pbtn" data-act="bulk-mv">${ic('cal')}날짜 옮기기</button>`}<button class="sc-pbtn" data-act="map-clear">체크 풀기</button>` : ''}</div>` : ''}
            <div class="sc-phint">업체관리 AS 요청은 자동으로 들어와 · 체크 = 지도에서 볼 곳</div>`;
    }
    function poolRow(it) {
        const inf = infoOf(it);
        const tag = it.kind ? `<span class="tg ty ${KCLS[it.kind] || ''}">${esc(it.kind)}</span>` : (inf.tag === '거래처' ? '<span class="tg pt">거래처</span>' : '');
        return `<div class="sc-pi " data-id="${it.id}" ${me.guest ? '' : 'draggable="true"'} data-act="edit" title="${esc(it.memo || '')}"><label class="mpk" data-act="mpk" title="지도로 볼 곳"><input type="checkbox" class="mp" data-act="map-pick" data-id="${it.id}" ${mapPick.has(it.id) ? 'checked' : ''}></label><button class="pg ${it.grp ? 'g-' + it.grp + ' on' : ''}" data-act="pgrp" data-id="${it.id}" title="그룹 고르기 (가까운 곳끼리 묶기)" ${me.guest ? 'disabled' : ''}>${it.grp || '+'}</button><span class="nm">${esc(inf.name)}</span><span class="rg">${esc(shortRegion(inf))}</span>${inf.tmp ? (me.guest ? '<span class="tmpbt">임시</span>' : `<button type="button" class="tmpbt" data-act="tmpfix" data-id="${it.id}">임시</button>`) : ''}${tag}</div>`;
    }
    function ckHtml(d, cls) {
        const lines = [];
        dayList(d).forEach(it => { if (it.status !== '완료') checksOf(it).forEach(t => lines.push({ it, t, ok: !!(it.chk || {})[t] })); });
        if (!lines.length) return '';
        const ok = lines.filter(l => l.ok).length, all = ok === lines.length;
        const left = lines.filter(l => !l.ok).map(l => l.t);
        return `<div class="${cls} ${all ? 'all' : ''} ${ckOpen[d] ? 'open' : ''}" data-ck="${d}">
            <button data-act="ck-toggle" data-day="${d}">${ic('kit')} 출발 전 <span class="bar"><i style="width:${Math.round(ok / lines.length * 100)}%"></i></span>${ok}/${lines.length}<span class="t">${all ? '✓ 다 챙김' : esc(left.join(' · '))}</span>${cls === 'm-ck' ? '<span>▾</span>' : ''}</button>
            <div class="sc-ckl">${lines.map(l => `<label class="${l.ok ? 'ok' : ''}"><input type="checkbox" ${l.ok ? 'checked' : ''} ${me.guest ? 'disabled' : ''} data-act="ck" data-id="${l.it.id}" data-k="${esc(l.t)}"><span>${esc(l.t)}</span><small>${esc(infoOf(l.it).name)}</small></label>`).join('')}</div></div>`;
    }
    function dayHtml(d, isToday) {
        const list = dayList(d), done = list.filter(x => x.status === '완료').length;
        const dt = parseISO(d);
        const body = list.length ? groupsOf(list).map(g => grpBox(g, d)).join('') : `<div class="sc-dempty">${me.guest ? '일정 없음' : '여기로 끌어다 놓기'}</div>`;
        const hol = HOLI[d];
        return `<div class="sc-day ${isToday ? 'today' : ''} ${hol ? 'hol' : ''}" data-drop="${d}">
            <div class="sc-dh"><span class="sc-dw">${dowKo(d)}</span><span class="sc-dd">${md(dt)}</span>${hol ? `<span class="sc-hol">${esc(hol)}</span>` : ''}${isToday ? '<span class="sc-tchip">오늘</span>' : ''}<span class="sc-cnt">${list.length ? (done ? done + '/' : '') + list.length + '건' : ''}</span>${list.length ? `<button class="sc-dmap" data-act="map" data-day="${d}" title="이 날 동선 지도">${ic('map')}</button>` : ''}<button class="sc-plus w-only" data-act="add" data-day="${d}" title="이 날 일정 추가">${ic('plus')}</button></div>
            ${ckHtml(d, 'sc-ck')}
            <div class="sc-db">${body}</div></div>`;
    }
    function grpBox(g, d) {
        const cls = g.g ? 'g-' + g.g : 'g-N';
        const head = g.g ? `<div class="sc-gh"><span class="sc-gl">${g.g}</span><span class="rg">${esc(grpRegions(g.list))}</span></div>` : '';
        return `<div class="sc-grp ${cls}" data-g="${g.g}">${head}${g.list.map((it, i) => pcCard(it, g.g ? g.g + (i + 1) : '')).join('')}</div>`;
    }
    function pcCard(it, lab) {
        const inf = infoOf(it);
        const st = it.status === '완료' ? 'st-done' : '', nr = noReg(it) ? ' nr' : '';
        const badge = it.kind ? `<span class="tg ty ${KCLS[it.kind] || ''}">${esc(it.kind)}</span>` : (inf.tag === '거래처' ? '<span class="tg pt">거래처</span>' : '');
        const mark = it.status === '완료' ? `<span class="okc" title="완료">${ic('check')}</span>` : (lab ? `<span class="gl2">${lab}</span>` : '');
        const tip = [it.memo, noteOf(it)].filter(Boolean).join('\n');
        return `<div class="sc-card ${st}${nr}" data-id="${it.id}" ${me.guest ? '' : 'draggable="true"'} data-act="edit"${tip ? ` title="${esc(tip)}"` : ''}>
            <div class="l1">${mark}<span class="nm">${esc(inf.name)}</span>${badge}</div>
            <div class="l2"><span class="rg">${noReg(it) ? RQ : esc(regionText(inf) || '')}</span>${inf.tmp && !me.guest ? `<button type="button" class="tmpbt" data-act="tmpfix" data-id="${it.id}">임시</button>` : inf.tmp ? '<span class="tmpbt">임시</span>' : ''}${it.time ? `<span class="mt">${esc(it.time)}</span>` : ''}${it.memo ? `<span class="jb">${esc(it.memo.replace(/\s*\n+\s*/g, ' · '))}</span>` : ''}</div></div>`;
    }
    let memoOpen = false; // PC 띠: 끝낸 메모 펼침
    function memoBar() {
        const done = memos.filter(m => m.done).length;
        return memoChips(memos.filter(m => !m.done))
            + (done ? `<button class="mi-more" data-act="memo-more" aria-expanded="${memoOpen}">완료 ${done} ${memoOpen ? '▴' : '▾'}</button>` : '')
            + (memoOpen ? memoChips(memos.filter(m => m.done)) : '');
    }
    function memoChips(list = memos) {
        return list.map(m => `<span class="mi ${m.done ? 'ok' : ''}" data-mid="${m.id}"><input type="checkbox" ${m.done ? 'checked' : ''} ${me.guest ? 'disabled' : ''} data-act="memo-done" data-id="${m.id}"><span data-act="memo-edit" data-id="${m.id}" title="눌러서 고치기">${esc(m.text)}</span><button class="x w-only" data-act="memo-del" data-id="${m.id}" title="지우기">✕</button></span>`).join('');
    }

    /* ---------- 폰 머리줄: 업체관리와 같은 윗줄(방패 · 일정관리) + 네이비 띠(주/달 이동 · 요일) ---------- */
    const MI = {
        cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
        pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
        l: '<path d="M15 5l-7 7 7 7"/>', r: '<path d="M9 5l7 7-7 7"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>',
        bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>',
        map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>',
    };
    const mi = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MI[k]}</svg>`;
    const TEL = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/><path d="M13.5 7a4.4 4.4 0 0 1 4 4M13.5 3a8.6 8.6 0 0 1 8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>';
    const WNTH = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
    const weekMid = (st) => addDays(st, 3);
    function mHead(sub) {
        const mo = view === 'm', wk = !mo && mWeek, today = todayISO();
        let small, big, here;
        if (mo) {
            small = `${monthStart.getFullYear()}년`; big = `${monthStart.getMonth() + 1}월`;
            here = ymKey(monthStart) === today.slice(0, 7) && (!mSel || mSel === 'none' || mSel === today) ? '이번달' : '';
        } else {
            const mid = weekMid(weekStart), cur = iso(weekStart) === iso(mondayOf(new Date()));
            small = `${mid.getMonth() + 1}월 ${WNTH[Math.ceil(mid.getDate() / 7) - 1]} 주`;
            big = `${md(weekStart)} - ${md(addDays(weekStart, 6))}`;
            here = cur && (wk || mSel === today || !weekDays().includes(today)) ? '이번주' : '';
        }
        const nav = (n, k, tip) => `<button class="mh-arr" data-act="${mo ? 'mo' : 'wk'}" data-n="${n}" aria-label="${tip}">${mi(k)}</button>`;
        return `<header class="sc-head">
            <div class="mh-top"><a class="mh-brand" href="${DASH}" aria-label="메뉴"><img src="../assets/logo-shield.png?v=491" alt=""><span><small>RHEAVISION</small><strong>일정관리</strong></span></a>
                <span class="sc-sync" id="scSync"></span>
                <span class="m-vseg"><button class="${!mo && !wk ? 'on' : ''}" data-act="mview" data-v="d">일</button><button class="${wk ? 'on' : ''}" data-act="mview" data-v="w">주</button><button class="${mo ? 'on' : ''}" data-act="mview" data-v="m">월</button></span>
                <button class="mh-menu" data-act="menu" aria-label="메뉴">⋯</button></div>
            <div class="mh-band"><div class="mh-nav">${nav(-1, 'l', mo ? '지난달' : '지난주')}<div class="mh-wk"><small>${small}</small><b>${big}</b>${here ? `<i>(${here})</i>` : '<button data-act="today">오늘로</button>'}</div>${nav(1, 'r', mo ? '다음 달' : '다음 주')}</div>${sub || ''}</div></header>`;
    }
    function fabHtml(day) {
        const n = memos.filter(m => !m.done).length, badge = n ? `<span class="n">${n}</span>` : '';
        const bell = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2c.8 0 1.4.6 1.4 1.4v.6a6.3 6.3 0 0 1 4.9 6.2v3.9l1.7 2.4c.5.7 0 1.6-.8 1.6H4.8c-.8 0-1.3-.9-.8-1.6l1.7-2.4v-3.9a6.3 6.3 0 0 1 4.9-6.2v-.6c0-.8.6-1.4 1.4-1.4zM9.6 19.6h4.8a2.4 2.4 0 0 1-4.8 0z"/></svg>';
        const cal = '<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="16" height="14.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2.5 9h16" stroke="currentColor" stroke-width="2"/><path d="M7 2.5v4M14 2.5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 12h2M10 12h2M6 15.5h2M10 15.5h2" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="5" fill="#E8B54A" stroke="#0D2347" stroke-width="1.2"/><path d="M18 15.6v4.8M15.6 18h4.8" stroke="#0D2347" stroke-width="1.8" stroke-linecap="round"/></svg>';
        return `<div class="m-fabw" id="mFab"><div class="m-fabm"><button class="m-fp" data-act="fab-memo" aria-label="잊지 말 것">${bell}<i></i><span>잊지말것</span>${badge}</button>${me.guest ? '' : `<button class="m-fp" data-act="fab-add" data-day="${day}" aria-label="일정 추가">${cal}<i></i><span>일정추가</span></button>`}</div><button class="m-fab" data-act="fab" aria-label="일정 추가 · 잊지 말 것"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>${badge}</button></div>`;
    }
    /* 일간 목록 = 왼쪽 시간 · 세로줄 · 카드 */
    function mLine(list, dated) {
        // 날짜 있는 날 = 넣은 순서 그대로 · 날짜 미정 = PC처럼 정렬 뒤 시·도별 묶음
        if (dated) return list.map((it, i) => mCard(it, i + 1)).join('');
        const regs = {}; sortPool(list).forEach(it => { const r = infoOf(it).si; (regs[r] = regs[r] || []).push(it); });
        return Object.keys(regs).map(k => `<div class="m-reg"><span>${esc(k)}</span><span>${regs[k].length}</span></div>` + regs[k].map(it => mCard(it, 0)).join('')).join('');
    }
    function renderMWeek() {
        const today = todayISO(), days = weekDays();
        const all = days.flatMap(d => dayList(d)), done = all.filter(x => x.status === '완료').length, none = dayList(null).length;
        const body = days.map(d => {
            const list = displayOrder(d), hol = HOLI[d], dt = parseISO(d), dw = dt.getDay();
            const rows = list.map(it => {
                const inf = infoOf(it), lab = labelOf(it);
                const st = it.status === '완료' ? 'st-done' : '';
                return `<button class="mw-it ${st} ${it.grp ? 'g-' + it.grp : 'g-N'}" data-act="mw-open" data-id="${it.id}" data-day="${d}">${lab ? `<span class="gl2">${lab}</span>` : ''}<span class="nm">${esc(inf.name)}</span>${it.kind ? `<span class="mw-k ${KCLS[it.kind] || 'k-et'}">${it.status === '완료' ? '✓ ' : ''}${esc(it.kind)}</span>` : (it.status === '완료' ? '<span class="mw-k k-et">✓</span>' : '')}<span class="rg">${esc(shortRegion(inf))}</span></button>`;
            }).join('');
            return `<section class="mw-day ${d === today ? 'td' : ''} ${list.length ? '' : 'empty'}"><button class="mw-h ${dw === 0 || hol ? 'red' : dw === 6 ? 'sat' : ''}" data-act="m-day-go" data-day="${d}"><b>${dowKo(d)}</b><span>${md(dt)}</span>${hol ? `<em>${esc(hol)}</em>` : ''}${d === today ? '<span class="sc-tchip">오늘</span>' : ''}<small>${list.length ? list.length + '건' : '일정 없음'}</small><i>›</i></button>${rows}</section>`;
        }).join('');
        $('#scApp').innerHTML = `
        ${mHead(`<div class="m-wsub">이 주 <b>${all.length}</b>건 · 완료 <b>${done}</b>${all.length - done ? ` · 남은 <b>${all.length - done}</b>` : ''}</div>`)}
        <div class="m-list">${body}${none ? `<button class="mw-none" data-act="m-day-go" data-day="none">${mi('cal')}<span>날짜 미정 <b>${none}</b>곳</span><i>›</i></button>` : ''}</div>
        ${fabHtml('none')}`;
    }
    function renderMobile() {
        if (view === 'w' && mWeek) return renderMWeek();
        const mo = view === 'm', today = todayISO();
        const days = mo ? gridDays() : weekDays();
        if (!mSel || (mSel !== 'none' && !days.includes(mSel))) mSel = mo ? (today.slice(0, 7) === ymKey(monthStart) ? today : iso(monthStart)) : days.includes(today) ? today : days[0];
        const sel = mSel === 'none' ? null : mSel;
        const list = dayList(sel);
        const done = list.filter(x => x.status === '완료').length;
        const undated = dayList(null).length;
        // 월 보기 머리도 주 보기와 같은 높이 (요약 한 줄)
        const inMonth = mo ? gridDays().filter(d => d.slice(0, 7) === ymKey(monthStart)).flatMap(d => dayList(d)) : [];
        const mDone = inMonth.filter(x => x.status === '완료').length;
        const tabs = mo ? `<div class="m-wsub">이 달 <b>${inMonth.length}</b>건 · 완료 <b>${mDone}</b>${inMonth.length - mDone ? ` · 남은 <b>${inMonth.length - mDone}</b>` : ''}</div>` : `<div class="m-tabs">${days.map(d => {
            const n = dayList(d).length, dt = parseISO(d), red = dt.getDay() === 0 || HOLI[d];
            return `<button class="m-tab ${d === mSel ? 'on' : ''} ${d === today ? 'td' : ''} ${red ? 'red' : ''}" data-act="m-day" data-day="${d}"><b>${dowKo(d)}</b><span>${md(dt)}</span><em class="${n ? '' : 'z'}">${n}</em></button>`;
        }).join('')}<button class="m-tab ${mSel === 'none' ? 'on' : ''}" data-act="m-day" data-day="none"><b>미정</b><span>날짜</span><em class="${undated ? '' : 'z'}">${undated}</em></button></div>`;
        const empty = `<div class="m-empty">${sel ? '이 날은 일정이 없어.' : '날짜 안 정한 곳이 없어.'}${me.guest ? '' : '<br>아래 [일정 추가]로 넣어줘.'}</div>`;
        const body = !list.length ? empty : `<div class="m-tl">${mLine(list, !!sel)}</div>`;
        const dayTitle = `<div class="m-dt"><b>${sel ? `${dowKo(sel)} ${md(parseISO(sel))}` : '날짜 미정'}</b>${sel && HOLI[sel] ? `<em>${esc(HOLI[sel])}</em>` : ''}${sel === today ? '<span>오늘</span>' : ''}<small>${list.length}건${done ? ` · 완료 ${done}` : ''}</small>${list.length ? `<button class="m-map" data-act="map" data-day="${sel || 'none'}">${mi('map')}동선 지도</button>` : ''}</div>`;
        $('#scApp').innerHTML = `
        ${mHead(tabs)}
        ${mo ? mMonthHtml(today) : ''}
        <div class="m-list">${dayTitle}${!sel && list.length ? `<div class="m-sortrow">${sortBtn('m-sort')}</div>` : ''}${sel ? ckHtml(sel, 'm-ck') : ''}${body}</div>
        ${fabHtml(sel || 'none')}`;
    }
    function mMonthHtml(today) {
        const mk = ymKey(monthStart);
        const cells = gridDays().map(d => {
            const dt = parseISO(d), dw = dt.getDay(), list = dayList(d);
            const cls = [d.slice(0, 7) !== mk ? 'out' : '', d === today ? 'td' : '', d === mSel ? 'on' : '', dw === 0 || HOLI[d] ? 'red' : dw === 6 ? 'sat' : ''].join(' ');
            const dots = list.slice(0, 4).map(it => `<i class="${it.status === '완료' ? 'dn' : KCLS[it.kind] || 'k-et'}"></i>`).join('') + (list.length > 4 ? '<em>+</em>' : '');
            return `<button class="m-mc ${cls}" data-act="m-day" data-day="${d}"><b>${dt.getDate()}</b><span class="m-dots">${dots}</span></button>`;
        }).join('');
        const none = dayList(null).length;
        return `<div class="m-mo"><div class="mo-wk">${['일', '월', '화', '수', '목', '금', '토'].map(x => `<span>${x}</span>`).join('')}</div><div class="m-mg">${cells}</div>
            <div class="m-mo-ft"><button class="m-none ${mSel === 'none' ? 'on' : ''}" data-act="m-day" data-day="none">날짜 미정 ${none}곳</button></div></div>`;
    }
    /* 카드 오른쪽 화살표: 접힌 카드 ⌄(테두리 없이) · 펼친 카드 ⌃(연한 동그라미). 누르는 곳은 머리줄 전체 */
    const FOLD = '<span class="fold" role="img" aria-label="접기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15.5L12 8.5l7 7"/></svg></span>';
    const UNFOLD = '<span class="unfold" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8.5L12 15.5l7-7"/></svg></span>';
    function mCard(it, n) {
        const inf = infoOf(it), open = openId === it.id, done = it.status === '완료';
        const st = done ? 'st-done' : '';
        const kname = it.kind || (inf.tag === '거래처' ? '거래처' : ''), kc = KCLS[it.kind] || '';
        const dot = done ? '<b class="ok">✓</b>' : `<b class="${kc}">${n || ''}</b>`;
        const rg = regionText(inf) || '', memo = String(it.memo || noteOf(it) || '').trim().split('\n')[0];
        let ex = '';
        if (open) {
            const ph = phonesOf(it), p0 = ph[0];
            const sub = p0 ? [p0.name ? p0.tag : '', ph.length > 1 ? '▾' : ''].filter(Boolean).join(' ') : '';
            const who = p0 ? `<span class="who${(p0.name || p0.tag).length > 3 ? ' long' : ''}"><b>${esc(p0.name || p0.tag)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>` : '';
            const callBtn = p0 ? (ph.length > 1 ? `<button class="bt call" data-act="call" data-id="${it.id}">${TEL}${who}</button>` : `<a class="bt call" href="tel:${p0.tel}">${TEL}${who}</a>`) : `<span class="bt call off">${TEL}번호 없음</span>`;
            const naviAddr = inf.naviAddr || inf.addr;
            const navi = naviAddr ? `<a class="bt navi" href="https://map.naver.com/p/search/${encodeURIComponent(naviAddr)}" target="_blank" rel="noopener" aria-label="네이버지도"><span class="who"><b>지도</b><small>네이버</small></span></a>` : '<span class="bt navi off" aria-label="네이버지도"><span class="who"><b>지도</b><small>네이버</small></span></span>';
            const kakao = naviAddr ? `<button class="bt kakao" data-act="kakao1" data-id="${it.id}" aria-label="카카오내비"><span class="who"><b>내비</b><small>카카오</small></span></button>` : '<span class="bt kakao off" aria-label="카카오내비"><span class="who"><b>내비</b><small>카카오</small></span></span>';
            const det = it.target === 'company' && comps.has(it.ref_id) ? `<a class="bt det" href="${DASH}?open=${encodeURIComponent(it.ref_id)}">상세</a>` : '<span class="bt det off">상세</span>';
            ex = `<div class="ex">
                ${it.memo ? `<div class="sc-job">${esc(it.memo).replace(/\[([^\]]*)\]/g, '<b>[$1]</b>')}</div>` : ''}
                ${p0 ? `<div class="r"><span class="k">${esc(p0.tag)}</span><span>${esc(p0.name)} · ${esc(p0.shown)}${ph.length > 1 ? ` <small style="color:#8792A2">외 ${ph.length - 1}</small>` : ''}</span></div>` : ''}
                ${inf.addr ? `<div class="r"><span class="k">주소</span><span>${esc(inf.addr)}${inf.loc ? ' · ' + esc(inf.loc) : ''} ${inf.tmp && !me.guest ? `<button type="button" class="tmpbt" data-act="tmpfix" data-id="${it.id}">임시</button>` : inf.tmp ? '<span class="tmpbt">임시</span>' : ''}</span></div>` : ''}
                ${it.target === 'company' && comps.has(it.ref_id) ? asRow(it.ref_id) : ''}
                ${noteOf(it) ? `<div class="r note"><span class="k">메모</span><span>${esc(noteOf(it))}</span></div>` : ''}
                <div class="m-btns">${callBtn}${navi}${kakao}</div>
                <div class="m-btns2 w-only">${det}<button class="bt" data-act="move" data-id="${it.id}" aria-label="날짜 옮기기">${mi('cal')}</button><button class="bt" data-act="edit" data-id="${it.id}" aria-label="고치기">${mi('pen')}</button>
                    <button class="bt ok ${done ? 'on' : ''}" data-act="st" data-st="완료" data-id="${it.id}">${done ? '↺ 완료 취소' : '✓ 완료'}</button></div>
                ${it.created_by ? `<div class="by">넣은 사람 ${esc(it.created_by)}</div>` : ''}
            </div>`;
        }
        return `<div class="sc-mc ${n ? '' : 'undated'} ${st} ${open ? 'open' : ''}" data-id="${it.id}">
            <div class="tl">${dot}${kname ? `<em class="${kc}">${esc(kname)}</em>` : ''}</div>
            <div class="bx"><div class="hd" data-act="m-open" data-id="${it.id}">
                <div class="bd">${rg ? `<div class="rg">${esc(rg)}</div>` : ''}<div class="nm">${esc(inf.name)}</div>${memo ? `<div class="mm">${esc(memo)}</div>` : ''}</div>${open ? FOLD : UNFOLD}</div>${ex}</div></div>`;
    }

    function openSheet(title, bodyHtml, footHtml, onMount) {
        closeSheet();
        const ov = document.createElement('div');
        ov.className = 'sc-ov'; ov.id = 'scOv';
        ov.innerHTML = `<div class="sc-sheet" role="dialog" aria-label="${esc(title)}"><div class="sc-sh"><h3>${title}</h3><button class="sc-x" data-act="close" aria-label="닫기">✕</button></div><div class="sc-sb">${bodyHtml}</div>${footHtml ? `<div class="sc-sf">${footHtml}</div>` : ''}</div>`;
        ov.addEventListener('mousedown', e => { if (e.target === ov) ov._down = true; });
        ov.addEventListener('click', e => { if (e.target === ov && ov._down) closeSheet(); ov._down = false; });
        document.body.appendChild(ov);
        if (onMount) onMount(ov);
        return ov;
    }
    function closeSheet() { closePost(); const o = $('#scOv'); if (o) o.remove(); sheet = null; }
    function floatOf() {
        const o = $('#scOv'), s = o && o.classList.contains('float') && $('.sc-sheet', o);
        if (!s) return null;
        const r = s.getBoundingClientRect(); return { x: r.left, y: r.top };
    }
    function setFloat(ov, p) {
        const s = $('.sc-sheet', ov); ov.classList.add('float');
        s.style.left = Math.max(0, Math.min(window.innerWidth - s.offsetWidth, p.x)) + 'px';
        s.style.top = Math.max(0, Math.min(window.innerHeight - 60, p.y)) + 'px';
    }
    function bindFloat(ov) {
        const head = $('.sc-sh', ov), s = $('.sc-sheet', ov); if (!head || !s) return;
        head.addEventListener('mousedown', e => {
            if (isMobile() || e.button !== 0 || e.target.closest('button,input,a,select,textarea')) return;
            const r = s.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
            setFloat(ov, { x: r.left, y: r.top });
            const mv = ev => setFloat(ov, { x: ev.clientX - dx, y: ev.clientY - dy });
            const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
            document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
            e.preventDefault();
        });
    }
    function ask(msg, yes, danger) {
        return new Promise(res => {
            const ov = openSheet('확인', `<div class="ask"><p>${esc(msg)}</p></div>`, `<button class="bt" data-k="no">취소</button><button class="bt ${danger ? 'del' : 'pri'}" data-k="yes">${esc(yes || '확인')}</button>`);
            ov.querySelector('[data-k=no]').onclick = () => { closeSheet(); res(false); };
            ov.querySelector('[data-k=yes]').onclick = () => { closeSheet(); res(true); };
            ov.querySelector('[data-act=close]').onclick = () => { closeSheet(); res(false); };
        });
    }

    function openEdit(id, day) {
        const it = id ? items.find(x => x.id === id) : null;
        if (!it && me.guest) return;
        const fp = floatOf();
        const f = it ? Object.assign({}, it) : { id: uid(), day: day && day !== 'none' ? day : null, time: '', grp: '', kind: '', target: '', ref_id: null, title: '', memo: '', chk: {}, status: '예정', note: '' };
        const ro = me.guest;
        const body = `
            <div class="fl"><label>어디</label><div id="edTgt"></div></div>
            <div class="fl top" id="edRegRow" hidden><label id="edRegLb">지역</label><div><div class="regline"><div class="regbox"><i class="ed-pin" aria-hidden="true"></i><input class="in" id="edReg" placeholder="가는 지역 (예: 부산, 경북 구미)" autocomplete="off" value="${esc(f.target === 'free' ? f.note || '' : tmpOf(f))}" ${ro ? 'disabled' : ''}><div class="res" id="edRegRes" hidden></div></div>${ro ? '' : '<button type="button" class="bt" id="edRegFind">주소 찾기</button>'}</div><div class="tmpline" id="edTmp" hidden></div></div></div>
            <div class="fl dt"><label>날짜</label><div class="dtline"><div class="dcard"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><div class="dv"><input type="date" id="edDay" aria-label="날짜" value="${f.day || ''}" ${ro ? 'disabled' : ''}></div><button class="bt" id="edNone" ${ro ? 'disabled' : ''}>${f.day ? '날짜 미정으로' : '날짜 미정'}</button></div><span class="ed-k ed-tk">시간</span><div class="dcard tm"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><div class="dv"><input id="edTime" aria-label="시간" placeholder="예: 09:30 · 오전" value="${esc(f.time)}" ${ro ? 'disabled' : ''}></div></div></div></div>
            <div class="fl top"><label>그룹</label><div><div class="row ed-gk"><div class="seg grp" id="edGrp">${GRPS.map(g => `<button class="g-${g} ${f.grp === g ? 'on' : ''}" data-v="${g}" ${ro ? 'disabled' : ''}>${g}</button>`).join('')}<button class="g-N ${!f.grp ? 'on' : ''}" data-v="" ${ro ? 'disabled' : ''}>없음</button></div><span class="ed-k">종류</span><div class="seg kind" id="edKind">${KINDS.map(k => `<button class="${KCLS[k]} ${f.kind === k ? 'on' : ''}" data-v="${k}" ${ro ? 'disabled' : ''}>${k}</button>`).join('')}</div></div><div class="hint sync" id="edSync"></div></div></div>
            ${it ? `<div class="fl"><label>상태</label><div class="seg" id="edSt">${STATUS.map(s => `<button class="${f.status === s ? 'on' : ''}" data-v="${s}" ${ro ? 'disabled' : ''}>${s}</button>`).join('')}</div></div>` : ''}
            <div id="edInfo"></div>
            <div class="fl top"><label>할 것</label><div><textarea class="in" id="edMemo" rows="2" placeholder="예: 결제기 교체 [결제기 / 케이블] (이 일정에만)" ${ro ? 'disabled' : ''}>${esc([f.memo, noteOf(f)].filter(Boolean).join('\n'))}</textarea><div class="hint">[ ] 안에 쓴 건 출발 전 체크로 모여 (/ 로 여러 개)</div></div></div>`;
        const foot = `${it && it.created_by ? `<span class="by">넣은 사람 ${esc(it.created_by)}</span>` : '<span class="by"></span>'}
            ${it && !ro ? '<button class="bt del" id="edDel">삭제</button>' : ''}<button class="bt" data-act="close">${ro ? '닫기' : '취소'}</button>${ro ? '' : `<button class="bt pri" id="edSave">${it ? '저장' : '넣기'}</button>`}`;
        openSheet(it ? '일정' : '＋ 일정 넣기', body, foot, (ov) => {
            ov.querySelector('.sc-sheet').classList.add('ed-sheet');
            ov.querySelector('.sc-sh').insertAdjacentHTML('afterbegin', '<span class="ed-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#d9bb78" stroke-width="1.7" stroke-linecap="round" width="24" height="24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></span>');
            bindFloat(ov); if (fp) setFloat(ov, fp);
            sheet = { f, isNew: !it };
            const segPick = (sel, key) => ov.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => {
                if (key === 'kind' && f.kind === b.dataset.v) { f.kind = ''; } else f[key] = b.dataset.v;
                ov.querySelectorAll(sel + ' button').forEach(x => x.classList.toggle('on', x.dataset.v === f[key]));
                if (key === 'kind') syncHint(ov, f);
            });
            segPick('#edGrp', 'grp'); segPick('#edKind', 'kind'); segPick('#edSt', 'status');
            const dayIn = $('#edDay', ov), noneBtn = $('#edNone', ov);
            const syncNone = () => { noneBtn.textContent = f.day ? '날짜 미정으로' : '날짜 미정'; noneBtn.classList.toggle('pri', !f.day); };
            dayIn.onchange = () => { f.day = dayIn.value || null; syncNone(); };
            noneBtn.onclick = () => { f.day = null; dayIn.value = ''; syncNone(); };
            syncNone();
            bindRegion(ov);
            $('#edReg', ov).addEventListener('input', () => syncTmp(ov, f));
            $('#edReg', ov).addEventListener('change', () => syncTmp(ov, f));
            bindPost(ov, f);
            drawTarget(ov, f, !f.target && !ro);
            if ($('#edSave', ov)) $('#edSave', ov).onclick = () => submitEdit(ov);
            if ($('#edDel', ov)) $('#edDel', ov).onclick = async () => {
                if (!await ask(`"${infoOf(it).name}" 일정을 지울까?`, '지우기', true)) return;
                if (await deleteItem(it)) { items = items.filter(x => x.id !== it.id); render(); toast('지웠어'); }
            };
            ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.id !== 'edSearch' && !e.isComposing && $('#edSave', ov)) submitEdit(ov); });
        });
    }
    function syncReg(ov, f) {
        const tmp = f.target === 'company' && noAddr(f.ref_id);
        $('#edRegRow', ov).hidden = f.target === 'partner' || (f.target === 'company' && !tmp);
        $('#edRegLb', ov).textContent = tmp ? '임시 주소' : '지역';
        $('#edReg', ov).placeholder = tmp ? '주소 받기 전 임시 위치 (주소 찾기)' : '가는 지역 (예: 부산, 경북 구미)';
        syncTmp(ov, f);
    }
    function syncTmp(ov, f) {
        const el = $('#edTmp', ov), v = $('#edReg', ov).value.trim();
        const on = f.target === 'company' && noAddr(f.ref_id);
        el.hidden = !on;
        if (!on) return;
        el.innerHTML = v && !me.guest ? '<button type="button" class="tmpbt" id="edTmpFix">임시</button><span>맞는 주소면 눌러서 업체 주소로 저장</span>' : '<span>업체에 주소가 없어 · 이 일정에만 저장돼</span>';
        const b = $('#edTmpFix', ov);
        if (b) b.onclick = () => fixTmp(f.ref_id, $('#edReg', ov).value.trim(), () => {
            const it = items.find(x => x.id === f.id);
            f.note = '';
            if (it && tmpOf(it)) { it.note = ''; save('sch_items', { id: it.id, note: '' }); }
            $('#edReg', ov).value = ''; drawTarget(ov, f, false); render();
        });
    }
    /* 작은 확인창 — 열려 있는 일정 창은 그대로 두고 위에 뜸 */
    function closeTmpAsk() { const o = $('#tmpOv'); if (o) o.click(); }
    function tmpAsk(msg) {
        return new Promise(res => {
            const ov = document.createElement('div'); ov.className = 'sc-ov'; ov.id = 'tmpOv';
            ov.innerHTML = `<div class="sc-sheet" role="dialog" aria-label="확인"><div class="sc-sb"><div class="ask"><p>${esc(msg)}</p></div></div><div class="sc-sf"><span class="by"></span><button class="bt" data-k="no">취소</button><button class="bt pri" data-k="yes">저장</button></div></div>`;
            ov.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (!b && e.target !== ov) return; ov.remove(); res(!!b && b.dataset.k === 'yes'); });
            document.body.appendChild(ov);
        });
    }
    /* '임시' 딱지 → 업체관리 주소로 저장 (대충 적은 지역이면 주소 찾기부터). 이미 주소가 있으면 안 덮음 */
    async function fixTmp(ref, addr, done) {
        if (me.guest || !addr) return;
        if (!isFullAddr(addr)) { toast('정확한 주소를 골라줘'); openPost(addr, a => fixTmp(ref, a, done), true); return; }
        const c = comps.get(ref); if (!c) return;
        if (!await tmpAsk(`"${c.place_name}" 업체 주소로 저장할까?\n${addr}`)) return;
        const r = await compWrite(ref, 'install_address,region_si,region_gu', d => {
            if (String(d.install_address || '').trim()) return '업체에 이미 주소가 있어서 안 바꿨어';
            const g = regionOfAddr(addr);
            return Object.assign({ install_address: addr }, g.si ? { region_si: g.si, region_gu: g.gu || null } : {});
        });
        if (r === false) return;
        if (r !== true) { await refreshComps(); toast(r); } else toast('업체 주소로 저장했어');
        done();
    }
    function bindRegion(ov) {
        const inp = $('#edReg', ov), res = $('#edRegRes', ov); if (!inp || inp.disabled) return;
        const list = window.KREG || []; let hi = -1, cur = [];
        const norm = (q) => Object.keys(SI_SHORT).reduce((a, k) => a.split(k).join(SI_SHORT[k]), q.replace(/\s+/g, '')).replace(/(특별자치도|특별자치시|특별시|광역시)/g, '');
        const close = () => { res.hidden = true; res.innerHTML = ''; hi = -1; cur = []; };
        const draw = () => {
            res.innerHTML = cur.map((k, i) => `<button type="button" class="${i === hi ? 'hi' : ''}" data-k="${esc(k)}"><span class="nm">${esc(k)}</span></button>`).join('');
            res.hidden = !cur.length;
        };
        const pick = (k) => { inp.value = k; close(); inp.focus(); inp.dispatchEvent(new Event('change')); };
        inp.addEventListener('input', () => {
            const q = norm(inp.value); if (!q) { close(); return; }
            cur = list.filter(k => k.replace(/\s+/g, '').includes(q)).sort((a, b) => (a.replace(/\s+/g, '').startsWith(q) ? 0 : 1) - (b.replace(/\s+/g, '').startsWith(q) ? 0 : 1)).slice(0, 8);
            hi = cur.length ? 0 : -1; draw();
        });
        inp.addEventListener('keydown', e => {
            if (e.isComposing || res.hidden) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, Math.min(cur.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1))); draw(); }
            else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); e.stopPropagation(); pick(cur[hi]); }
            else if (e.key === 'Escape') { e.stopPropagation(); close(); }
        });
        res.addEventListener('mousedown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); pick(b.dataset.k); } });
        inp.addEventListener('blur', () => setTimeout(close, 120));
    }
    /* 주소 찾기: 카카오 우편번호 서비스(키 없음 · 무료). 고른 주소를 지역칸에 넣는다. 아래 로고는 가리지 않는다 */
    let postP = null;
    function loadPost() {
        if (window.kakao && window.kakao.Postcode) return Promise.resolve();
        if (postP) return postP;
        postP = new Promise((res, rej) => {
            const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
            sc.onload = res;
            sc.onerror = () => { sc.remove(); rej(new Error('net')); };
            document.head.appendChild(sc);
        });
        postP.catch(() => { postP = null; });
        return postP;
    }
    function closePost() { const o = $('#pcOv'); if (o) o.remove(); }
    async function openPost(q, done, anywhere) {
        try { await loadPost(); } catch (e) { toast('주소 검색을 못 불러왔어. 직접 써줘', true); return; }
        if (!anywhere && !$('#edReg')) return;
        closePost();
        const ov = document.createElement('div'); ov.id = 'pcOv'; ov.className = 'pc-ov';
        ov.innerHTML = '<div class="pc-box" role="dialog" aria-label="주소 찾기"><div class="pc-hd"><b>주소 찾기</b><button type="button" class="pc-x" aria-label="닫기">✕</button></div><div class="pc-bd"></div></div>';
        ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.pc-x')) closePost(); });
        document.body.appendChild(ov);
        new window.kakao.Postcode({
            width: '100%', height: '100%',
            theme: { searchBgColor: '#1B2942', queryTextColor: '#FFFFFF' },
            oncomplete: (d) => { closePost(); done((d.userSelectedType === 'J' ? d.jibunAddress : d.roadAddress) || d.address); }
        }).embed($('.pc-bd', ov), { q, autoClose: false });
    }
    function bindPost(ov, f) {
        const btn = $('#edRegFind', ov), inp = $('#edReg', ov); if (!btn) return;
        btn.onclick = () => {
            const name = f.target === 'free' ? f.title : ($('#edSearch', ov) || {}).value;
            openPost(String((f.target === 'company' ? inp.value : name || inp.value) || '').trim(), (addr) => {
                inp.value = addr; inp.focus(); syncTmp(ov, f);
            });
        };
    }
    function drawTarget(ov, f, searching) {
        const box = $('#edTgt', ov), info = $('#edInfo', ov);
        if (!searching && f.target) {
            const inf = infoOf(f);
            const tag = f.target === 'partner' ? '<span class="tg pt">거래처</span>' : f.target === 'free' ? '<span class="tg dr">직접</span>' : inf.ended ? '<span class="tg end">종료</span>' : inf.tag ? `<span class="tg fr">${inf.tag}</span>` : '';
            box.innerHTML = `<div class="tgt"><span class="nm">${esc(inf.name)}</span>${tag}<span class="rg">${esc(regionText(inf))}</span>${me.guest ? '' : '<button id="edChg">바꾸기</button>'}</div>`;
            if ($('#edChg', ov)) $('#edChg', ov).onclick = () => drawTarget(ov, f, true);
            info.innerHTML = infoBlock(f);
            syncHint(ov, f); syncReg(ov, f);
            return;
        }
        info.innerHTML = '';
        syncHint(ov, f); syncReg(ov, f);
        box.innerHTML = `<input class="in" id="edSearch" placeholder="업체·거래처 이름 (없으면 직접 입력)" autocomplete="off"><div class="res" id="edRes"></div>`;
        const inp = $('#edSearch', ov), res = $('#edRes', ov);
        let hits = [], hi = 0;
        const draw = () => {
            const q = inp.value.trim();
            hits = searchTargets(q);
            const free = q ? [{ target: 'free', ref_id: null, title: q, name: q, sub: '직접 입력', tag: '<span class="tg dr">직접</span>' }] : [];
            const all = hits.concat(free);
            res.innerHTML = all.length ? all.map((h, i) => `<button data-i="${i}" class="${i === hi ? 'hi' : ''}${h.target === 'free' ? ' fr' : ''}"><span class="nm">${esc(h.name)}</span>${h.tag || ''}<span class="rg">${esc(h.sub)}</span></button>`).join('')
                : `<div class="none">이름을 쓰면 업체·거래처가 나와</div>`;
            res.querySelectorAll('button').forEach(b => b.onclick = () => choose(all[+b.dataset.i]));
            res._all = all;
        };
        const move = (d) => {
            const bs = [...res.querySelectorAll('button')]; if (!bs.length) return;
            hi = Math.max(0, Math.min(bs.length - 1, hi + d));
            bs.forEach((b, i) => b.classList.toggle('hi', i === hi));
            bs[hi].scrollIntoView({ block: 'nearest' });
        };
        const choose = (h) => {
            if (!h) return;
            if (f.target === 'company' && f.ref_id !== h.ref_id) $('#edReg', ov).value = ''; // 다른 업체의 임시 주소가 따라가지 않게
            f.target = h.target; f.ref_id = h.ref_id; f.title = h.target === 'free' ? h.title : h.name;
            drawTarget(ov, f, false);
            const t = $('#edTime', ov); if (t) t.focus();
        };
        inp.oninput = () => { hi = 0; draw(); };
        inp.onkeydown = (e) => {
            if (e.isComposing || e.keyCode === 229) return;
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && res.querySelector('button')) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
            else if (e.key === 'Enter') { e.preventDefault(); choose((res._all || [])[hi]); }
        };
        draw();
        setTimeout(() => inp.focus(), 30);
    }
    function searchTargets(q) {
        if (!q) return [];
        const k = q.replace(/\s+/g, '').toLowerCase();
        const has = (s) => String(s || '').replace(/\s+/g, '').toLowerCase().includes(k);
        const out = [];
        comps.forEach(c => {
            if (has(c.place_name) || has(c.region_gu) || has(c.install_address)) {
                const nameHit = has(c.place_name);
                out.push({ target: 'company', ref_id: String(c.id), name: c.place_name || '(이름 없음)', sub: [shortSi(c.region_si, c.region_gu), c.region_gu].filter(Boolean).join(' '), tag: c.status === '종료' ? '<span class="tg end">종료</span>' : leaseLive(c).length ? '<span class="tg fr">임대</span>' : '', score: (nameHit ? 0 : 2) + (c.status === '종료' ? 1 : 0) });
            }
        });
        parts.forEach(p => { if (has(p.name) || has(p.kind) || has(p.address)) out.push({ target: 'partner', ref_id: String(p.id), name: p.name, sub: String(p.address || '').split(/\s+/).slice(0, 2).join(' '), tag: '<span class="tg pt">거래처</span>', score: has(p.name) ? 0 : 2 }); });
        return out.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name)).slice(0, 40);
    }
    const SYNC_TXT = { AS: '업체관리 AS도 완료할지', 회수: '업체관리 기기 회수 넣을지', 설치: '업체관리 설치날짜 넣을지' };
    function syncHint(ov, f) {
        const el = $('#edSync', ov); if (!el) return;
        const t = f.target === 'company' && SYNC_TXT[f.kind];
        el.textContent = t ? `🔗 완료하면 ${t} 물어봐` : '';
        el.hidden = !t;
    }
    function infoBlock(f) {
        const inf = infoOf(f);
        if (f.target === 'free') return '';
        const ph = phonesOf(f);
        const asr = f.target === 'company' && comps.has(f.ref_id) ? asRow(f.ref_id) : '';
        if (!inf.addr && !ph.length && !asr) return '';
        const naviAddr = inf.naviAddr || inf.addr;
        return `<div class="info">
            ${ph.slice(0, 3).map(p => `<div class="r"><span class="k">${esc(String(p.tag).slice(0, 4))}</span><span>${esc(p.name)} · <a href="tel:${p.tel}">${esc(p.shown)}</a></span></div>`).join('')}
            ${inf.addr ? `<div class="r"><span class="k">주소</span><span>${esc(inf.addr)}${inf.loc ? ' · ' + esc(inf.loc) : ''}</span></div>` : ''}
            ${asr}
            <div class="acts">${naviAddr ? `<a class="bt" href="https://map.naver.com/p/search/${encodeURIComponent(naviAddr)}" target="_blank" rel="noopener">네이버지도</a>` : ''}${f.target === 'company' && comps.has(f.ref_id) ? `<a class="bt" href="${DASH}?open=${encodeURIComponent(f.ref_id)}" ${isMobile() ? '' : 'target="rheaops"'}>상세 ›</a>` : ''}</div></div>`;
    }
    async function submitEdit(ov) {
        const s = sheet; if (!s) return;
        const f = s.f;
        const region = ($('#edReg', ov) || {}).value.trim();
        if (!f.target) {
            const q = ($('#edSearch', ov) || {}).value; const nm = (q && q.trim()) || region;
            if (nm) { f.target = 'free'; f.title = nm; }
        }
        if (!f.target) { toast('어디 가는지 먼저 골라줘', true); return; }
        f.time = $('#edTime', ov).value.trim();
        f.memo = $('#edMemo', ov).value.replace(/\s+$/, '');
        f.note = f.target === 'free' ? region : f.target === 'company' && noAddr(f.ref_id) && region ? TMP + region : '';
        const fields = ['day', 'time', 'grp', 'kind', 'target', 'ref_id', 'title', 'memo', 'chk', 'status', 'note'];
        if (s.isNew) {
            const peers = dayList(f.day);
            f.ord = peers.length ? Math.max(...peers.map(x => x.ord || 0)) + 1 : 0;
            f.created_by = me.name; f.created_at = nowISO();
            const row = Object.assign(pick(f, fields), { ord: f.ord, created_by: f.created_by });
            items.push(f); closeSheet(); render();
            if (await save('sch_items', row, true)) { Object.assign(f, row); toast(f.day ? `${md(parseISO(f.day))} (${dowKo(f.day)})에 넣었어` : '날짜 미정에 넣었어'); }
            else { items = items.filter(x => x !== f); render(); }
        } else {
            const it = items.find(x => x.id === f.id); if (!it) { closeSheet(); return; }
            const before = Object.assign({}, it);
            const moved = before.day !== f.day;
            if (moved) { const peers = dayList(f.day).filter(x => x.id !== f.id); f.ord = peers.length ? Math.max(...peers.map(x => x.ord || 0)) + 1 : 0; }
            Object.assign(it, pick(f, fields), { ord: moved ? f.ord : it.ord });
            closeSheet(); render();
            if (!await save('sch_items', pick(it, fields.concat('ord')))) { Object.assign(it, before); render(); }
            else if (before.status !== '완료' && it.status === '완료') syncCompany(it);
        }
        if (isMobile() && f.day && mSel !== f.day && inRange(f.day)) { mSel = f.day; render(); }
    }

    function parsePeriod(p) {
        const s = String(p || '').trim(); let m;
        if ((m = s.match(/^(\d+)\s*개월$/))) return [+m[1] || 1, 'm'];
        if ((m = s.match(/^(\d+)\s*년$/))) return [(+m[1] || 1) * 12, 'm'];
        if ((m = s.match(/^(\d+)\s*주(?:일)?$/))) return [(+m[1] || 1) * 7, 'd'];
        if ((m = s.match(/^(\d+)\s*일$/))) return [+m[1] || 1, 'd'];
        return [1, 'm'];
    }
    function devEnd(x) {
        if (x.period === '무기한') return null;
        if (x.end) return parseISO(String(x.end).slice(0, 10));
        return x.date ? endOf(x.date, x.period) : null;
    }
    function overdue(x) {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        if (x.date && today < parseISO(String(x.date).slice(0, 10))) return false;
        const e = devEnd(x); return !!e && e < today;
    }
    function endOf(start, period) {
        const d = parseISO(String(start).slice(0, 10)); if (isNaN(d)) return null;
        const [v, u] = parsePeriod(period);
        if (u === 'd') { d.setDate(d.getDate() + v); return d; }
        const day = d.getDate(), ti = d.getMonth() + v, ty = d.getFullYear() + Math.floor(ti / 12), tm = ((ti % 12) + 12) % 12;
        d.setFullYear(ty, tm, Math.min(day, new Date(ty, tm + 1, 0).getDate())); return d;
    }
    function isAwaiting(c) {
        return c.status !== '종료' && leaseLive(c).some(overdue);
    }
    function needSkip(it) {
        if (it.target !== 'company' || it.kind !== 'AS' || it.status === '완료') return false;
        const c = comps.get(it.ref_id); if (!c || c.status !== '요청') return false;
        return !items.some(x => x.id !== it.id && x.target === 'company' && x.ref_id === it.ref_id && x.status !== '완료');
    }
    async function deleteItem(it) {
        if (!needSkip(it)) return remove('sch_items', it.id);
        return save('sch_items', { id: it.id, day: null, grp: '', status: '완료', note: SKIP });
    }
    async function autoAddAs() {
        if (me.guest || !ready) return;
        try {
            const req = [...comps.values()].filter(c => c.status === '요청').map(c => String(c.id));
            const sk = await sb.from('sch_items').select('id,ref_id').eq('note', SKIP);
            if (sk.error) throw sk.error;
            for (const r of (sk.data || []).filter(r => !req.includes(String(r.ref_id)))) await sb.from('sch_items').delete().eq('id', r.id);
            if (!req.length) return;
            const op = await sb.from('sch_items').select('ref_id').eq('target', 'company').in('ref_id', req).or(`status.neq.완료,note.eq.${SKIP}`);
            if (op.error) throw op.error;
            const have = new Set((op.data || []).map(r => String(r.ref_id)));
            const add = req.filter(r => !have.has(r));
            if (!add.length) return;
            const peers = dayList(null); let ord = peers.length ? Math.max(...peers.map(x => x.ord || 0)) + 1 : 0;
            let n = 0;
            for (const ref of add) {
                const base = { day: null, time: '', grp: '', ord: ord++, kind: 'AS', target: 'company', ref_id: ref, title: (comps.get(ref) || {}).place_name || '', memo: '', chk: {}, status: '예정', note: '', created_by: me.name, updated_at: nowISO() };
                for (const id of ['as_' + ref + '_' + todayISO(), 'as_' + ref + '_' + Date.now().toString(36)]) {
                    const { data, error } = await sb.from('sch_items').insert(Object.assign({ id }, base)).select();
                    if (!error && data && data.length) { items.push(data[0]); n++; break; }
                    if (!error || error.code !== '23505') { if (error) throw error; break; }
                    const ex = await sb.from('sch_items').select('status,note').eq('id', id).single();
                    if (!ex.error && ex.data && ex.data.status !== '완료' && ex.data.note !== SKIP) break;
                }
            }
            if (n) { render(); toast(`업체관리 AS 요청 ${n}곳이 날짜 미정에 들어왔어`); }
        } catch (e) { console.error(e); }
    }
    async function refreshComps() {
        const { data, error } = await sb.from('companies').select(COMP_COLS);
        if (error || !data) return;
        comps.clear(); data.forEach(c => comps.set(String(c.id), c));
    }
    function openImport() {
        if (me.guest) return;
        const live = new Set(items.filter(x => x.target === 'company' && x.status !== '완료').map(x => x.ref_id));
        const all = [...comps.values()];
        const rtList = all.filter(isAwaiting).sort((a, b) => String(a.region_si).localeCompare(String(b.region_si)));
        const row = (c, kind) => { const has = live.has(String(c.id)); return `<label class="${has ? 'has' : ''}"><input type="checkbox" data-id="${c.id}" data-kind="${kind}" ${has ? 'disabled' : ''}><span class="nm">${esc(c.place_name)}</span><span class="rg">${esc([shortSi(c.region_si, c.region_gu), c.region_gu].filter(Boolean).join(' '))}</span>${has ? '<span class="x">이미 있음</span>' : ''}</label>`; };
        const body = `<div class="hint">고른 업체만 <b>날짜 미정</b>에 들어가. 업체관리 쪽은 안 바뀌어.</div>
            <div class="imp-h">📦 회수대기 ${rtList.length}</div><div class="imp">${rtList.map(c => row(c, '회수')).join('') || '<div class="hint">없음</div>'}</div>`;
        openSheet('📦 회수대기 불러오기', body, '<button class="bt" data-act="close">취소</button><button class="bt pri" id="impGo">날짜 미정에 넣기</button>', (ov) => {
            const btn = $('#impGo', ov);
            const upd = () => { const n = ov.querySelectorAll('.imp input:checked').length; btn.textContent = n ? `${n}곳 날짜 미정에 넣기` : '날짜 미정에 넣기'; btn.disabled = !n; };
            ov.querySelectorAll('.imp input').forEach(i => i.onchange = upd); upd();
            btn.onclick = async () => {
                const picks = [...ov.querySelectorAll('.imp input:checked')].map(i => ({ id: i.dataset.id, kind: i.dataset.kind }));
                closeSheet();
                const peers = dayList(null); let ord = peers.length ? Math.max(...peers.map(x => x.ord || 0)) + 1 : 0;
                const rows = picks.map(p => ({ id: uid(), day: null, time: '', grp: '', ord: ord++, kind: p.kind, target: 'company', ref_id: String(p.id), title: (comps.get(String(p.id)) || {}).place_name || '', memo: '', chk: {}, status: '예정', note: '', created_by: me.name }));
                rows.forEach(r => items.push(Object.assign({ created_at: nowISO() }, r)));
                if (isMobile()) mSel = 'none';
                render();
                if (await save('sch_items', rows, true)) toast(`${rows.length}곳 날짜 미정에 넣었어`);
                else { await loadItems(); render(); }
            };
        });
    }

    function closeGrpPop() { const p = $('#pgPop'); if (p) p.remove(); }
    function openGrpPop(btn, id) {
        const had = $('#pgPop'); closeGrpPop(); if (had && had.dataset.id === id) return;
        const it = items.find(x => x.id === id); if (!it) return;
        const p = document.createElement('div'); p.id = 'pgPop'; p.className = 'pg-pop'; p.dataset.id = id;
        p.innerHTML = GRPS.map(g => `<button class="g-${g} ${it.grp === g ? 'on' : ''}" data-act="pgrp-set" data-id="${id}" data-v="${g}">${g}</button>`).join('') + `<button class="g-N ${!it.grp ? 'on' : ''}" data-act="pgrp-set" data-id="${id}" data-v="">없음</button>`;
        document.body.appendChild(p);
        const r = btn.getBoundingClientRect();
        p.style.left = Math.min(r.left, window.innerWidth - p.offsetWidth - 8) + 'px'; p.style.top = (r.bottom + 4) + 'px';
    }
    async function setGrp(id, g) {
        closeGrpPop();
        const it = items.find(x => x.id === id); if (!it || it.grp === g) return;
        const old = it.grp; it.grp = g; render();
        if (!await save('sch_items', { id, grp: g })) { it.grp = old; render(); }
    }

    async function memoAdd(text) {
        text = String(text || '').trim(); if (!text) return;
        const row = { id: uid(), text, done: false, ord: memos.length ? Math.max(...memos.map(m => m.ord || 0)) + 1 : 0, created_by: me.name };
        memos.push(Object.assign({ created_at: nowISO() }, row)); renderAfterMemo();
        if (!await save('sch_memos', row, true)) { memos = memos.filter(m => m.id !== row.id); renderAfterMemo(); }
    }
    function renderAfterMemo() { if (sheet && sheet.memos) drawMemoSheet(); render(); }
    function memoInput(anchor, m) {
        const inp = document.createElement('input');
        inp.className = 'mi-in in'; inp.value = m ? m.text : ''; inp.placeholder = '예: 창원 택배 발송';
        anchor.replaceWith(inp); inp.focus();
        let done = false;
        const fin = async (ok) => {
            if (done) return; done = true;
            const v = inp.value.trim();
            if (!ok) return renderAfterMemo();
            if (!m) { if (v) await memoAdd(v); else renderAfterMemo(); return; }
            if (!v) { if (await remove('sch_memos', m.id)) memos = memos.filter(x => x !== m); return renderAfterMemo(); }
            if (v !== m.text) { const old = m.text; m.text = v; renderAfterMemo(); if (!await save('sch_memos', { id: m.id, text: v })) { m.text = old; renderAfterMemo(); } }
            else renderAfterMemo();
        };
        inp.onkeydown = (e) => { if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') fin(false); };
        inp.onblur = () => fin(true);
    }
    function drawMemoSheet() {
        const b = $('#scOv .sc-sb'); if (!b) return;
        b.innerHTML = `<div class="m-memos">${memos.length ? memoChips() : '<div class="hint">택배·미수금처럼 일정 아닌 것들 적어두는 곳이야</div>'}<button class="mi-add w-only" data-act="memo-add" style="padding:10px">＋ 추가</button></div>`;
    }
    function openMemoSheet() { openSheet('🔔 잊지 말 것', '', '', () => { sheet = { memos: true }; drawMemoSheet(); }); }

    async function toggleChk(id, key, on) {
        const it = items.find(x => x.id === id); if (!it) return;
        it.chk = Object.assign({}, it.chk || {}); if (on) it.chk[key] = true; else delete it.chk[key];
        render(); await save('sch_items', { id, chk: it.chk });
    }
    async function setStatus(id, st) {
        const it = items.find(x => x.id === id); if (!it) return;
        const old = it.status; it.status = it.status === st ? '예정' : st; render();
        if (!await save('sch_items', { id, status: it.status })) { it.status = old; render(); }
        else { toast(it.status === '완료' ? '완료했어 ✅' : '완료 취소했어'); if (it.status === '완료') syncCompany(it); }
    }
    const doneDay = (it) => it.day && it.day <= todayISO() ? it.day : todayISO();
    const dayTxt = (d) => `${md(parseISO(d))} (${dowKo(d)})`;
    function memoPut(list, text, d) {
        const l = (Array.isArray(list) ? list : []).slice();
        let at = l.findIndex(m => ymd(m.date) > d); if (at < 0) at = l.length;
        l.splice(at, 0, { id: memoId(), date: d, text, author: me.name });
        return l;
    }
    async function compWrite(ref, cols, build) {
        setSync('busy');
        try {
            for (let n = 0; n < 3; n++) {
                await fresh();
                const get = () => sb.from('companies').select(cols + ',updated_at').eq('id', ref).single();
                let r = await get();
                if (r.error && isJwt(r.error)) { await fresh(true); r = await get(); }
                if (r.error) throw r.error;
                const patch = build(r.data);
                if (typeof patch === 'string') { setSync(''); return patch; }
                const { data, error } = await sb.from('companies').update(Object.assign({}, patch, { updated_at: nowISO() })).eq('id', ref).eq('updated_at', r.data.updated_at).select('id');
                if (error) throw error;
                if (data && data.length) { const c = comps.get(ref); if (c) Object.assign(c, patch); setSync(''); return true; }
            }
            throw new Error('업체관리에서 계속 고치는 중이야. 잠깐 뒤에 다시 해줘');
        } catch (e) { console.error(e); setSync('err'); toast('업체관리 반영 실패: ' + (e.message || e), true); return false; }
    }
    function synced(r, ok) {
        if (r === true) toast(ok); else if (r) toast(r);
        render();
        if (r === true && asRef) drawAs();
    }
    async function syncCompany(it) {
        if (me.guest || it.target !== 'company') return;
        const c = comps.get(it.ref_id); if (!c) return;
        if (it.kind === 'AS') return syncAs(it, c);
        if (it.kind === '회수') return syncReturn(it, c);
        if (it.kind === '설치') return syncInstall(it, c);
    }
    async function syncAs(it, c) {
        if (c.status !== '요청') return;
        const d = doneDay(it);
        const others = items.filter(x => x.id !== it.id && x.target === 'company' && x.ref_id === it.ref_id && x.kind === 'AS' && x.status !== '완료').length;
        const msg = `업체관리 "${c.place_name}"도 AS 완료할까?\n\n· 업체관리: AS 진행 중 → 정상\n· 이력에 ${dayTxt(d)} "• AS 완료" 기록` + (others ? `\n\n⚠ 이 업체 안 끝난 AS 일정이 ${others}개 더 있어` : '');
        if (!await ask(msg, 'AS 완료')) return;
        synced(await compWrite(it.ref_id, 'status,memo_list', row => row.status !== '요청' ? '업체관리는 이미 AS 완료돼 있어'
            : { status: '정상', memo_list: memoPut(row.memo_list, '• AS 완료', d) }), '업체관리도 AS 완료했어 ✅');
    }
    const NUMS = '①②③④⑤⑥⑦⑧⑨⑩';
    async function syncReturn(it, c) {
        if (c.status === '종료') return;
        const ks = kiosksOf(c), live = leaseLive(c);
        if (!live.length) return;
        const d = doneDay(it), late = live.some(overdue);
        const body = `<div class="ask"><p>업체관리 "${esc(c.place_name)}"에서 회수한 임대 기기 골라줘 (${dayTxt(d)})</p></div>
            <div class="imp">${live.map(x => { const n = ks.indexOf(x); return `<label><input type="checkbox" data-n="${n}" ${!late || overdue(x) ? 'checked' : ''}><span class="nm">기기 ${n + 1}${[x.model, x.type].filter(Boolean).length ? ' · ' + esc([x.model, x.type].filter(Boolean).join(' ')) : ''}</span><span class="rg">${x.period === '무기한' ? '무기한' : overdue(x) ? '기한 지남' : '임대중'}</span></label>`; }).join('')}</div>
            <div class="hint">· 이력에 "• 기기 회수 완료" 기록 · 남은 기기가 없으면 업체도 종료</div>`;
        const picks = await new Promise(res => {
            const ov = openSheet('확인', body, '<button class="bt" data-k="no">취소</button><button class="bt pri" data-k="yes">회수 완료</button>');
            const yes = ov.querySelector('[data-k=yes]');
            const upd = () => { yes.disabled = !ov.querySelector('.imp input:checked'); };
            ov.querySelectorAll('.imp input').forEach(x => x.onchange = upd); upd();
            ov.querySelector('[data-k=no]').onclick = () => { closeSheet(); res(null); };
            ov.querySelector('[data-act=close]').onclick = () => { closeSheet(); res(null); };
            yes.onclick = () => { const p = [...ov.querySelectorAll('.imp input:checked')].map(x => +x.dataset.n); closeSheet(); res(p); };
        });
        if (!picks) return;
        let ended = false;
        const r = await compWrite(it.ref_id, 'status,devices,memo_list', row => {
            if (row.status === '종료') return '업체관리는 이미 종료돼 있어';
            const dv = (Array.isArray(row.devices) ? row.devices : []).map(x => Object.assign({}, x));
            const k = dv.filter(x => !x.kind || x.kind === 'kiosk');
            const got = picks.map(n => k[n]).filter(x => x && x.lease && !x.returned);
            if (!got.length) return '업체관리에서 이미 회수돼 있어';
            got.forEach(x => { x.returned = d; });
            const nums = k.length > 1 ? ` (${got.map(x => NUMS[k.indexOf(x)] || '').join('')})` : '';
            const patch = { devices: dv, memo_list: memoPut(row.memo_list, '• 기기 회수 완료' + nums, d) };
            if (!k.some(x => !x.returned)) { patch.status = '종료'; ended = true; }
            return patch;
        });
        synced(r, ended ? '업체관리도 회수 완료 · 업체 종료했어 ✅' : '업체관리에 기기 회수 넣었어 ✅');
    }
    async function syncInstall(it, c) {
        const d = doneDay(it);
        const kiosk = (Array.isArray(c.devices) ? c.devices : []).map((x, i) => ({ x, i })).filter(o => !o.x.kind || o.x.kind === 'kiosk');
        const empty = kiosk.map((o, k) => Object.assign({ n: k + 1 }, o)).filter(o => !o.x.date);
        if (!empty.length) return;
        const body = `<div class="ask"><p>업체관리 "${esc(c.place_name)}"에 설치날짜 <b>${dayTxt(d)}</b> 넣을까?${empty.length > 1 ? '<br>설치한 기기를 골라줘' : ''}</p></div>
            ${empty.length > 1 ? `<div class="imp">${empty.map(o => `<label><input type="checkbox" data-i="${o.i}"><span class="nm">기기 ${o.n}${[o.x.model, o.x.type].filter(Boolean).length ? ' · ' + esc([o.x.model, o.x.type].filter(Boolean).join(' ')) : ''}</span><span class="rg">${o.x.lease ? `임대 ${esc(o.x.period || '1개월')}${o.x.period !== '무기한' && !o.x.end && endOf(d, o.x.period) ? ' → 끝 ' + dayTxt(iso(endOf(d, o.x.period))) : ''}` : '설치날짜 빈 칸'}</span></label>`).join('')}</div>` : ''}
            <div class="hint">· 이력에 "• 기기 설치 완료" 기록</div>`;
        const picks = await new Promise(res => {
            const ov = openSheet('확인', body, '<button class="bt" data-k="no">취소</button><button class="bt pri" data-k="yes">설치날짜 넣기</button>');
            const yes = ov.querySelector('[data-k=yes]');
            const upd = () => { yes.disabled = empty.length > 1 && !ov.querySelector('.imp input:checked'); };
            ov.querySelectorAll('.imp input').forEach(x => x.onchange = upd); upd();
            ov.querySelector('[data-k=no]').onclick = () => { closeSheet(); res(null); };
            ov.querySelector('[data-act=close]').onclick = () => { closeSheet(); res(null); };
            yes.onclick = () => { const p = empty.length > 1 ? [...ov.querySelectorAll('.imp input:checked')].map(x => +x.dataset.i) : [empty[0].i]; closeSheet(); res(p); };
        });
        if (!picks) return;
        synced(await compWrite(it.ref_id, 'devices,memo_list', row => {
            const dv = (Array.isArray(row.devices) ? row.devices : []).map(x => Object.assign({}, x));
            const patch = {};
            let n = 0;
            picks.forEach(i => {
                const x = dv[i]; if (!x || (x.kind && x.kind !== 'kiosk') || x.date) return;
                x.date = d; n++;
                if (x.lease && x.period !== '무기한' && !x.end) { const e = endOf(d, x.period); if (e) x.end = iso(e); }
            });
            if (n) patch.devices = dv;
            if (!Object.keys(patch).length) return '업체관리에 설치날짜가 이미 들어가 있어';
            patch.memo_list = memoPut(row.memo_list, '• 기기 설치 완료', d);
            return patch;
        }), '업체관리에 설치날짜 넣었어 ✅');
    }
    const memoId = () => 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
    const asOf = (ref) => { const c = comps.get(ref); return c && Array.isArray(c.memo_list) ? c.memo_list : []; };
    const mine = (m) => !me.guest && !!m.id && !!m.author && (m.author === me.name || m.author === me.email);
    const ymd = (s) => { const m = String(s || '').match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : String(s || ''); };
    const blank = (t) => /^[•\-\s]*$/.test(t);
    let asRef = null, asEdit = null;
    function asView(t) {
        return String(t || '').split('\n').map(line => {
            let m = line.match(/^ {2}-\s?(.*)$/);
            if (m) return `<div class="bl sub"><i>-</i><span>${esc(m[1]) || '&nbsp;'}</span></div>`;
            m = line.match(/^•\s?(.*)$/);
            return m ? `<div class="bl"><i>•</i><span>${esc(m[1]) || '&nbsp;'}</span></div>` : `<div>${esc(line) || '&nbsp;'}</div>`;
        }).join('');
    }
    function asRow(ref) {
        const l = asOf(ref);
        const md2 = (d) => /^\d{4}-/.test(d) ? d.slice(5).replace('-', '/') : d;
        const body = l.length ? l.slice(-5).reverse().map(m => `<div class="ab-it"><b>${esc(md2(ymd(m.date)))}</b><div class="tx">${asView(m.text)}</div></div>`).join('') : '<div class="ab-none">아직 이력이 없어</div>';
        return `<div class="as-blk" data-act="as" data-id="${esc(ref)}" data-as-row="${esc(ref)}"><div class="ab-h"><span class="k">이력 · 메모</span>${l.length ? `<span class="n">${l.length}건</span>` : ''}<span class="go">${me.guest ? '전체 보기' : '전체 · 쓰기'} ›</span></div><div class="ab-b">${body}</div></div>`;
    }
    function asSync(ref) {
        render();
        document.querySelectorAll('[data-as-row]').forEach(el => { if (el.dataset.asRow === ref) el.outerHTML = asRow(ref); });
    }
    function asClose() { const o = $('#scAsOv'); if (o) o.remove(); asRef = null; asEdit = null; }
    async function asFetch(ref) {
        await fresh();
        const get = () => sb.from('companies').select('memo_list,updated_at').eq('id', ref).single();
        let r = await get();
        if (r.error && isJwt(r.error)) { await fresh(true); r = await get(); }
        if (r.error) throw r.error;
        const c = comps.get(ref); if (c) c.memo_list = Array.isArray(r.data.memo_list) ? r.data.memo_list : [];
        return r.data;
    }
    function asGrow(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; }
    function drawAs(toEnd) {
        const box = $('#scAsOv .as-list'); if (!box) return;
        const l = asOf(asRef);
        const others = !me.guest && l.some(m => !mine(m));
        box.innerHTML = l.length ? l.map(m => {
            const own = mine(m), ed = own && asEdit === m.id;
            return `<div class="as-it ${own ? 'own' : ''}" data-mid="${esc(m.id || '')}"><div class="mt"><b>${esc(ymd(m.date))}</b>${m.author ? `<span>· ${esc(m.author)}</span>` : ''}${own && !ed ? '<button class="as-e" data-k="edit">✏️ 고치기</button>' : ''}</div>${ed
                ? `<textarea class="in as-ta" rows="2">${esc(m.text || '')}</textarea><div class="as-eb"><button class="bt del" data-k="del">지우기</button><span></span><button class="bt" data-k="cancel">취소</button><button class="bt pri" data-k="save">저장</button></div>`
                : `<div class="tx">${asView(m.text)}</div>`}</div>`;
        }).join('') + (others ? '<div class="hint as-ft">내가 쓴 것만 여기서 고칠 수 있어 · 나머지는 업체관리에서</div>' : '') : '<div class="hint as-ft">아직 이력이 없어</div>';
        const ta = $('.as-it textarea', box);
        if (ta) { asGrow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
        else if (toEnd) box.scrollTop = box.scrollHeight;
    }
    async function openAs(ref) {
        const c = comps.get(ref); if (!c) return;
        asClose(); asRef = ref;
        const ov = document.createElement('div');
        ov.className = 'sc-ov as-ov'; ov.id = 'scAsOv';
        ov.innerHTML = `<div class="sc-sheet as-sheet" role="dialog" aria-label="이력 · 메모"><div class="sc-sh"><h3>📝 ${esc(c.place_name || '')} · 이력 · 메모</h3><button class="sc-x" data-k="x" aria-label="닫기">✕</button></div><div class="sc-sb as-list"></div>${me.guest ? '' : `<div class="as-new"><div class="row"><input class="in" type="date" id="asDate" max="9999-12-31" value="${todayISO()}"><span class="hint">- 스페이스 → • · Tab → 하위 줄</span></div><div class="as-nr"><textarea class="in as-ta" id="asText" rows="1" placeholder="• 오늘 한 일"></textarea><button class="bt pri" data-k="add">등록</button></div></div>`}</div>`;
        ov.addEventListener('mousedown', e => { if (e.target === ov) ov._down = true; });
        ov.addEventListener('click', e => { if (e.target === ov && ov._down) { asClose(); return; } ov._down = false; asClick(e); });
        bindBullets(ov);
        document.body.appendChild(ov);
        drawAs(true);
        try { await asFetch(ref); if (asRef === ref && !asEdit) drawAs(true); } catch (e) { console.error(e); toast('이력을 새로 못 받았어', true); }
    }
    async function asWrite(mutate) {
        if (me.guest) { toast('🔒 게스트는 보기만 할 수 있어요', true); return false; }
        const ref = asRef;
        const r = await compWrite(ref, 'memo_list', row => {
            const l = (Array.isArray(row.memo_list) ? row.memo_list : []).map(m => Object.assign({}, m));
            return mutate(l) || { memo_list: l };
        });
        if (typeof r === 'string') { toast(r, true); return false; }
        if (r) asSync(ref);
        return r;
    }
    async function asNoPhoto(mid) {
        const { count, error } = await sb.from('photos').select('id', { count: 'exact', head: true }).eq('company_id', asRef).eq('memo_id', mid);
        if (error) { console.error(error); toast('사진 확인을 못 해서 안 지웠어', true); return false; }
        if (count) { toast(`사진 ${count}장 붙은 이력은 업체관리에서 지워줘`, true); return false; }
        return true;
    }
    async function asClick(e) {
        const b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
        const k = b.dataset.k, box = b.closest('.as-it'), mid = box && box.dataset.mid;
        const gone = '이 이력이 없어졌거나 내가 쓴 게 아니야';
        if (k === 'x') { asClose(); return; }
        if (k === 'edit') { asEdit = mid; drawAs(); return; }
        if (k === 'cancel') { asEdit = null; drawAs(); return; }
        if (k === 'save') {
            const t = $('textarea', box).value.replace(/\s+$/, '');
            if (blank(t)) { toast('빈 칸은 저장 안 돼. 없애려면 지우기 눌러', true); return; }
            b.disabled = true;
            if (await asWrite(l => { const m = l.find(x => x.id === mid); if (!m || !mine(m)) return gone; m.text = t; })) { asEdit = null; drawAs(); toast('고쳤어'); }
            else b.disabled = false;
            return;
        }
        if (k === 'del') {
            if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '정말 지울까?'; return; }
            b.disabled = true;
            if (await asNoPhoto(mid) && await asWrite(l => { const i = l.findIndex(x => x.id === mid); if (i < 0 || !mine(l[i])) return gone; l.splice(i, 1); })) { asEdit = null; drawAs(); toast('지웠어'); }
            else b.disabled = false;
            return;
        }
        if (k === 'add') {
            const ta = $('#asText'), dt = $('#asDate'), t = ta.value.replace(/\s+$/, ''), d = dt.value || todayISO();
            if (blank(t)) { ta.focus(); return; }
            b.disabled = true;
            if (await asWrite(l => { let at = l.findIndex(m => ymd(m.date) > d); if (at < 0) at = l.length; l.splice(at, 0, { id: memoId(), date: d, text: t, author: me.name }); })) {
                ta.value = ''; asGrow(ta); dt.value = todayISO(); drawAs(true); toast('업체관리 이력에 들어갔어 ✅');
            }
            b.disabled = false;
        }
    }
    const BL = '• ', SBL = '  - ', UP = { [SBL]: BL, [BL]: '' };
    const markOf = (line) => line.startsWith(SBL) ? SBL : line.startsWith(BL) ? BL : '';
    function taPut(ta, s, e, txt) {
        ta.focus(); ta.setSelectionRange(s, e);
        let ok = false;
        try { ok = document.execCommand(txt ? 'insertText' : 'delete', false, txt); } catch (x) { }
        if (!ok) { ta.setRangeText(txt, s, e, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    function taMark(ta, ls, o, n) {
        const s = ta.selectionStart, e = ta.selectionEnd, d = n.length - o.length;
        taPut(ta, ls, ls + o.length, n);
        ta.setSelectionRange(Math.max(ls + n.length, s + d), Math.max(ls + n.length, e + d));
    }
    function bindBullets(root) {
        const isTa = (t) => t && t.classList && t.classList.contains('as-ta');
        root.addEventListener('focusin', e => { const ta = e.target; if (isTa(ta) && !ta.value) { ta.value = BL; ta.setSelectionRange(2, 2); } });
        root.addEventListener('keydown', e => {
            const ta = e.target; if (!isTa(ta)) return;
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); const b = ta.id === 'asText' ? $('[data-k=add]', root) : $('[data-k=save]', ta.closest('.as-it')); if (b) b.click(); return; }
            if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
            const s = ta.selectionStart, en = ta.selectionEnd, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1, before = v.slice(ls, s);
            let le = v.indexOf('\n', en); if (le < 0) le = v.length;
            const mk = markOf(v.slice(ls, le));
            if (e.key === 'Enter' && !e.shiftKey) {
                if (!mk || s < ls + mk.length) return;
                e.preventDefault();
                if (before === mk && s === en && !v.slice(en, le).trim()) taMark(ta, ls, mk, UP[mk]);
                else taPut(ta, s, en, '\n' + mk);
            } else if (e.key === 'Tab' && mk) {
                e.preventDefault();
                if (e.shiftKey) taMark(ta, ls, mk, UP[mk]);
                else if (mk === BL) taMark(ta, ls, mk, SBL);
            } else if (e.key === 'Backspace' && s === en && mk && before === mk) {
                e.preventDefault(); taMark(ta, ls, mk, UP[mk]);
            }
        });
        root.addEventListener('input', e => {
            const ta = e.target; if (!isTa(ta)) return;
            asGrow(ta);
            if (e.isComposing || e.data !== ' ') return;
            const s = ta.selectionStart, ls = ta.value.lastIndexOf('\n', s - 1) + 1, before = ta.value.slice(ls, s);
            if (before === '- ') taPut(ta, ls, s, BL);
            else if (before === BL + '- ') taPut(ta, ls, s, SBL);
        });
    }
    async function renumber(d, list) {
        const changed = [];
        list.forEach((it, i) => { if (it.ord !== i || it._dirty) { it.ord = i; changed.push(pick(it, ['day', 'grp', 'ord'])); } delete it._dirty; });
        return changed;
    }
    async function reorder(id, to) {
        const it = items.find(x => x.id === id); if (!it || !it.day) return;
        const list = dayList(it.day); list.splice(list.indexOf(it), 1); list.splice(to, 0, it);
        const rows = await renumber(it.day, list); render(); await save('sch_items', rows);
    }

    function bulkMove() {
        const ids = [...mapPick].filter(id => { const it = items.find(x => x.id === id); return it && !it.day; });
        if (!ids.length) { toast('날짜 미정에서 체크한 곳이 없어', true); return; }
        const today = todayISO();
        const body = `<div class="fl"><label>날짜</label><div class="row"><input class="in" type="date" id="bkDay" style="width:160px" value="${today}"></div></div>
            <label class="bk-done"><input type="checkbox" id="bkDone" checked> ✓ 이미 끝난 일정이라 완료로 표시</label>
            <div class="hint">고른 <b>${ids.length}곳</b>을 한꺼번에 그 날로 옮겨. 완료로 표시하면 업체관리 반영(회수·AS·설치) 확인창이 업체별로 차례로 떠.</div>`;
        openSheet(`📅 ${ids.length}곳 날짜 옮기기`, body, '<button class="bt" data-k="no">취소</button><button class="bt pri" data-k="yes">옮기기</button>', (ov) => {
            const dayEl = $('#bkDay', ov), doneEl = $('#bkDone', ov);
            dayEl.onchange = () => { if (dayEl.value) doneEl.checked = dayEl.value <= today; };
            ov.querySelector('[data-k=no]').onclick = () => closeSheet();
            ov.querySelector('[data-k=yes]').onclick = async () => {
                const day = dayEl.value; if (!day) { toast('날짜를 골라줘', true); return; }
                const done = doneEl.checked; closeSheet();
                const picked = ids.map(id => items.find(x => x.id === id)).filter(Boolean);
                picked.forEach(it => { it.day = day; it._dirty = true; if (done) it.status = '완료'; });
                const pid = new Set(picked.map(x => x.id));
                let rows = await renumber(day, displayOrder(day));
                rows = rows.concat(await renumber(null, dayList(null)));
                if (done) rows.forEach(r => { if (pid.has(r.id)) r.status = '완료'; });
                mapPick.clear(); openId = null; render();
                if (!await save('sch_items', rows)) { await loadItems(); render(); return; }
                toast(`${picked.length}곳을 ${dayTxt(day)}로 옮겼어${done ? ' · 완료 처리' : ''}`);
                if (done) for (const it of picked) await syncCompany(it);
            };
        });
    }
    async function dropTo(id, toDay, beforeId, toGrp) {
        const it = items.find(x => x.id === id); if (!it) return;
        const fromDay = it.day || null;
        toDay = toDay === 'none' ? null : toDay;
        const target = (toDay === null ? dayList(null) : displayOrder(toDay)).filter(x => x !== it);
        let pos = target.length;
        if (beforeId) { const b = target.findIndex(x => x.id === beforeId); if (b >= 0) pos = b; }
        let grp = it.grp;
        if (toDay !== null && beforeId) grp = (items.find(x => x.id === beforeId) || {}).grp || '';
        else if (toDay !== null && toGrp !== undefined) { grp = toGrp; const last = target.map(x => x.grp).lastIndexOf(toGrp); if (last >= 0) pos = last + 1; }
        if (it.day !== toDay || it.grp !== grp) it._dirty = true;
        it.day = toDay; it.grp = grp;
        target.splice(pos, 0, it);
        let rows = await renumber(toDay, target);
        if (fromDay !== toDay) rows = rows.concat(await renumber(fromDay, fromDay === null ? dayList(null) : displayOrder(fromDay)));
        render();
        if (!await save('sch_items', rows)) { await loadItems(); render(); }
    }
    function bindDrag(root) {
        root.addEventListener('dragstart', e => {
            const el = e.target.closest('[draggable="true"][data-id]'); if (!el) return;
            drag = { id: el.dataset.id }; el.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', el.dataset.id); } catch (er) { }
        });
        root.addEventListener('dragend', () => { drag = null; clearDrop(); document.querySelectorAll('.dragging').forEach(x => x.classList.remove('dragging')); });
        root.addEventListener('dragover', e => {
            if (!drag) return; const zone = e.target.closest('[data-drop]'); if (!zone) return;
            e.preventDefault(); clearDrop(); zone.classList.add('over');
            const card = e.target.closest('.sc-card[data-id]'); if (card && card.dataset.id !== drag.id) card.classList.add('drop-before');
        });
        root.addEventListener('drop', e => {
            if (!drag) return; const zone = e.target.closest('[data-drop]'); if (!zone) return;
            e.preventDefault(); const id = drag.id; drag = null; clearDrop();
            const card = e.target.closest('.sc-card[data-id]');
            const grpBox = e.target.closest('.sc-grp[data-g]');
            dropTo(id, zone.dataset.drop, card && card.dataset.id !== id ? card.dataset.id : null, !card && grpBox ? grpBox.dataset.g : undefined);
        });
    }
    function clearDrop() { document.querySelectorAll('.over,.drop-before').forEach(x => x.classList.remove('over', 'drop-before')); }

    async function carryOver() {
        const list = items.filter(x => inWeek(x.day) && x.status !== '완료');
        if (!list.length) { toast('이번 주에 넘길 일정이 없어'); return; }
        if (!await ask(`이번 주 안 끝난 일정 ${list.length}건을 다음 주 같은 요일로 옮길까?\n\n· 완료한 일정은 이번 주에 기록으로 남아\n· 출발 전 체크는 새로 시작해`, '다음 주로')) return;
        const rows = list.map(it => { it.day = iso(addDays(parseISO(it.day), 7)); it.chk = {}; return pick(it, ['day', 'chk']); });
        weekStart = addDays(weekStart, 7);
        if (await save('sch_items', rows)) toast(`${rows.length}건 다음 주로 옮겼어`);
        await reload();
    }

    function copyAddr(a) {
        a = String(a || '').trim(); if (!a) return;
        const ok = () => toast('주소 복사했어 📋 ' + (a.length > 24 ? a.slice(0, 24) + '…' : a));
        const fb = () => { const ta = document.createElement('textarea'); ta.value = a; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('복사 실패 ㅠ', true); } ta.remove(); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(a).then(ok, fb); else fb();
    }
    function openPrint() {
        if (view !== 'm') { printDays(pcWeeks(), '주간 일정'); return; }
        const g = gridDays(), mk = ymKey(monthStart), NTH = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째'];
        const wk = []; for (let i = 0; i < g.length; i += 7) wk.push(g.slice(i, i + 7));
        const row = (w, i) => { const n = w.reduce((a, d) => a + (d.slice(0, 7) === mk ? dayList(d).length : 0), 0); return `<label><input type="checkbox" data-w="${i}" checked><span class="nm">${NTH[i]} 주</span><span class="rg">${md(parseISO(w[0]))} ~ ${md(parseISO(w[6]))}${n ? ` · ${n}건` : ''}</span></label>`; };
        openSheet(`🖨 ${monthLabel()} 인쇄`, `<div class="hint">빼고 싶은 주는 체크 풀기 · 남은 주가 A4 한 장에 맞게 커져 · 인쇄 창에서 <b>PDF로 저장</b>도 돼</div><div class="imp">${wk.map(row).join('')}</div>`,
            '<button class="bt" data-act="close">취소</button><button class="bt pri" id="prGo">인쇄</button>', (ov) => {
            const go = $('#prGo', ov);
            const pick = () => [...ov.querySelectorAll('.imp input:checked')].map(x => wk[+x.dataset.w]);
            const upd = () => { const n = pick().length; go.disabled = !n; go.textContent = n === wk.length ? '전체 인쇄' : `${n}주 인쇄`; };
            ov.querySelectorAll('.imp input').forEach(x => x.onchange = upd); upd();
            go.onclick = () => { const p = pick(); closeSheet(); printMonth(p); };
        });
    }
    function prItem(it) {
        const inf = infoOf(it), lab = labelOf(it);
        const st = it.status === '완료' ? '<em class="ok">완료</em>' : '';
        return { inf, lab, st, p1: `${lab ? `<b class="pl g-${esc(it.grp)}">${lab}</b>` : ''}<span class="pn">${esc(inf.name)}</span>${it.kind ? `<span class="pk ${KCLS[it.kind] || 'k-et'}">${esc(it.kind)}</span>` : ''}${st}` };
    }
    function prHead(title, range, list) {
        const cnt = { all: list.length, done: list.filter(x => x.status === '완료').length };
        return `<div class="pt"><h1>${title}</h1><span class="pr">${range}</span><span class="ps">일정 ${cnt.all} · 완료 ${cnt.done}</span><span class="pw">(주)레아비전 · ${esc(me.name)} · ${todayISO().replace(/-/g, '.')} 출력</span></div>`;
    }
    function printDays(weeks, title) {
        const today = todayISO(), last = weeks[weeks.length - 1];
        const all = weeks.flat().flatMap(d => dayList(d));
        const cell = (d) => {
            const list = displayOrder(d), hol = HOLI[d];
            const body = list.length ? list.map(it => {
                const p = prItem(it), sub = [regionText(p.inf), it.time].filter(Boolean).join(' · ');
                return `<div class="pi ${it.status === '완료' ? 'dn' : ''}"><div class="p1">${p.p1}</div>${sub ? `<div class="p2">${esc(sub)}</div>` : ''}${it.memo ? `<div class="p3">${esc(it.memo).replace(/\n+/g, ' · ')}</div>` : ''}</div>`;
            }).join('') : '<div class="pe">–</div>';
            return `<td class="${d === today ? 'td' : ''}"><div class="ph"><b>${dowKo(d)}</b> ${md(parseISO(d))}${hol ? ` <span class="hl">${esc(hol)}</span>` : ''}<span class="pc">${list.length ? list.length + '건' : ''}</span></div>${body}</td>`;
        };
        const range = `${weeks[0][0].slice(0, 4)}년 ${md(parseISO(weeks[0][0]))} ~ ${md(parseISO(last[Math.min(4, last.length - 1)]))}`;
        printBox(prHead(title, range, all) + `<table class="w${weeks.length}">${weeks.map(ds => `<tr>${ds.map(cell).join('')}</tr>`).join('')}</table>`);
    }
    function printMonth(weeks) {
        const today = todayISO(), mk = ymKey(monthStart);
        const all = weeks.flat().filter(d => d.slice(0, 7) === mk).flatMap(d => dayList(d));
        const cell = (d) => {
            const out = d.slice(0, 7) !== mk, list = out ? [] : displayOrder(d), dw = parseISO(d).getDay(), hol = HOLI[d];
            const body = list.map(it => `<div class="mi ${it.status === '완료' ? 'dn' : ''}">${prItem(it).p1}</div>`).join('');
            return `<td class="${out ? 'out' : ''} ${d === today ? 'td' : ''}"><div class="ph ${dw === 0 || hol ? 'red' : dw === 6 ? 'sat' : ''}"><b>${parseISO(d).getDate()}</b>${hol ? ` <span class="hl">${esc(hol)}</span>` : ''}<span class="pc">${list.length ? list.length + '건' : ''}</span></div>${body}</td>`;
        };
        const h = Math.floor(640 / weeks.length);
        printBox(prHead('월간 일정', monthLabel(), all) + `<table class="mo"><tr class="dw">${['일', '월', '화', '수', '목', '금', '토'].map(x => `<th>${x}</th>`).join('')}</tr>${weeks.map(ds => `<tr style="height:${h}px">${ds.map(cell).join('')}</tr>`).join('')}</table>`);
    }
    function printBox(html) {
        const box = document.createElement('div'); box.id = 'scPrint';
        box.innerHTML = html;
        document.querySelectorAll('#scPrint').forEach(x => x.remove());
        document.body.appendChild(box);
        box.classList.add('mz');
        const W = 1050, H = 690;
        let z = 1;
        for (let i = 0; i < 4; i++) {
            box.style.width = Math.round(W / z) + 'px';
            const h = box.scrollHeight;
            if (h <= H / z) break;
            z = Math.max(0.35, z * H / (h * z));
        }
        box.classList.remove('mz');
        box.style.zoom = z < 1 ? String(z) : '';
        const done = () => { box.remove(); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
        setTimeout(() => window.print(), 60);
    }
    function copyText() {
        const L = [`[주간 현장 일정 ${md(weekStart)} ~ ${md(addDays(weekStart, 4))}]`];
        weekDays().forEach(d => {
            L.push('', `■ ${dowKo(d)} ${md(parseISO(d))}`);
            const list = displayOrder(d);
            if (!list.length) L.push('- 없음');
            list.forEach((it, i) => {
                const lab = labelOf(it), inf = infoOf(it);
                const tags = [lab && `[${lab}]`, it.time, it.kind && `(${it.kind})`].filter(Boolean).join(' ');
                L.push(`${i + 1}. ${it.status === '완료' ? '✔ ' : ''}${inf.name}${tags ? ' ' + tags : ''}${it.memo ? ' : ' + it.memo.replace(/\n+/g, ' ') : ''}${noteOf(it) ? ' → ' + noteOf(it).replace(/\n+/g, ' ') : ''}`);
            });
        });
        const pool = dayList(null);
        if (pool.length) { L.push('', '■ 날짜 미정'); pool.forEach(it => L.push(`- ${infoOf(it).name}${it.memo ? ' : ' + it.memo.replace(/\n+/g, ' ') : ''}`)); }
        const open = memos.filter(m => !m.done);
        if (open.length) { L.push('', '■ 잊지 말 것'); open.forEach(m => L.push('- ' + m.text)); }
        const txt = L.join('\n');
        const fallback = () => {
            const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); toast('글자로 복사했어 📋'); } catch (e) { toast('복사 실패 ㅠ', true); } ta.remove();
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(() => toast('글자로 복사했어 📋'), fallback); else fallback();
    }
    let naverP = null;
    function loadNaver() {
        if (window.naver && window.naver.maps && window.naver.maps.Service) return Promise.resolve();
        if (naverP) return naverP;
        naverP = new Promise((res, rej) => {
            window.navermap_authFailure = () => rej(new Error('네이버 지도 인증 실패 (Client ID · 사이트 주소 등록 확인)'));
            const sc = document.createElement('script');
            sc.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${NAVER_KEY}&submodules=geocoder`;
            sc.onload = () => { const t0 = Date.now(); (function wait() { if (window.naver && naver.maps && naver.maps.Service && naver.maps.Service.geocode) res(); else if (Date.now() - t0 > 8000) rej(new Error('지도 부품을 못 불러왔어')); else setTimeout(wait, 80); })(); };
            sc.onerror = () => rej(new Error('지도 부품을 못 불러왔어 (인터넷 확인)'));
            document.head.appendChild(sc);
        });
        naverP.catch(() => { naverP = null; });
        return naverP;
    }
    function geoCache() { try { return JSON.parse(localStorage.getItem(GEO_KEY) || '{}'); } catch (e) { return {}; } }
    function geoSave(c) { try { localStorage.setItem(GEO_KEY, JSON.stringify(c)); } catch (e) { } }
    function geocode(addr) {
        return new Promise(res => {
            try {
                naver.maps.Service.geocode({ query: addr, address: addr }, (status, r) => {
                    if (status !== naver.maps.Service.Status.OK || !r) return res(null);
                    const a = r.v2 && r.v2.addresses && r.v2.addresses[0];
                    if (a && a.x && a.y) return res([+a.y, +a.x]);
                    const it = r.result && r.result.items && r.result.items[0];
                    if (it && it.point) return res([+it.point.y, +it.point.x]);
                    res(null);
                });
            } catch (e) { res(null); }
        });
    }
    async function locate(list, onStep) {
        const cache = geoCache(); let changed = false;
        for (const p of list) {
            if (!p.addr) { p.pos = null; continue; }
            const key = p.addr.trim();
            if (key in cache) { p.pos = cache[key] || null; continue; }
            p.pos = await geocode(key);
            if (!p.pos) {
                const short = key.replace(/\s*[,(].*$/, '').split(/\s+/).slice(0, 4).join(' ');
                if (short && short !== key) p.pos = await geocode(short);
            }
            cache[key] = p.pos || 0; changed = true;
            if (onStep) onStep();
        }
        if (changed) geoSave(cache);
    }
    function mapTargets(day) {
        if (day === 'none') {
            const list = dayList(null);
            const pick = list.filter(it => mapPick.has(it.id));
            return (pick.length ? pick : list).map((it, i) => ({ it, lab: (it.grp || '') + (i + 1), g: it.grp || '' }));
        }
        if (isMobile()) return dayList(day).map((it, i) => ({ it, lab: String(i + 1), g: '' }));
        return displayOrder(day).map(it => ({ it, lab: labelOf(it) || '•', g: it.grp || '' }));
    }
    const GCOL = { A: '#2563EB', B: '#15803D', C: '#B45309', D: '#7E22CE', E: '#BE123C', F: '#0F766E', '': '#475569' };
    async function openMap(day) {
        const tg = mapTargets(day);
        if (!tg.length) { toast('지도로 볼 곳이 없어'); return; }
        const title = day === 'none' ? `🗺 날짜 미정 ${tg.length}곳` : `🗺 ${md(parseISO(day))} (${dowKo(day)}) 동선`;
        const pts = tg.map(t => { const inf = infoOf(t.it); return Object.assign(t, { name: inf.name, addr: inf.naviAddr || inf.addr, region: shortRegion(inf), on: t.it.status !== '완료' }); });
        const withPool = day !== 'none' && dayList(null).length;
        const bases = BASE_DEF.filter(d => me.bases && me.bases[d.k]).map(d => Object.assign({ base: true, addr: me.bases[d.k] }, d));
        let se = seLoad(); if (se.s && !bases.some(b => b.k === se.s)) se.s = ''; if (se.e && !bases.some(b => b.k === se.e)) se.e = '';
        const baseOf = (k) => bases.find(b => b.k === k);
        const baseRow = (b, role) => b ? `<button class="mp-row base" data-base="${b.k}"><label class="mp-on" data-role="${role === '출발' ? 's' : 'e'}" title="빼기"><input type="checkbox" checked></label><span class="mp-n star">${b.icon}</span><span class="nm">${b.name}</span><span class="rg">${role}${b.done && !b.pos ? ' · 위치 못 찾음' : ''}</span><span class="mp-cp" title="주소 복사">📋</span></button>` : '';
        const ov = openSheet(title, `<div class="mp-wrap"><div class="mp-map" id="mpMap"><div class="mp-msg" id="mpMsg">지도 불러오는 중…</div></div>
            <div class="mp-side"><div class="mp-list" id="mpList"></div>${seHtml()}${withPool ? `<label class="mp-opt"><input type="checkbox" id="mpPool"> 날짜 미정도 같이 (회색)</label>` : ''}${isMobile() ? '<div class="mp-routes"><button class="bt navi" id="mpRoute" disabled>🧭 네이버 경로</button><button class="bt kakao" id="mpKakao" disabled>🚗 카카오내비</button></div>' : ''}<div class="hint">${day !== 'none' && !me.guest && !isMobile() ? '목록을 끌어서 순서 바꾸기 · ' : ''}핀 = 대략 위치 · 길은 [네이버지도]로</div></div></div>`, '');
        ov.querySelector('.sc-sheet').classList.add('mp-sheet');
        const drawList = () => {
            const box = $('#mpList', ov); if (!box) return;
            box.innerHTML = baseRow(baseOf(se.s), '출발') + pts.map((p, i) => `<div class="mp-row ${p.pos === null && p.done ? 'no' : ''} ${!p.pool && !p.on ? 'off' : ''}" data-i="${i}" ${day !== 'none' && !p.pool && !me.guest ? 'draggable="true"' : ''}>${day !== 'none' && !p.pool && !me.guest ? '<span class="mp-h">⠿</span>' : ''}${!p.pool ? `<label class="mp-on" title="경로에 넣기/빼기"><input type="checkbox" ${p.on ? 'checked' : ''}></label>` : ''}<span class="mp-n" style="background:${p.pool ? '#94A3B8' : GCOL[p.g]}">${esc(p.lab)}</span><span class="nm">${esc(p.name)}</span><span class="rg">${p.done && !p.pos ? (p.addr ? '위치 못 찾음' : '주소 없음') : (p.it.status === '완료' ? '✓ 완료' : esc(p.region))}</span>${p.addr ? '<span class="mp-cp" title="주소 복사 (네이버 지도 경유지에 붙여넣기)">📋</span>' : ''}</div>`).join('') + baseRow(baseOf(se.e), '도착');
        };
        function seHtml() {
            if (!bases.length) return me.guest ? '' : '<button class="mp-opt mp-addbase" data-act="bases">📍 회사·집 기준점 넣기</button>';
            const opt = (v, t, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`;
            const bo = (cur) => bases.map(b => opt(b.k, `${b.icon} ${b.name}`, cur)).join('');
            return `<div class="mp-se"><label>출발<select id="mpS">${opt('', isMobile() ? '📍 내 위치' : '—', se.s)}${bo(se.s)}</select></label><label>도착<select id="mpE">${opt('', '마지막 곳', se.e)}${bo(se.e)}</select></label></div>`;
        }
        drawList();
        try { await loadNaver(); } catch (e) { const m = $('#mpMsg', ov); if (m) m.innerHTML = `<b>${esc(e.message)}</b>`; return; }
        if (!$('#mpMap', ov)) return;
        const N = naver.maps;
        const map = new N.Map('mpMap', { center: new N.LatLng(36.4, 127.8), zoom: 7, mapDataControl: false, scaleControl: false, logoControlOptions: { position: N.Position.BOTTOM_LEFT } });
        const info = new N.InfoWindow({ content: '', borderWidth: 0, backgroundColor: 'transparent', disableAnchor: true, pixelOffset: new N.Point(0, -6) });
        const markers = [];
        const addMarker = (p, i) => {
            if (!p.pos) return;
            const col = p.pool || !p.on ? '#94A3B8' : GCOL[p.g];
            const m = new N.Marker({ position: new N.LatLng(p.pos[0], p.pos[1]), map, zIndex: p.pool ? 10 : 100 + i,
                icon: { content: `<div class="mp-pin${p.pool ? ' pool' : ''}${!p.pool && !p.on ? ' off' : ''}"><span style="background:${col}">${esc(p.lab)}</span><em>${esc(p.name)}</em></div>`, anchor: new N.Point(14, 14) } });
            N.Event.addListener(m, 'click', () => showInfo(p, m));
            p.marker = m; markers.push(m);
        };
        const showInfo = (p, m) => {
            const nav = p.addr ? `<a class="bt" href="https://map.naver.com/p/search/${encodeURIComponent(p.addr)}" target="_blank" rel="noopener">네이버지도</a>` : '';
            const el = document.createElement('div'); el.className = 'mp-info';
            el.innerHTML = `<b>${esc(p.lab)} ${esc(p.name)}</b><small>${esc(p.addr || '')}</small><div>${nav}${p.addr ? '<button class="bt" data-k="cp">📋 주소</button>' : ''}<button class="bt" data-k="ed">✏️ 일정</button></div>`;
            const ed = el.querySelector('[data-k=ed]'); if (ed) ed.onclick = (ev) => { ev.stopPropagation(); closeSheet(); openEdit(p.it.id); };
            const cp = el.querySelector('[data-k=cp]'); if (cp) cp.onclick = (ev) => { ev.stopPropagation(); copyAddr(p.addr); };
            info.setContent(el);
            info.open(map, m);
        };
        const drawBases = () => {
            bases.forEach(b => {
                if (b.marker) { b.marker.setMap(null); b.marker = null; }
                if (!b.pos) return;
                const role = [se.s === b.k ? '출발' : '', se.e === b.k ? '도착' : ''].filter(Boolean).join('·');
                b.marker = new N.Marker({ position: new N.LatLng(b.pos[0], b.pos[1]), map, zIndex: 400,
                    icon: { content: `<div class="mp-pin base${role ? ' on' : ''}"><span>${b.icon}</span><em>${b.name}${role ? ' · ' + role : ''}</em></div>`, anchor: new N.Point(15, 15) } });
            });
        };
        const fit = () => {
            const on = pts.filter(p => p.pos && (!p.pool || ($('#mpPool', ov) || {}).checked)).concat(bases.filter(b => b.pos && (se.s === b.k || se.e === b.k)));
            if (!on.length) return;
            if (on.length === 1) { map.setCenter(new N.LatLng(on[0].pos[0], on[0].pos[1])); map.setZoom(14); return; }
            const b = new N.LatLngBounds(new N.LatLng(on[0].pos[0], on[0].pos[1]), new N.LatLng(on[0].pos[0], on[0].pos[1]));
            on.forEach(p => b.extend(new N.LatLng(p.pos[0], p.pos[1])));
            map.fitBounds(b, { top: 50, right: 50, bottom: 50, left: 50 });
        };
        const msg = $('#mpMsg', ov); if (msg) msg.remove();
        await locate(pts.concat(bases), () => {}); pts.forEach(p => { p.done = true; }); bases.forEach(b => { b.done = true; });
        if (!$('#mpMap', ov)) return;
        pts.forEach(addMarker); drawBases(); drawList(); fit();
        const rb = $('#mpRoute', ov);
        const routePts = () => pts.filter(p => p.pos && !p.pool && p.on);
        const kb = $('#mpKakao', ov);
        const updRoute = () => { const n = routePts().length; if (rb) rb.disabled = !n; if (kb) kb.disabled = !n; };
        if (rb) rb.onclick = () => openNaverRoute(routePts(), baseOf(se.s), baseOf(se.e));
        if (kb) kb.onclick = () => openKakaoRoute(routePts(), baseOf(se.e), kb);
        updRoute();
        ['mpS', 'mpE'].forEach(id => { const el = $('#' + id, ov); if (el) el.onchange = () => { se = { s: $('#mpS', ov).value, e: $('#mpE', ov).value }; seSave(se); drawBases(); drawList(); fit(); }; });
        let mDrag = null;
        const listEl = $('#mpList', ov);
        const relabel = () => {
            const fresh = mapTargets(day), old = new Map(pts.filter(p => !p.pool).map(p => [p.it.id, p]));
            pts.filter(p => !p.pool && p.marker).forEach(p => p.marker.setMap(null));
            const pool = pts.filter(p => p.pool);
            pts.length = 0;
            fresh.forEach(t => { const o = old.get(t.it.id) || {}; const inf = infoOf(t.it); pts.push(Object.assign(t, { name: inf.name, addr: inf.naviAddr || inf.addr, region: shortRegion(inf), pos: o.pos || null, done: true, on: o.on !== undefined ? o.on : t.it.status !== '완료' })); });
            pool.forEach(p => pts.push(p));
            pts.forEach((p, i) => { if (!p.pool) addMarker(p, i); });
            info.close(); drawList();
        };
        if (day !== 'none') {
            listEl.addEventListener('dragstart', e => { const r = e.target.closest('.mp-row[draggable]'); if (!r) return; mDrag = pts[+r.dataset.i]; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'x'); } catch (er) { } });
            listEl.addEventListener('dragend', () => { mDrag = null; listEl.querySelectorAll('.dragging,.drop-before').forEach(x => x.classList.remove('dragging', 'drop-before')); });
            listEl.addEventListener('dragover', e => { if (!mDrag) return; e.preventDefault(); listEl.querySelectorAll('.drop-before').forEach(x => x.classList.remove('drop-before')); const r = e.target.closest('.mp-row[data-i]'); if (r && pts[+r.dataset.i] !== mDrag && !pts[+r.dataset.i].pool) r.classList.add('drop-before'); });
            listEl.addEventListener('drop', async e => {
                if (!mDrag) return; e.preventDefault();
                const src = mDrag; mDrag = null;
                const r = e.target.closest('.mp-row[data-i]'); const tgt = r ? pts[+r.dataset.i] : null;
                if (tgt === src) return;
                await dropTo(src.it.id, day, tgt && !tgt.pool ? tgt.it.id : null);
                relabel();
            });
        }
        $('#mpList', ov).onclick = (e) => {
            const b = e.target.closest('.mp-row'); if (!b) return;
            if (e.target.closest('.mp-cp')) {
                const a = b.dataset.base ? (baseOf(b.dataset.base) || {}).addr : (pts[+b.dataset.i] || {}).addr;
                copyAddr(a); return;
            }
            if (e.target.closest('.mp-on') && b.dataset.base) {
                e.preventDefault();
                const sel = $(e.target.closest('.mp-on').dataset.role === 's' ? '#mpS' : '#mpE', ov);
                if (sel) { sel.value = ''; sel.onchange(); }
                return;
            }
            if (e.target.closest('.mp-on')) {
                e.preventDefault();
                const i = +b.dataset.i, p = pts[i]; if (!p) return;
                p.on = !p.on;
                if (p.marker) { p.marker.setMap(null); p.marker = null; }
                addMarker(p, i); info.close(); drawList(); updRoute();
                return;
            }
            if (b.dataset.base) { const bb = baseOf(b.dataset.base); if (bb && bb.marker) { map.setCenter(bb.marker.getPosition()); if (map.getZoom() < 12) map.setZoom(12); } return; }
            const p = pts[+b.dataset.i];
            if (p && p.pos && p.marker) { map.setCenter(p.marker.getPosition()); if (map.getZoom() < 13) map.setZoom(13); showInfo(p, p.marker); }
        };
        const poolCk = $('#mpPool', ov);
        if (poolCk) poolCk.onchange = async () => {
            if (poolCk.checked) {
                const extra = dayList(null).map((it, i) => { const inf = infoOf(it); return { it, lab: String(i + 1), g: '', pool: true, name: inf.name, addr: inf.naviAddr || inf.addr, region: shortRegion(inf) }; });
                await locate(extra); extra.forEach(p => { p.done = true; });
                const base = pts.length; extra.forEach((p, i) => { pts.push(p); addMarker(p, base + i); });
            } else {
                for (let i = pts.length - 1; i >= 0; i--) if (pts[i].pool) { if (pts[i].marker) pts[i].marker.setMap(null); pts.splice(i, 1); }
            }
            info.close(); drawList(); fit();
        };
    }

    const BASE_DEF = [{ k: 'office', icon: '🏢', name: '회사' }, { k: 'home', icon: '🏠', name: '집' }];
    function openBases() {
        if (me.guest) return;
        const b = me.bases || {};
        const body = `<div class="hint">지도에 ★로 뜨고, 경로 출발·도착으로 고를 수 있어. 내 계정에만 저장돼 (PC·폰 같이).</div>
            ${BASE_DEF.map(d => `<div class="fl"><label>${d.icon} ${d.name}</label><input class="in" id="bs_${d.k}" placeholder="도로명 주소 (예: 서울 마포구 월드컵북로 400)" value="${esc(b[d.k] || '')}"></div>`).join('')}`;
        openSheet('📍 기준점', body, '<button class="bt" data-act="close">취소</button><button class="bt pri" id="bsSave">저장</button>', (ov) => {
            $('#bsSave', ov).onclick = async () => {
                const nb = {}; BASE_DEF.forEach(d => { const v = $('#bs_' + d.k, ov).value.trim(); if (v) nb[d.k] = v; });
                const btn = $('#bsSave', ov); btn.disabled = true;
                const { error } = await sb.auth.updateUser({ data: { sch_bases: nb } });
                if (error) { btn.disabled = false; toast('저장 실패: ' + error.message, true); return; }
                me.bases = nb; closeSheet(); toast('기준점 저장했어 📍');
            };
            setTimeout(() => $('#bs_office', ov).focus(), 30);
        });
    }
    const SE_KEY = 'rheaSchSE';
    function seLoad() { try { return JSON.parse(localStorage.getItem(SE_KEY) || '{}'); } catch (e) { return {}; } }
    function seSave(v) { try { localStorage.setItem(SE_KEY, JSON.stringify(v)); } catch (e) { } }

    function openNaverRoute(list, sBase, eBase) {
        if (!list.length) return;
        if (sBase && !sBase.pos) sBase = null; if (eBase && !eBase.pos) eBase = null;
        const max = eBase ? 5 : 6;
        if (list.length > max) toast(`경유지는 5곳까지라 앞 ${max}곳만 넣었어`);
        location.href = naverRouteUrl(list, /Android/i.test(navigator.userAgent), sBase, eBase);
    }
    function naverRouteUrl(list, android, sBase, eBase) {
        const use = list.slice(0, eBase ? 5 : 6);
        const dest = eBase || use[use.length - 1], via = eBase ? use : use.slice(0, -1);
        const q = new URLSearchParams();
        if (sBase) { q.set('slat', sBase.pos[0]); q.set('slng', sBase.pos[1]); q.set('sname', sBase.name); }
        q.set('dlat', dest.pos[0]); q.set('dlng', dest.pos[1]); q.set('dname', dest.name);
        via.forEach((p, i) => { q.set(`v${i + 1}lat`, p.pos[0]); q.set(`v${i + 1}lng`, p.pos[1]); q.set(`v${i + 1}name`, p.name); });
        q.set('appname', location.origin + location.pathname);
        const qs = q.toString().replace(/\+/g, '%20');
        return android ? `intent://route/car?${qs}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end`
                       : `nmap://route/car?${qs}`;
    }

    const KAKAO_JS_KEY = 'dc47619ab0bf7366511471a5b830c14c';
    let kakaoP = null;
    function loadKakao() {
        if (window.Kakao && window.Kakao.Navi) { if (!Kakao.isInitialized()) Kakao.init(KAKAO_JS_KEY); return Promise.resolve(); }
        if (kakaoP) return kakaoP;
        kakaoP = new Promise((res, rej) => {
            const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js';
            sc.onload = () => { try { if (!Kakao.isInitialized()) Kakao.init(KAKAO_JS_KEY); res(); } catch (e) { rej(e); } };
            sc.onerror = () => rej(new Error('카카오 부품을 못 불러왔어'));
            document.head.appendChild(sc);
        });
        kakaoP.catch(() => { kakaoP = null; });
        return kakaoP;
    }
    async function openKakaoOne(id, btn) {
        const it = items.find(x => x.id === id); if (!it) return;
        const inf = infoOf(it), p = { name: inf.name, addr: inf.naviAddr || inf.addr };
        if (!p.addr) return;
        if (btn) btn.disabled = true;
        try { await loadNaver(); await locate([p]); }
        catch (e) { toast('위치 찾기 실패: ' + (e.message || e), true); if (btn) btn.disabled = false; return; }
        if (btn) btn.disabled = false;
        if (!p.pos) { toast('주소로 위치를 못 찾았어', true); return; }
        openKakaoRoute([p], null, btn);
    }
    async function openKakaoRoute(list, eBase, btn) {
        if (!list.length) return;
        if (eBase && !eBase.pos) eBase = null;
        const max = eBase ? 3 : 4;
        if (list.length > max) toast(`카카오내비는 경유지 3곳까지라 앞 ${max}곳만 넣었어`);
        const use = list.slice(0, max);
        const dest = eBase || use[use.length - 1], via = eBase ? use : use.slice(0, -1);
        if (btn) btn.disabled = true;
        try {
            await loadKakao();
            Kakao.Navi.start({ name: dest.name, x: dest.pos[1], y: dest.pos[0], coordType: 'wgs84', routeInfo: true,
                viaPoints: via.map(p => ({ name: p.name, x: p.pos[1], y: p.pos[0] })) });
        } catch (e) { toast('카카오내비를 못 열었어: ' + (e.message || e), true); }
        finally { if (btn) btn.disabled = false; }
    }

    function openMove(id) {
        if (me.guest) return;
        const it = items.find(x => x.id === id); if (!it) return;
        const today = todayISO(), w0 = mondayOf(new Date());
        const row = (label, start) => `<div class="mv-h">${label}</div><div class="mv-row">${[0, 1, 2, 3, 4].map(i => {
            const d = iso(addDays(start, i));
            return `<button class="mv-d ${d === it.day ? 'cur' : ''} ${d === today ? 'td' : ''} ${d < today ? 'past' : ''} ${HOLI[d] ? 'red' : ''}" data-d="${d}"><b>${DAY_KO[i]}</b><span>${parseISO(d).getDate()}</span></button>`;
        }).join('')}</div>`;
        const body = row('이번 주', w0) + row('다음 주', addDays(w0, 7)) +
            `<div class="mv-ex"><label class="bt mv-pick">📅 다른 날짜<input type="date" id="mvDate" value="${it.day || ''}"></label><button class="bt ${it.day ? '' : 'on'}" data-d="">📌 날짜 미정</button></div>`;
        openSheet(`📅 ${esc(infoOf(it).name)}`, body, '', (ov) => {
            const go = async (d) => {
                d = d || null; closeSheet();
                if (d === (it.day || null)) return;
                openId = null;
                await dropTo(id, d || 'none', null);
                toast(d ? `${md(parseISO(d))} (${dowKo(d)})로 옮겼어` : '날짜 미정으로 뺐어');
            };
            ov.querySelectorAll('[data-d]').forEach(b => b.onclick = () => go(b.dataset.d));
            $('#mvDate', ov).onchange = (e) => { if (e.target.value) go(e.target.value); };
        });
    }
    /* 폰: 카드를 꾹 누르면 떠오르고, 끌어서 순서 바꾸기 (날짜 있는 날만) */
    function bindHold(root) {
        let t = null, d = null, sx = 0, sy = 0, y = 0, raf = 0;
        const stop = () => { clearTimeout(t); t = null; };
        const place = () => {
            const dy = y - sy + window.scrollY - d.scroll, step = d.box[d.i].h + d.gap, me0 = d.box[d.i];
            d.to = d.i;
            d.box.forEach((b, k) => {
                if (k === d.i) return;
                const mid = b.top + b.h / 2;
                let shift = 0;
                if (k > d.i && me0.top + me0.h + dy > mid) { shift = -step; d.to++; }
                if (k < d.i && me0.top + dy < mid) { shift = step; d.to--; }
                b.el.style.transform = shift ? `translateY(${shift}px)` : '';
            });
            d.card.style.transform = `translateY(${dy}px)`;
        };
        const roll = () => {
            if (!d) return;
            const v = y < 230 ? -7 : y > window.innerHeight - 90 ? 7 : 0;
            if (v) { window.scrollBy(0, v); place(); }
            raf = requestAnimationFrame(roll);
        };
        const lift = (card) => {
            t = null;
            if (card.classList.contains('undated') || !card.isConnected) return;
            const els = [...card.parentElement.querySelectorAll(':scope > .sc-mc')];
            const box = els.map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top, h: r.height }; });
            const i = els.indexOf(card);
            d = { card, box, i, to: i, scroll: window.scrollY, gap: parseFloat(getComputedStyle(card).marginBottom) || 0 };
            holdFired = true;
            card.parentElement.classList.add('sorting'); card.classList.add('drag');
            if (navigator.vibrate) navigator.vibrate(15);
            raf = requestAnimationFrame(roll);
        };
        const drop = (keep) => {
            stop(); if (!d) return;
            cancelAnimationFrame(raf);
            const { card, i, to } = d; d = null;
            if (keep && to !== i && card.isConnected) reorder(card.dataset.id, to); else render();
        };
        root.addEventListener('touchstart', e => {
            const hd = e.target.closest('.sc-mc .hd'); if (!hd || me.guest || e.touches.length > 1) return;
            sx = e.touches[0].clientX; sy = y = e.touches[0].clientY; holdFired = false;
            stop(); t = setTimeout(() => lift(hd.closest('.sc-mc')), 400);
        }, { passive: true });
        root.addEventListener('touchmove', e => {
            y = e.touches[0].clientY;
            if (d) { e.preventDefault(); place(); return; }
            if (t && (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(y - sy) > 10)) stop();
        }, { passive: false });
        root.addEventListener('touchend', e => { if (holdFired) { e.preventDefault(); holdFired = false; } drop(true); }, { passive: false });
        root.addEventListener('touchcancel', () => { holdFired = false; drop(false); });
        root.addEventListener('contextmenu', e => { if (e.target.closest('.sc-mc .hd')) e.preventDefault(); });
    }
    let holdFired = false;
    function openCall(id) {
        const it = items.find(x => x.id === id); if (!it) return;
        const ph = phonesOf(it);
        openSheet('누구에게 걸까요?', `<div class="imp">${ph.map((p, i) => `<a class="bt ${i === 0 ? 'call' : ''}" style="justify-content:flex-start;margin-top:5px;width:100%" href="tel:${p.tel}">📞 <span style="opacity:.75;font-size:13px">${esc(p.tag)}</span> ${esc(p.name)} · ${esc(p.shown)}</a>`).join('')}</div>`, '');
    }

    function openMenu() {
        closeMenu();
        const m = document.createElement('div'); m.className = 'sc-menu'; m.id = 'scMenu';
        m.innerHTML = `<a href="${DASH}">🏰 업체관리</a>
            <button class="w-only" data-act="import">📦 회수대기 불러오기</button>
            ${view === 'm' ? '' : '<button data-act="copy">📋 글자로 복사</button>'}
            ${view === 'm' ? '' : '<button class="w-only" data-act="carry">↪ 미완료 다음 주로</button>'}
            <button data-act="reload">↻ 새로고침</button>
            <button class="w-only" data-act="bases">📍 기준점 (회사·집)</button>`;
        document.body.appendChild(m);
        setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 0);
    }
    function closeMenu() { const m = $('#scMenu'); if (m) m.remove(); }

    function onClick(e) {
        const fw = $('#mFab'); if (fw && !e.target.closest('#mFab')) fw.classList.remove('open');
        const el = e.target.closest('[data-act]'); if (!el) return;
        const a = el.dataset.act, id = el.dataset.id;
        if (el.tagName === 'INPUT' && a !== 'ck' && a !== 'memo-done' && a !== 'map-pick') return;
        if (a !== 'pgrp' && a !== 'pgrp-set') closeGrpPop();
        switch (a) {
            case 'close': closeSheet(); break;
            case 'wk': weekStart = addDays(weekStart, 7 * +el.dataset.n); if (isMobile()) { mSel = null; openId = null; } reload(); break;
            case 'mo': monthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + +el.dataset.n, 1); if (isMobile()) { mSel = null; openId = null; } reload(); break;
            case 'today': { const t = new Date(); weekStart = mondayOf(t); monthStart = new Date(t.getFullYear(), t.getMonth(), 1); mSel = todayISO(); openId = null; flashDay = isMobile() ? null : todayISO(); window.scrollTo(0, 0); render(); reload(); break; }
            case 'view': { const v = el.dataset.v; if (v === 'w1' || v === 'w2') { setPcW1(v === 'w1'); if (view !== 'w') setView('w'); else { openId = null; render(); } } else setView(v); break; }
            case 'mview': { const v = el.dataset.v; if (v === 'm') { setView('m'); break; } setMWeek(v === 'w'); openId = null; if (view === 'm') setView('w'); else { render(); window.scrollTo(0, 0); } break; }
            case 'm-day-go': setMWeek(false); mSel = el.dataset.day; openId = null; render(); window.scrollTo(0, 0); break;
            case 'mw-open': { setMWeek(false); mSel = el.dataset.day; openId = id; render(); const c = document.querySelector(`.sc-mc[data-id="${id}"]`); if (c) c.scrollIntoView({ block: 'center' }); break; }
            case 'mo-day': if (!drag) { const d = el.dataset.day; weekStart = mondayOf(parseISO(d)); flashDay = d; setView('w', true); } break;
            case 'add': openEdit(null, el.dataset.day || null); break;
            case 'tmpfix': { e.stopPropagation(); const t = items.find(x => x.id === id); if (t) fixTmp(t.ref_id, tmpOf(t), () => { t.note = ''; save('sch_items', { id: t.id, note: '' }); render(); }); break; }
            case 'edit': if (!drag) openEdit(id || el.closest('[data-id]').dataset.id); break;
            case 'import': openImport(); break;
            case 'pool-sort': { const k = Object.keys(SORTS); poolSort = k[(k.indexOf(poolSort) + 1) % k.length]; try { localStorage.setItem(SORT_KEY, poolSort); } catch (e) { } render(); break; }
            case 'copy': copyText(); break;
            case 'print': openPrint(); break;
            case 'carry': carryOver(); break;
            case 'bases': openBases(); break;
            case 'reload': reload(); break;
            case 'menu': e.stopPropagation(); if ($('#scMenu')) closeMenu(); else openMenu(); break;
            case 'memos': openMemoSheet(); break;
            case 'fab': e.stopPropagation(); el.closest('#mFab').classList.toggle('open'); break;
            case 'fab-add': el.closest('#mFab').classList.remove('open'); openEdit(null, el.dataset.day || null); break;
            case 'fab-memo': el.closest('#mFab').classList.remove('open'); openMemoSheet(); break;
            case 'map': openMap(el.dataset.day); break;
            case 'map-pick': e.stopPropagation(); if (el.checked) mapPick.add(id); else mapPick.delete(id); render(); break;
            case 'map-clear': mapPick.clear(); render(); break;
            case 'bulk-mv': bulkMove(); break;
            case 'pgrp': e.stopPropagation(); if (!me.guest) openGrpPop(el, id); break;
            case 'pgrp-set': e.stopPropagation(); setGrp(id, el.dataset.v); break;
            case 'map-edit': closeSheet(); openEdit(id); break;
            case 'm-day': mSel = el.dataset.day; openId = null; render(); window.scrollTo(0, 0); break;
            case 'move': openMove(id); break;
            case 'm-open': openId = openId === id ? null : id; render(); if (openId) { const c = document.querySelector(`.sc-mc[data-id="${id}"]`); if (c) { const r = c.getBoundingClientRect(); if (r.bottom > window.innerHeight) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } break;
            case 'st': setStatus(id, el.dataset.st); break;
            case 'call': openCall(id); break;
            case 'kakao1': openKakaoOne(id, el); break;
            case 'as': openAs(id); break;
            case 'ck-toggle': { const d = el.dataset.day; ckOpen[d] = !ckOpen[d]; el.parentElement.classList.toggle('open', ckOpen[d]); break; }
            case 'ck': toggleChk(id, el.dataset.k, el.checked); break;
            case 'memo-done': { const m = memos.find(x => x.id === id); if (!m) break; m.done = el.checked; renderAfterMemo(); save('sch_memos', { id, done: m.done }); break; }
            case 'memo-more': memoOpen = !memoOpen; render(); break;
            case 'memo-add': if (!me.guest) memoInput(el, null); break;
            case 'memo-edit': if (!me.guest) memoInput(el, memos.find(x => x.id === id)); break;
            case 'memo-del': { const m = memos.find(x => x.id === id); if (!m) break; remove('sch_memos', id).then(ok => { if (ok) { memos = memos.filter(x => x !== m); renderAfterMemo(); } }); break; }
        }
    }

    function setView(v, keepWeek) {
        if (v !== 'm' && v !== 'w') return;
        const pickD = isMobile() && mSel && mSel !== 'none' ? parseISO(mSel) : null;
        if (v === 'm' && view !== 'm') {
            const b = pickD || (inWeek(todayISO()) ? new Date() : weekStart);
            monthStart = new Date(b.getFullYear(), b.getMonth(), 1);
        } else if (v === 'w' && view !== 'w' && !keepWeek) {
            weekStart = mondayOf(pickD || (todayISO().slice(0, 7) === ymKey(monthStart) ? new Date() : monthStart));
        }
        view = v; openId = null;
        try { localStorage.setItem(VIEW_KEY, v); } catch (e) { }
        reload();
    }
    async function reload() {
        try {
            await fresh();
            try { await loadItems(); } catch (e) { if (!isJwt(e)) throw e; await fresh(true); await loadItems(); }
            await refreshComps();
        } catch (e) { console.error(e); toast('불러오기 실패: ' + (e.message || e), true); }
        render();
        autoAddAs();
    }

    async function boot() {
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        let data = null;
        try { ({ data } = await sb.auth.getSession()); } catch (e) { console.error(e); }
        if (!data || !data.session) { location.replace('../index.html'); return; }
        const u = data.session.user || {};
        me.email = (u.email || '').toLowerCase();
        me.name = (u.user_metadata && u.user_metadata.nickname) || me.email.split('@')[0] || '사용자';
        me.guest = GUEST_EMAILS.includes(me.email);
        me.admin = ADMIN_EMAILS.includes(me.email);
        RheaTools.init(sb, u, DASH);
        me.bases = (u.user_metadata && u.user_metadata.sch_bases) || {};
        document.body.classList.toggle('guest', me.guest);
        document.documentElement.classList.remove('authWait');
        const app = $('#scApp');
        app.innerHTML = '<div class="sc-load">📅 일정 불러오는 중…</div>';
        const ui = loadUI();
        try { await loadAll(); }
        catch (e) {
            console.error(e);
            const msg = String(e.message || e);
            app.innerHTML = `<div class="sc-load"><b>일정을 못 불러왔어</b><br>${/sch_items|sch_memos|does not exist|schema cache/i.test(msg) ? 'Supabase에 일정 표가 아직 없는 것 같아 (SQL 먼저)' : esc(msg)}<br><br><a class="bt" href="${DASH}">🏰 업체관리로</a></div>`;
            return;
        }
        ready = true; render();
        autoAddAs();
        if (ui && ui.y) requestAnimationFrame(() => window.scrollTo(0, ui.y));
        let scT = null;
        window.addEventListener('scroll', () => { clearTimeout(scT); scT = setTimeout(saveUI, 150); }, { passive: true });
        window.addEventListener('pagehide', saveUI);
        document.addEventListener('click', onClick);
        bindDrag(document);
        bindHold(document);
        let lastW = isMobile();
        let fitT = null;
        window.addEventListener('resize', () => { if (isMobile() !== lastW) { lastW = isMobile(); render(); } else if (view === 'm' && !isMobile()) { clearTimeout(fitT); fitT = setTimeout(fitMonth, 80); } });
        document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('#pcOv')) closePost(); else if ($('#tmpOv')) closeTmpAsk(); else if ($('#scAsOv')) asClose(); else if ($('#scOv')) closeSheet(); });
        if (window.RheaBack) RheaBack.init({ layers: [
            { open: () => !!document.querySelector('#mFab.open'), close: () => { const f = $('#mFab'); if (f) f.classList.remove('open'); } },
            { open: () => !!document.querySelector('.sc-mc.open'), close: () => { openId = null; render(); } },
            { open: () => !!$('#pcOv'), close: closePost },
            { open: () => !!$('#scOv'), close: closeSheet },
            { open: () => !!$('#tmpOv'), close: closeTmpAsk },
            { open: () => !!$('#scAsOv'), close: asClose },
            { open: () => !!$('#scMenu'), close: closeMenu }
        ] });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('#scOv') && !$('#scAsOv') && !document.querySelector('.mi-in')) reload(); });
    }
    boot();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});

})();
