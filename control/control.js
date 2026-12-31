(function () {
    'use strict';
    const START = false;
    const POS = { 서울: [71, 75], 인천: [44, 83], 경기: [87, 97], 강원: [142, 63], 충남: [55, 145], 충북: [114, 124], 세종: [82, 139], 대전: [94, 164], 전북: [79, 201], 광주: [61, 239], 전남: [68, 269], 경북: [169, 158], 대구: [157, 194], 울산: [194, 213], 부산: [184, 240], 경남: [136, 230], 제주: [46, 360] };
    const AREAS = [['수도권', ['경기', '서울', '인천']], ['영남권', ['부산', '경남', '경북', '대구', '울산']], ['충청권', ['충남', '대전', '충북', '세종']], ['호남권', ['전남', '전북', '광주']], ['강원권', ['강원']], ['제주권', ['제주']]];
    const LONG = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북' };
    const ICON_NAMES = { table: '테이블', stand: '스탠드', mobile: '이동식', large: '대형', edu: '테이블에듀', etc: '기타' };
    const KIND_CLASS = { 설치: '', AS: 'ct-w', 회수: 'ct-g' };

    const rail = document.getElementById('vRail');
    if (!rail) return;
    const openBtn = rail.querySelector('button.v-ri');
    const officeBtn = rail.querySelector('button.v-ri.on');
    let view = null, sched = [], partnerNames = new Map(), schedError = false, ticket = 0;

    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
    const companies = () => Object.values(allGroupsData).flat();
    const live = () => companies().filter((c) => !isEndedItem(c));
    const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);

    function sidoOf(c) {
        const s = String(c.regionSi || '').trim();
        if (s.startsWith('전남광주')) return /^\S*구(\s|$)/.test(String(c.regionGu || '').trim()) ? '광주' : '전남';
        const short = LONG[s] || s.slice(0, 2);
        return POS[short] ? short : '';
    }
    const regionText = (c) => [sidoOf(c), c.regionGu].filter(Boolean).join(' ');
    const typeName = (d) => ICON_NAMES[d.icon || 'table'] || ICON_NAMES.etc;
    const deviceText = (list) => !list.length ? '' : `${typeName(list[0])} ${list.length}대`;

    function figures() {
        const items = live();
        const lease = [], sale = [];
        items.forEach((c) => {
            leaseKiosks(c).forEach((d) => lease.push(Object.assign({ c, d }, leaseDevState(d))));
            saleKiosks(c).forEach((d) => sale.push({ c, d }));
        });
        const today = todayZero();
        const soon = sale.filter((x) => { const s = parseLooseDate(x.d.date); return s && s > today; }).length;
        const types = new Map();
        const add = (name, key) => { const t = types.get(name) || { name, lease: 0, sale: 0 }; t[key]++; types.set(name, t); };
        lease.forEach((x) => add(typeName(x.d), 'lease'));
        sale.forEach((x) => add(typeName(x.d), 'sale'));
        const stage = (k) => lease.filter((x) => x.stage === k).length;
        return {
            items, lease, sale, soon,
            types: [...types.values()].sort((a, b) => (b.lease + b.sale) - (a.lease + a.sale)),
            upcoming: stage('upcoming'), ongoing: stage('ongoing'), expiring: stage('expiring'), awaiting: stage('awaiting'),
            routers: items.flatMap((c) => activeRouters(c)).length,
            as: items.filter((c) => c.status === '요청')
        };
    }

    function week() {
        const t = todayZero();
        const from = new Date(t); from.setDate(t.getDate() - (t.getDay() + 6) % 7);
        const to = new Date(from); to.setDate(from.getDate() + 6);
        return [iso(from), iso(to)];
    }

    async function loadSchedule() {
        const [from, to] = week();
        const [a, b] = await Promise.all([
            sb.from('sch_items').select('*').gte('day', from).lte('day', to),
            sb.from('partners').select('id,name')
        ]);
        if (a.error) throw a.error;
        if (b.error) throw b.error;
        sched = (a.data || []).filter((x) => x.note !== '자동넘김');
        partnerNames = new Map((b.data || []).map((p) => [String(p.id), p.name]));
    }

    function donut(pct, size, width, label) {
        const r = (size - width) / 2, len = 2 * Math.PI * r, c = size / 2;
        return `<div class="ct-donut" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#dfe2e9" stroke-width="${width}"/>${pct ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#22345a" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${len * pct / 100} ${len}" transform="rotate(-90 ${c} ${c})"/>` : ''}</svg><div>${label ? `<small>${label}</small>` : ''}<b>${pct}%</b></div></div>`;
    }
    const card = (cls, title, right, body) => `<section class="ct-card ${cls}"><h2>${title}<span>${right || ''}</span></h2>${body}</section>`;
    const kpi = (cls, title, n, unit, sub) => `<section class="ct-card ct-kpi ${cls}"><h2>${title}</h2><div class="ct-n">${n}<i>${unit}</i></div><p>${sub || '&nbsp;'}</p></section>`;
    const empty = (text) => `<div class="ct-empty">${text}</div>`;
    const row = (id, inner) => id ? `<button type="button" class="ct-row" data-open="${esc(id)}">${inner}</button>` : `<div class="ct-row">${inner}</div>`;

    function todayCard(byId) {
        const today = iso(todayZero());
        const list = sched.filter((x) => x.day === today).sort((a, b) => String(a.time || '99').localeCompare(String(b.time || '99')) || (a.ord || 0) - (b.ord || 0));
        const rows = list.slice(0, 5).map((it) => {
            const c = it.target === 'company' ? byId.get(String(it.ref_id)) : null;
            const name = c ? c.placeName : (it.target === 'partner' ? partnerNames.get(String(it.ref_id)) : '') || it.title || '(이름 없음)';
            const where = c ? [regionText(c), deviceText(kioskDevices(c))].filter(Boolean).join(' · ') : '';
            return row(c && c.id, `<b class="ct-time">${esc(it.time || '—')}</b><em class="${KIND_CLASS[it.kind] || ''}">${esc(it.kind || '일정')}</em><b class="ct-name">${esc(name)}</b><span>${esc(where)}</span><span class="ct-end">${it.status === '완료' ? '✓ 완료' : ''}</span>`);
        }).join('');
        const body = schedError ? empty('일정을 불러오지 못했어요') : list.length ? rows : empty('오늘 잡힌 일정이 없어요');
        return card('ct-today', `오늘의 현장 일정 (${schedError ? '-' : list.length}건)`, '<a href="schedule/">전체보기 ›</a>', `<div class="ct-rows">${body}</div>`);
    }

    function journeyCard(f) {
        const steps = [['예정', f.upcoming, 'ct-s1'], ['임대중', f.ongoing, 'ct-s2'], ['종료임박', f.expiring, 'ct-s3'], ['회수대기', f.awaiting, 'ct-s4']]
            .map(([t, n, c]) => `<div class="ct-step ${c}">${t}<b>${n}</b></div>`).join('<i>›</i>');
        const rank = { awaiting: 0, expiring: 1, upcoming: 2, ongoing: 3 };
        const seen = new Set();
        const list = f.lease.filter((x) => !x.open && (x.end || x.stage === 'upcoming'))
            .sort((a, b) => rank[a.stage] - rank[b.stage] || (a.stage === 'upcoming' ? a.start - b.start : a.end - b.end))
            .filter((x) => !seen.has(x.c.id) && seen.add(x.c.id)).slice(0, 4);
        const rows = list.map((x) => {
            const chip = x.stage === 'awaiting' ? ['회수', 'ct-g'] : x.stage === 'upcoming' ? ['예정', ''] : [`D-${x.dd}`, x.stage === 'expiring' ? 'ct-w' : ''];
            const when = x.stage === 'upcoming' ? `${md(x.start)} 설치` : `${md(x.end)} 종료`;
            return row(x.c.id, `<em class="${chip[1]}">${chip[0]}</em><b class="ct-name wide">${esc(x.c.placeName)}</b><span class="ct-end">${esc(typeName(x.d))} · ${when}</span>`);
        }).join('');
        return card('ct-journey', '임대 여정', '대 기준', `<div class="ct-steps">${steps}</div><div class="ct-rows">${rows || empty('임대 중인 기기가 없어요')}</div>`);
    }

    function asCard(f) {
        const rows = f.as.slice(0, 2).map((c) => row(c.id, `<em class="ct-w">AS</em><b class="ct-name wide">${esc(c.placeName)}</b><span class="ct-end">${esc(regionText(c))}</span>`)).join('');
        return card('ct-as', 'AS 대기', `${f.as.length}건`, `<div class="ct-rows">${rows || empty('대기 중인 AS가 없어요')}</div>`);
    }

    function typeCard(f) {
        const tiles = f.types.slice(0, 3).map((t) => {
            const all = t.lease + t.sale;
            return `<div class="ct-tile">${donut(Math.round(t.lease / all * 100), 58, 8)}<div><span>${t.name}</span><b>임대 ${t.lease}대</b><small>전체 ${all}대</small></div></div>`;
        }).join('');
        const cells = [['판매', f.sale.length - f.soon], ['임대', f.lease.length - f.upcoming], ['설치예정', f.soon + f.upcoming], ['회수대기', f.awaiting]]
            .map(([a, b]) => `<div><span>${a}</span><b>${b}대</b></div>`).join('');
        const t = todayZero();
        const months = [5, 4, 3, 2, 1, 0].map((n) => new Date(t.getFullYear(), t.getMonth() - n, 1));
        const dates = f.items.flatMap((c) => kioskDevices(c)).map((d) => parseLooseDate(d.date)).filter((d) => d && d <= t);
        const vals = months.map((m) => dates.filter((d) => d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth()).length);
        const top = Math.max(1, ...vals);
        const pts = vals.map((v, i) => [14 + i * 66, Math.round((66 - v / top * 48) * 10) / 10]);
        const line = pts.map((p) => p.join(',')).join(' ');
        const chart = `<svg viewBox="0 0 358 92" preserveAspectRatio="xMidYMid meet" aria-label="최근 6개월 설치 대수"><polygon points="14,72 ${line} 344,72" fill="#e3e6ee"/><polyline points="${line}" fill="none" stroke="#22345a" stroke-width="2.5"/>${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#22345a"/><text x="${x}" y="${y - 7}">${vals[i]}</text><text class="m" x="${x}" y="88">${months[i].getMonth() + 1}월</text>`).join('')}</svg>`;
        return card('ct-types', '기기 유형별 임대 현황', '전체 대비 임대 비율', `<div class="ct-tiles">${tiles || empty('등록된 기기가 없어요')}</div><div class="ct-sum"><div class="ct-cells">${cells}</div><div class="ct-chart"><p>최근 6개월 설치 추이 (대)</p>${chart}</div></div>`);
    }

    function mapCard(f) {
        const cnt = {};
        let none = 0;
        f.items.forEach((c) => { const s = sidoOf(c); if (s) cnt[s] = (cnt[s] || 0) + 1; else none++; });
        const dots = Object.entries(cnt).map(([s, n]) => `<g><title>${s} ${n}곳</title><circle cx="${POS[s][0]}" cy="${POS[s][1]}" r="${String(n).length > 2 ? 15 : 13}"/><text x="${POS[s][0]}" y="${POS[s][1] + 4.6}">${n}</text></g>`).join('');
        const rows = AREAS.map(([name, list]) => {
            const total = sum(list, (s) => cnt[s] || 0);
            const parts = list.filter((s) => cnt[s]).sort((a, b) => cnt[b] - cnt[a]).map((s) => `${s}&nbsp;${cnt[s]}`).join(' · ');
            return `<div class="ct-area"><div><b>${name}</b><strong>${total}곳</strong></div><p>${parts || '&nbsp;'}</p></div>`;
        }).join('');
        const sub = `${Object.keys(cnt).length}개 시·도 · ${f.items.length}곳${none ? ` · 지역 없음 ${none}` : ''}`;
        return card('ct-map', '전국 설치 현황', sub, `<div class="ct-mapbody"><div class="ct-pic"><img src="control/map.svg" alt="" width="230" height="378"><svg width="230" height="378" viewBox="0 0 230 378">${dots}</svg></div><div class="ct-areas">${rows}</div></div>`);
    }

    function assetCard(f) {
        const rows = f.types.slice(0, 3).map((t) => `<div class="ct-row"><div class="ct-asset"><b>${t.name}</b><span>임대 ${t.lease} · 판매 ${t.sale}</span></div><b class="ct-end">${t.lease + t.sale}대</b></div>`).join('');
        const router = `<div class="ct-row"><div class="ct-asset"><b>라우터</b><span>제공 중</span></div><b class="ct-end">${f.routers}대</b></div>`;
        const total = f.lease.length + f.sale.length;
        return card('ct-assets', '기기 자산 현황', `키오스크 ${total}대`, `<div class="ct-assetbody"><div class="ct-rows">${rows}${router}</div>${donut(total ? Math.round(f.lease.length / total * 100) : 0, 150, 13, '임대 비율')}</div>`);
    }

    function render() {
        if (!view) return;
        const f = figures();
        const byId = new Map(companies().map((c) => [String(c.id), c]));
        const groups = groupOrder.map((k) => [groupNames[k], f.items.filter((c) => c.groupId === k).length]).filter((g) => g[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map((g) => `${esc(g[0])} ${g[1]}`).join(' · ');
        const done = sched.filter((x) => x.status === '완료').length;
        const now = todayZero();
        view.innerHTML = `<div class="ct-wrap">
            <header class="ct-title"><h1>오늘의 관제실</h1><p>${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 (${'일월화수목금토'[now.getDay()]})</p></header>
            <div class="ct-kpis">
                ${kpi('', '총 관리 업체', f.items.length, '곳', groups)}
                ${kpi('', '임대 기기', f.lease.length, '대', `전체 ${f.lease.length + f.sale.length}대 중 · 판매 ${f.sale.length}대`)}
                ${kpi('', '이번 주 일정', schedError ? '-' : sched.length, '건', schedError ? '' : `완료 ${done} · 예정 ${sched.length - done}`)}
                ${kpi('ct-alert', 'AS 대기', f.as.length, '건', f.as.length ? esc(f.as[0].placeName) + (f.as.length > 1 ? ` 외 ${f.as.length - 1}곳` : '') : '')}
            </div>
            <div class="ct-col ct-a">${todayCard(byId)}${typeCard(f)}</div>
            <div class="ct-col ct-b">${journeyCard(f)}${asCard(f)}${card('ct-quick', '빠른 실행', '', '<div class="ct-btns"><button type="button" data-act="company">+ 업체 등록</button><button type="button" data-act="schedule">+ 일정 추가</button><button type="button" data-act="partner">+ 거래처 등록</button></div>')}</div>
            <div class="ct-col ct-c">${mapCard(f)}${assetCard(f)}</div>
        </div>`;
    }

    function mark(on) {
        openBtn.classList.toggle('on', on);
        officeBtn.classList.toggle('on', !on);
    }

    function fit() {
        const wrap = view && !view.hidden && view.querySelector('.ct-wrap');
        if (!wrap) return;
        const z = Math.min(view.clientWidth / 1860, view.clientHeight / 900);
        wrap.classList.toggle('ct-big', z > 1);
        wrap.style.zoom = z > 1 ? z : '';
    }

    async function open() {
        if (!view) {
            view = document.createElement('div');
            view.id = 'controlView';
            view.addEventListener('click', onClick);
            document.body.appendChild(view);
        }
        view.hidden = false;
        mark(true);
        const mine = ++ticket;
        render();
        fit();
        try { await loadSchedule(); schedError = false; } catch (e) { console.error(e); schedError = true; }
        if (mine === ticket && !view.hidden) { render(); fit(); }
    }

    function close() {
        if (!view || view.hidden) return;
        view.hidden = true;
        mark(false);
    }

    function onClick(e) {
        const hit = e.target.closest('[data-open],[data-act]');
        if (!hit) return;
        if (hit.dataset.open) { close(); openDetailModal(hit.dataset.open); return; }
        const act = hit.dataset.act;
        if (act === 'company') { close(); openModalForAdd(); }
        else if (act === 'partner') { close(); openPartners(); }
        else location.href = 'schedule/';
    }

    window.addEventListener('resize', fit);
    openBtn.removeAttribute('onclick');
    openBtn.title = '관제실';
    openBtn.setAttribute('aria-label', '관제실');
    openBtn.addEventListener('click', open);
    officeBtn.addEventListener('click', close);
    [rail, document.querySelector('.v-head')].forEach((area) => area && area.addEventListener('click', (e) => {
        const b = e.target.closest('button, a, [role="button"]');
        if (b && b !== openBtn) close();
    }, true));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && view && !view.hidden && !document.body.classList.contains('pt-open')) close();
    });
    matchMedia('(max-width:1180px)').addEventListener('change', (e) => { if (e.matches) close(); });
    if (START) {
        const wait = setInterval(() => {
            if (!document.getElementById('dataLoadingOverlay').classList.contains('hidden') || !groupOrder.length) return;
            clearInterval(wait);
            if (matchMedia('(min-width:1181px)').matches) open();
        }, 200);
    }
})();
