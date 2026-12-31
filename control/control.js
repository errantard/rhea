(function () {
    'use strict';
    const START = false;
    const POS = window.CT_MAP.pos, PATHS = window.CT_MAP.paths;
    const AREAS = [['수도권', ['경기', '서울', '인천']], ['영남권', ['부산', '경남', '경북', '대구', '울산']], ['충청권', ['충남', '대전', '충북', '세종']], ['호남권', ['전남', '전북', '광주']], ['강원권', ['강원']], ['제주권', ['제주']]];
    const LONG = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북' };
    const ICON_NAMES = { table: '테이블', stand: '스탠드', mobile: '이동식', large: '대형', edu: '테이블에듀', etc: '기타' };
    const KIND_CLASS = { 설치: '', AS: 'ct-w', 회수: 'ct-g' };

    const rail = document.getElementById('vRail');
    if (!rail) return;
    const openBtn = rail.querySelector('button.v-ri');
    const officeBtn = rail.querySelector('button.v-ri.on');
    let view = null, sched = [], partnerNames = new Map(), schedError = false, ticket = 0;
    let pick = null, openedAt = 0, regions = {};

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
        regions = {};
        let none = 0;
        f.items.forEach((c) => { const s = sidoOf(c); if (s) (regions[s] = regions[s] || []).push(c); else none++; });
        const count = (s) => (regions[s] || []).length;
        const shapes = Object.entries(PATHS).map(([s, d]) => `<path data-hi="${s}"${count(s) ? ` data-reg="${s}"` : ''} d="${d}"/>`).join('');
        const late = performance.now() - openedAt;
        const dots = Object.keys(regions).sort((a, b) => POS[a][1] - POS[b][1]).map((s, i) => `<g data-reg="${s}" data-hi="${s}" style="animation-delay:${Math.round(200 + i * 60 - late)}ms"><circle cx="${POS[s][0]}" cy="${POS[s][1]}" r="${count(s) > 99 ? 14 : 11.5}"/><text x="${POS[s][0]}" y="${POS[s][1] + 4.2}">${count(s)}</text></g>`).join('');
        const sub = `${Object.keys(regions).length}개 시·도 · ${f.items.length}곳${none ? ` · 지역 없음 ${none}` : ''}`;
        const pic = `<div class="ct-pic"><svg class="ct-ring" viewBox="0 0 260 378" aria-hidden="true"><ellipse cx="128" cy="205" rx="126" ry="50" transform="rotate(-20 128 205)"/></svg><img src="control/map.webp?v=554" alt="" width="260" height="378"><svg viewBox="0 0 260 378"><defs><radialGradient id="ctCoin" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffe7ae"/><stop offset="1" stop-color="#d9a94f"/></radialGradient></defs>${shapes}${dots}</svg><div class="ct-tip" hidden></div></div>`;
        return card('ct-map', '전국 설치 현황', sub, `<div class="ct-mapbody">${pic}<div class="ct-areas">${sideList()}</div></div>`);
    }

    function sideList() {
        const count = (s) => (regions[s] || []).length;
        const area = pick && AREAS.find(([name]) => name === pick);
        const names = area ? area[1] : pick ? [pick] : [];
        const list = names.flatMap((s) => regions[s] || []);
        if (!list.length) {
            return AREAS.map(([name, sidos]) => {
                const total = sum(sidos, count);
                const parts = sidos.filter(count).sort((a, b) => count(b) - count(a)).map((s) => `${s}&nbsp;${count(s)}`).join(' · ');
                return `<button type="button" class="ct-area" data-area="${name}" data-hi="${sidos.join(' ')}"${total ? '' : ' disabled'}><span><b>${name}</b><strong>${total}곳</strong></span><small>${parts || '&nbsp;'}</small></button>`;
            }).join('');
        }
        list.sort((a, b) => String(a.placeName).localeCompare(String(b.placeName), 'ko'));
        return `<div class="ct-pickhead"><b>${pick} <strong>${list.length}곳</strong></b><button type="button" data-back aria-label="닫기">✕</button></div><div class="ct-picklist">${list.map((c) => `<button type="button" data-open="${esc(c.id)}"><b>${esc(c.placeName)}</b><small>${esc(regionText(c))}</small></button>`).join('')}</div>`;
    }

    function showPick(name) {
        pick = name;
        view.querySelector('.ct-areas').innerHTML = sideList();
        const area = AREAS.find(([n]) => n === name);
        light(area ? area[1].join(' ') : name || '', 'sel');
    }

    function light(names, cls) {
        const set = names.split(' ');
        view.querySelectorAll('.ct-pic path').forEach((p) => p.classList.toggle(cls, set.includes(p.dataset.hi)));
    }

    function onHover(e) {
        const tip = view.querySelector('.ct-tip');
        if (!tip) return;
        const hit = e.type === 'mouseover' ? e.target.closest('[data-hi]') : null;
        light(hit ? hit.dataset.hi : '', 'on');
        const s = hit && hit.closest('.ct-pic') ? hit.dataset.hi : '';
        tip.hidden = !s;
        if (!s) return;
        tip.textContent = `${s} ${(regions[s] || []).length}곳`;
        tip.style.left = `${POS[s][0]}px`;
        tip.style.top = `${POS[s][1] - 16}px`;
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
            view.addEventListener('mouseover', onHover);
            view.addEventListener('mouseout', onHover);
            document.body.appendChild(view);
        }
        view.hidden = false;
        mark(true);
        pick = null;
        openedAt = performance.now();
        const mine = ++ticket;
        render();
        fit();
        try { await loadSchedule(); schedError = false; } catch (e) { console.error(e); schedError = true; }
        if (mine === ticket && !view.hidden) { render(); fit(); showPick(pick); }
    }

    function close() {
        if (!view || view.hidden) return;
        view.hidden = true;
        mark(false);
    }

    function onClick(e) {
        const hit = e.target.closest('[data-open],[data-act],[data-reg],[data-area],[data-back]');
        if (!hit) return;
        if (hit.dataset.reg) { showPick(hit.dataset.reg); return; }
        if (hit.dataset.area) { showPick(hit.dataset.area); return; }
        if (hit.hasAttribute('data-back')) { showPick(null); return; }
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
        if (e.key !== 'Escape' || !view || view.hidden || document.body.classList.contains('pt-open')) return;
        if (pick) showPick(null); else close();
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
