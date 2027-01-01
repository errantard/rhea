(function () {
    'use strict';
    const START = false;
    const POS = window.CT_MAP.pos, PATHS = window.CT_MAP.paths;
    const AREAS = [['수도권', ['경기', '서울', '인천']], ['영남권', ['부산', '경남', '경북', '대구', '울산']], ['충청권', ['충남', '대전', '충북', '세종']], ['호남권', ['전남', '전북', '광주']], ['강원권', ['강원']], ['제주권', ['제주']]];
    const LONG = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북' };
    const ICON_NAMES = { table: '테이블', stand: '스탠드', mobile: '이동식', large: '대형', edu: '테이블에듀', etc: '기타' };
    const KIND_CLASS = { 설치: 'k-in', AS: 'k-as', 회수: 'k-rt', 방문: 'k-vi', 기타: 'k-et', 이동: 'k-mv' };
    const ICONS = {
        co: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h3a1 1 0 0 1 1 1v11M3 21h18M8 7h4M8 11h4M8 15h4"/>',
        dev: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
        cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
        add: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
        fix: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.3 16.7a1.8 1.8 0 0 0 2.5 2.5l4.6-4.6a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.5-2.5z"/>'
    };

    const rail = document.getElementById('vRail');
    if (!rail) return;
    const openBtn = rail.querySelector('button.v-ri');
    const officeBtn = rail.querySelector('button.v-ri.on');
    let view = null, sched = [], later = [], partnerNames = new Map(), schedError = false, ticket = 0;
    let pick = null, openedAt = 0, regions, devs = {}, box = null;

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
    const iconName = (d) => ICON_NAMES[d.icon || 'table'] || ICON_NAMES.etc;
    const modelOf = (d) => String(d.model || '').trim();
    const models = () => (dashboardSettings && dashboardSettings.models) || ['24인치 스탠드', '24인치 테이블', '테이블에듀'];
    const matched = (d) => models().includes(modelOf(d));
    const typeName = (d) => matched(d) ? modelOf(d) : iconName(d);
    const unmatched = () => companies().reduce((n, c) => n + kioskDevices(c).filter((d) => !matched(d)).length, 0);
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
        const group = (d) => matched(d) ? modelOf(d) : '미정리';
        lease.forEach((x) => add(group(x.d), 'lease'));
        sale.forEach((x) => add(group(x.d), 'sale'));
        const stage = (k) => lease.filter((x) => x.stage === k).length;
        return {
            items, lease, sale, soon,
            types: [...types.values()].sort((a, b) => (b.lease + b.sale) - (a.lease + a.sale)),
            upcoming: stage('upcoming'), ongoing: stage('ongoing'), expiring: stage('expiring'), awaiting: stage('awaiting'),
            routers: items.flatMap((c) => activeRouters(c)).length,
            as: items.filter((c) => c.status === '요청')
        };
    }

    // 오늘까지 30일 설치 대수와 그 전 30일
    function recent30(f) {
        const today = todayZero();
        let now = 0, before = 0;
        f.sale.concat(f.lease).forEach((x) => {
            const d = parseLooseDate(x.d.date);
            if (!d || d > today) return;
            const age = Math.round((today - d) / 86400000);
            if (age < 30) now++; else if (age < 60) before++;
        });
        return { now, gap: now - before };
    }

    function week() {
        const t = todayZero();
        const from = new Date(t); from.setDate(t.getDate() - (t.getDay() + 6) % 7);
        const to = new Date(from); to.setDate(from.getDate() + 6);
        return [iso(from), iso(to)];
    }

    const real = (list) => (list || []).filter((x) => x.note !== '자동넘김');

    async function loadSchedule() {
        const [from, to] = week();
        const today = iso(todayZero());
        const [a, b, c] = await Promise.all([
            sb.from('sch_items').select('*').gte('day', from).lte('day', to),
            sb.from('partners').select('id,name'),
            sb.from('sch_items').select('*').gt('day', today).order('day').limit(40)
        ]);
        if (a.error) throw a.error;
        if (b.error) throw b.error;
        if (c.error) throw c.error;
        sched = real(a.data).filter((x) => x.day >= from && x.day <= to);
        later = real(c.data).filter((x) => x.day > today && x.status !== '완료');
        partnerNames = new Map((b.data || []).map((p) => [String(p.id), p.name]));
    }

    const card = (cls, title, right, body) => `<section class="ct-card ${cls}"><h2>${title}<span>${right || ''}</span></h2>${body}</section>`;
    const kpi = (cls, icon, title, n, unit, sub) => `<section class="ct-card ct-kpi ${cls}"><h2>${title}</h2><div class="ct-n">${n}<i>${unit}</i></div><p>${sub || '&nbsp;'}</p><svg class="ct-ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></section>`;
    const empty = (text) => `<div class="ct-empty">${text}</div>`;
    const row = (id, inner) => id ? `<button type="button" class="ct-row" data-open="${esc(id)}">${inner}</button>` : `<div class="ct-row">${inner}</div>`;

    function dayLabel(day, today) {
        const d = new Date(`${day}T00:00:00`), gap = Math.round((d - today) / 86400000);
        return gap === 0 ? '오늘' : gap === 1 ? '내일' : `${md(d)} (${'일월화수목금토'[d.getDay()]})`;
    }

    function todayCard(byId) {
        const now = todayZero(), today = iso(now);
        const order = (a, b) => a.day.localeCompare(b.day) || String(a.time || '99').localeCompare(String(b.time || '99')) || (a.ord || 0) - (b.ord || 0);
        const todays = sched.filter((x) => x.day === today).sort(order);
        const line = (it) => {
            const c = it.target === 'company' ? byId.get(String(it.ref_id)) : null;
            const name = c ? c.placeName : (it.target === 'partner' ? partnerNames.get(String(it.ref_id)) : '') || it.title || '(이름 없음)';
            const where = c ? [regionText(c), deviceText(kioskDevices(c))].filter(Boolean).join(' · ') : '';
            const html = row(c && c.id, `<b class="ct-day">${dayLabel(it.day, now)}</b><em class="${KIND_CLASS[it.kind] || 'k-et'}">${esc(it.kind || '일정')}</em><b class="ct-name">${esc(name)}</b><span>${esc(where)}</span><span class="ct-end">${it.status === '완료' ? '✓ 완료' : ''}</span>`);
            return it.day === today ? html.replace('class="ct-row"', 'class="ct-row ct-now"') : html;
        };
        const none = todays.length ? '' : '<div class="ct-row ct-none">오늘 일정 없음</div>';
        const rows = none + todays.map(line).join('') + later.slice().sort(order).slice(0, 12).map(line).join('');
        const body = schedError ? empty('일정을 불러오지 못했어요') : rows;
        return card('ct-today', `현장 일정 (오늘 ${schedError ? '-' : todays.length}건)`, '<a href="schedule/">전체보기 ›</a>', `${head([['h-day', '날짜'], ['h-em', '구분'], ['h-name', '업체명'], ['h-flex', '내용']])}<div class="ct-rows ct-fit">${body}</div>`);
    }

    function trimRows() {
        if (!view || view.hidden) return;
        view.querySelectorAll('.ct-fit').forEach((box) => {
            const rows = [...box.querySelectorAll('.ct-row')];
            rows.forEach((r) => { r.hidden = false; });
            for (let i = rows.length - 1; i > 0 && box.scrollHeight > box.clientHeight + 1; i--) rows[i].hidden = true;
        });
    }

    const head = (cells) => `<div class="ct-hrow">${cells.map(([cls, t]) => `<span class="${cls}">${t}</span>`).join('')}</div>`;
    const list = (rows, none) => `<div class="ct-rows ct-fit">${rows || empty(none)}</div>`;
    const dayText = (d) => Math.abs(d - todayZero()) < 180 * 86400000 ? md(d) : `${d.getFullYear() % 100}/${md(d)}`;

    function journeyCard(f) {
        const steps = [['예정', f.upcoming, 'ct-s1'], ['임대중', f.ongoing, 'ct-s2'], ['종료임박', f.expiring, 'ct-s3'], ['회수대기', f.awaiting, 'ct-s4']]
            .map(([t, n, c]) => `<div class="ct-step ${c}">${t}<b>${n}</b></div>`).join('<i>›</i>');
        const rank = { awaiting: 0, expiring: 1, upcoming: 2, ongoing: 3 };
        const seen = new Set();
        const rows = f.lease.filter((x) => !x.open && (x.end || x.stage === 'upcoming'))
            .sort((a, b) => rank[a.stage] - rank[b.stage] || (a.stage === 'upcoming' ? a.start - b.start : a.end - b.end))
            .filter((x) => !seen.has(x.c.id) && seen.add(x.c.id)).slice(0, 2).map((x) => {
                const chip = x.stage === 'awaiting' ? ['회수', 'k-rt'] : x.stage === 'upcoming' ? ['예정', 'k-in'] : [`D-${x.dd}`, x.stage === 'expiring' ? 'ct-w' : 'ct-g'];
                const when = x.stage === 'upcoming' ? `${dayText(x.start)} 설치` : `${dayText(x.end)} 종료`;
                return row(x.c.id, `<em class="${chip[1]}">${chip[0]}</em><b class="ct-name wide">${esc(x.c.placeName)}</b><span class="ct-end">${esc(typeName(x.d))} · ${when}</span>`);
            }).join('');
        return card('ct-journey', '임대 여정', `임대 ${f.lease.length}대`, `<div class="ct-steps">${steps}</div>${list(rows, '임대 중인 기기가 없어요')}`);
    }

    function recentCard(f) {
        const today = todayZero();
        const map = new Map();
        const add = (x, kind) => {
            const d = parseLooseDate(x.d.date);
            if (!d || d > today) return;
            const key = `${x.c.id}|${d.getTime()}|${kind}|${typeName(x.d)}`;
            const n = map.get(key) || { c: x.c, d, kind, name: typeName(x.d), count: 0 };
            n.count++;
            map.set(key, n);
        };
        f.sale.forEach((x) => add(x, '판매'));
        f.lease.forEach((x) => add(x, '임대'));
        const rows = [...map.values()].sort((a, b) => b.d - a.d).slice(0, 12).map((x) => row(x.c.id, `<em class="${x.kind === '임대' ? 'ct-g' : ''}">${x.kind}</em><b class="ct-name wide">${esc(x.c.placeName)}</b><span class="h-model">${esc(x.name)} ${x.count}대</span><span class="h-date">${dayText(x.d)}</span>`)).join('');
        return card('ct-recent', '최근 설치', '설치날짜 순', head([['h-em', '구분'], ['h-flex', '업체명'], ['h-model', '설치 기기'], ['h-date', '설치일']]) + list(rows, '설치날짜를 적은 기기가 없어요'));
    }

    function asCard(f) {
        const rows = f.as.map((c) => row(c.id, `<em class="k-as">AS</em><b class="ct-name wide">${esc(c.placeName)}</b><span class="h-model">${esc(regionText(c))}</span>`)).join('');
        return card('ct-as', 'AS 대기', `${f.as.length}건`, head([['h-em', '구분'], ['h-flex', '업체명'], ['h-model', '지역']]) + list(rows, '대기 중인 AS가 없어요'));
    }

    const KEY = '<u class="ct-key"></u>판매<u class="ct-key ct-lease"></u>임대';

    function modelCard(f) {
        const total = f.lease.length + f.sale.length;
        const pct = (n) => total ? Math.round(n / total * 100) : 0;
        const top = f.types.filter((t) => t.name !== '미정리').slice(0, 3);
        const rings = top.map((t, i) => {
            const n = t.sale + t.lease;
            return `<div class="ct-donut ct-d${i}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle class="v" cx="32" cy="32" r="26" pathLength="100" stroke-dasharray="${n / total * 100} 100"/><text x="32" y="37">${pct(n)}%</text></svg><div><b title="${esc(t.name)}">${esc(t.name)}</b><strong>${n}대</strong><small>판매 ${t.sale} · 임대 ${t.lease}</small></div></div>`;
        }).join('');
        const raw = sum(f.types.filter((t) => t.name === '미정리'), (t) => t.sale + t.lease);
        const other = total - sum(top, (t) => t.sale + t.lease) - raw;
        const rest = [other ? `그 외 ${other}대 (${pct(other)}%)` : '', raw ? `이름 미정리 ${raw}대 (${pct(raw)}%)` : ''].filter(Boolean).join(' · ');
        return card('ct-models', '모델별 설치 비율', `<span class="ct-allbox">전체 ${total}대${total ? '<button type="button" class="ct-allbtn" data-models="1">전체보기</button>' : ''}</span>`, `<div class="ct-donuts">${rings || empty('정리된 모델이 없어요')}</div>${rest ? `<p>${rest}</p>` : ''}`);
    }

    function monthCard(f) {
        const t = todayZero();
        const months = Array.from({ length: 12 }, (_, i) => new Date(t.getFullYear(), t.getMonth() - 11 + i, 1));
        const count = (items, m) => items.map((x) => parseLooseDate(x.d.date)).filter((d) => d && d <= t && d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth()).length;
        const points = months.map((m) => `${m.getFullYear() % 100}:${m.getMonth() + 1}:${count(f.sale, m)}:${count(f.lease, m)}`).join(',');
        const undated = f.sale.concat(f.lease).filter((x) => !parseLooseDate(x.d.date)).length;
        const note = undated ? `<s>날짜 없음 ${undated}대</s>` : '';
        return card('ct-months', '월별 판매 · 임대', `${note}${KEY}<u class="ct-key ct-sum"></u>12개월 누적`, `<div class="ct-plot" data-points="${points}"></div>`);
    }

    function drawChart() {
        const box = view && !view.hidden && view.querySelector('.ct-plot');
        if (!box || !box.clientWidth || !box.clientHeight) return;
        const w = box.clientWidth, h = box.clientHeight, base = h - 22;
        const data = box.dataset.points.split(',').map((p) => p.split(':').map(Number));
        const top = Math.max(1, ...data.map((d) => d[2] + d[3]));
        const total = sum(data, (d) => d[2] + d[3]);
        const slot = w / data.length, width = Math.min(22, slot * .46);
        let run = 0;
        const line = [];
        const bars = data.map(([year, month, sale, lease], i) => {
            const mid = slot * i + slot / 2, x = mid - width / 2, n = sale + lease;
            const high = (v) => v / top * (base - 26) * .72;
            run += n;
            line.push([mid, base - (total ? run / total : 0) * (base - 26)]);
            const stack = n
                ? `<rect class="sale" x="${x}" y="${base - high(sale)}" width="${width}" height="${high(sale)}"/><rect class="lease" x="${x}" y="${base - high(n)}" width="${width}" height="${high(lease)}"/><text x="${mid}" y="${base - high(n) - 5}">${n}</text>`
                : `<rect class="none" x="${x}" y="${base - 2}" width="${width}" height="2"/>`;
            return `${stack}<text class="m" x="${mid}" y="${h - 4}">${month === 1 && slot > 44 ? `${year}년 ` : ''}${month}월</text>`;
        }).join('');
        const end = line[line.length - 1];
        const trend = total ? `<polyline class="sum" points="${line.map((p) => p.join(',')).join(' ')}"/>${line.map((p) => `<circle class="sum" cx="${p[0]}" cy="${p[1]}" r="3"/>`).join('')}<text class="sum" x="${Math.min(end[0], w - 24)}" y="${end[1] - 9}">${total}대</text>` : '';
        box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-label="최근 12개월 판매와 임대 설치 대수, 누적"><line x1="0" y1="${base + .5}" x2="${w}" y2="${base + .5}" stroke="#e7e6e2"/>${bars}${trend}</svg>`;
    }

    function mapCard(f) {
        regions = {};
        devs = {};
        const tally = (items, key) => items.forEach((x) => { const s = sidoOf(x.c); if (s) { devs[s] = devs[s] || { sale: 0, lease: 0 }; devs[s][key]++; } });
        tally(f.sale, 'sale');
        tally(f.lease, 'lease');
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
                return `<button type="button" class="ct-area" data-area="${name}" data-hi="${sidos.join(' ')}"${total ? '' : ' disabled'}><span><b>${name} <strong>${total}곳</strong></b><em>${[['판매', 'sale'], ['임대', 'lease']].map(([t, k]) => [t, sum(sidos, (x) => (devs[x] || {})[k] || 0)]).filter((x) => x[1]).map((x) => `${x[0]} ${x[1]}`).join(' · ')}</em></span><small>${parts || '&nbsp;'}</small></button>`;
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

    async function openModels() {
        if (guestBlocked()) return;
        closeClass();
        closeDetailModal();
        const state = { picked: new Set(), open: new Set(), undo: null, backed: false, busy: false, rows: [], target: '', extra: '', loading: true, error: false, away: false, writes: 0 };
        const hasQty = (name) => /\d+\s*대|다수/.test(name);
        const own = document.createElement('div');
        own.id = 'ctClass';
        box = own;

        const devicesOf = (r) => (r.devices || []).filter((d) => devKind(d) === 'kiosk');
        const all = () => state.rows.flatMap((r) => devicesOf(r).map((d) => ({ r, d })));
        const groups = () => {
            const map = new Map();
            all().filter((x) => !matched(x.d)).forEach((x) => {
                const key = modelOf(x.d);
                if (!map.has(key)) map.set(key, []);
                map.get(key).push(x);
            });
            return [...map].sort((a, b) => a[0].localeCompare(b[0], 'ko', { numeric: true }));
        };
        const picked = () => groups().filter(([key]) => state.picked.has(key));

        function draw() {
            const list = all(), rest = groups(), names = models();
            const left = list.filter((x) => !matched(x.d)).length;
            const count = picked().reduce((n, g) => n + g[1].length, 0);
            if (!names.includes(state.target)) state.target = names[0] || '';
            const modelRows = names.map((m) => `<li draggable="true" data-model="${esc(m)}"><button type="button" class="ct-grip" data-grip="${esc(m)}" title="끌어서 순서 바꾸기 (↑↓ 키)" aria-label="${esc(m)} 순서 바꾸기">⠿</button><b title="${esc(m)}">${esc(m)}</b><span>${list.filter((x) => modelOf(x.d) === m).length}대</span><button type="button" data-del="${esc(m)}" aria-label="모델 빼기">✕</button></li>`).join('');
            const restRows = rest.map(([key, items]) => {
                const shown = state.open.has(key);
                const who = shown ? `<ul>${items.map((x) => `<li><a href="dashboard.html?open=${encodeURIComponent(x.r.id)}" target="_blank" rel="noopener" title="새 탭에서 업체 상세 열기">${esc(x.r.place_name || '(이름 없음)')} ↗</a><small>${esc([x.d.type, x.d.date].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>` : '';
                return `<div class="ct-old"><label><input type="checkbox" data-key="${esc(key)}"${state.picked.has(key) ? ' checked' : ''}><b title="${esc(key)}">${esc(key || '(이름 없음)')}</b>${hasQty(key) ? '<em>수량 확인</em>' : ''}</label><button type="button" data-who="${esc(key)}" aria-expanded="${shown}">${items.length}대 ${shown ? '▴' : '▾'}</button>${who}</div>`;
            }).join('');
            const body = state.loading ? empty('불러오는 중…') : state.error ? empty('업체 정보를 불러오지 못했어요') : restRows || empty('모든 기기 이름이 정리됐어요');
            const scroll = own.querySelector('.ct-olds');
            const top = scroll ? scroll.scrollTop : 0;
            const ready = !state.loading && !state.error;
            own.innerHTML = `<div class="ct-dlg" role="dialog" aria-modal="true" aria-label="모델 정리">
                <header><h2>모델 정리<small>기기 이름을 바꾸면 업체 정보에도 그대로 저장돼요</small></h2><button type="button" data-close aria-label="닫기">✕</button></header>
                <div class="ct-dbody">
                    <section class="ct-std"><h3>모델</h3><ul>${modelRows}</ul>
                        <form><input name="model" maxlength="30" placeholder="새 모델 이름" autocomplete="off"><button type="submit">추가</button></form>
                        <p>정리됨 <b>${ready ? list.length - left : '-'}</b> / 전체 ${ready ? list.length : '-'}대<small>종료 업체 포함</small></p></section>
                    <section class="ct-rest"><h3><label><input type="checkbox" data-all${rest.length && rest.every(([k]) => state.picked.has(k)) ? ' checked' : ''}>안 바꾼 이름</label><strong>${ready ? `${left}대 남음` : ''}</strong></h3>
                        <div class="ct-olds">${body}</div>
                        <div class="ct-apply"><select aria-label="바꿀 모델">${names.map((m) => `<option${m === state.target ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select><input data-extra maxlength="30" value="${esc(state.extra)}" placeholder="옵션에 덧붙일 말 (예: 리퍼)"><button type="button" data-apply${count && state.target && !state.busy ? '' : ' disabled'}>${count ? `${count}대 ` : ''}바꾸기</button></div></section>
                </div>
                <footer>${state.undo ? `<button type="button" data-undo${state.busy ? ' disabled' : ''}>↶ 방금 바꾼 것 되돌리기</button>` : ''}<button type="button" data-close>닫기</button></footer>
            </div>`;
            own.querySelector('.ct-olds').scrollTop = top;
        }

        function take(row) {
            const at = findItemLocation(row.id);
            if (!at.item) return;
            const item = Object.assign(dbRowToItem(row), { checked: at.item.checked });
            at.arr.splice(at.index, 1, item);
            const i = state.rows.findIndex((r) => r.id === row.id);
            if (i >= 0) state.rows[i] = row;
        }

        async function write(changes) {
            const done = [];
            let failed = 0;
            for (const { row, devices } of changes) {
                let q = sb.from('companies').update({ devices, updated_at: new Date().toISOString() }).eq('id', row.id);
                if (row.updated_at) q = q.eq('updated_at', row.updated_at);
                const { data, error } = await q.select();
                if (error || !data || !data.length) { if (error) console.error(error); failed++; continue; }
                done.push({ row: data[0], before: row.devices });
                take(data[0]);
            }
            return { done, failed };
        }

        function after(message, failed) {
            renderTable();
            render();
            fit();
            showPick(pick);
            showSyncStatus(failed ? `⚠️ ${failed}곳은 못 바꿨어요 (창을 다시 열어 확인해주세요)` : message, !!failed);
        }

        async function run(work) {
            state.busy = true;
            state.writes++;
            draw();
            try { await work(); } catch (e) { console.error(e); showSyncStatus('⚠️ 저장 실패 (인터넷 연결을 확인해주세요)', true); }
            state.busy = false;
            draw();
        }

        function apply() {
            const chosen = picked();
            const keys = new Set(chosen.map((g) => g[0]));
            const count = chosen.reduce((n, g) => n + g[1].length, 0);
            const target = state.target, extra = state.extra.trim();
            const names = chosen.map((g) => g[0] || '(이름 없음)').join(', ');
            if (!count || !confirm(`${names}\n\n위 이름의 기기 ${count}대를 "${target}"(으)로 바꿀까요?${extra ? `\n옵션에 "${extra}"을(를) 덧붙여요.` : ''}${chosen.some((g) => hasQty(g[0])) ? '\n\n⚠ 수량이 적힌 이름이 있어요. 바꾸면 그 수량은 없어져요.' : ''}`)) return;
            if (!state.backed) { backupData(); state.backed = true; }
            run(async () => {
                const changes = state.rows.filter((r) => devicesOf(r).some((d) => keys.has(modelOf(d)) && !matched(d))).map((row) => ({
                    row,
                    devices: row.devices.map((d) => devKind(d) === 'kiosk' && keys.has(modelOf(d)) && !matched(d)
                        ? Object.assign({}, d, { model: target }, extra ? { type: [d.type, extra].filter(Boolean).join(' ') } : {})
                        : d)
                }));
                const { done, failed } = await write(changes);
                state.undo = done.length ? done : null;
                state.picked.clear();
                state.extra = '';
                after(`☁️ "${target}"(으)로 바꿨어요`, failed);
            });
        }

        function undo() {
            run(async () => {
                const { failed } = await write(state.undo.map((x) => ({ row: x.row, devices: x.before })));
                state.undo = null;
                after('↶ 바꾸기 전으로 되돌렸어요', failed);
            });
        }

        // 새 탭에서 업체를 고치고 돌아오면 다시 읽기
        async function reload() {
            if (!state.away || state.busy || state.loading) return;
            const seen = state.writes;
            const { data, error } = await sb.from('companies').select('*').order('created_at', { ascending: true });
            if (error || box !== own || state.busy || seen !== state.writes) return;
            state.rows = data;
            data.forEach(take);
            renderTable();
            render();
            fit();
            showPick(pick);
            draw();
        }

        // 모델 순서 바꾸기: from을 to 자리로
        function move(from, to) {
            const list = [...models()];
            const a = list.indexOf(from), b = list.indexOf(to);
            if (state.busy || a < 0 || b < 0 || a === b) return;
            list.splice(b, 0, list.splice(a, 1)[0]);
            run(() => saveModels(list, true)).then(() => {
                const grip = [...own.querySelectorAll('[data-grip]')].find((x) => x.dataset.grip === from);
                if (grip) grip.focus();
            });
        }

        async function saveModels(list, keepPicked) {
            const cur = await sb.from('app_settings').select('dashboard_settings').eq('id', 1).single();
            if (cur.error) throw cur.error;
            const next = Object.assign({}, (cur.data && cur.data.dashboard_settings) || dashboardSettings, { models: list });
            const { error } = await sb.from('app_settings').update({ dashboard_settings: next }).eq('id', 1);
            if (error) throw error;
            dashboardSettings = Object.assign({}, dashboardSettings, { models: list });
            if (!keepPicked) state.picked.clear();
            after('☁️ 모델 목록 저장 완료');
        }

        own.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = e.target.elements.model.value.trim();
            if (!name || state.busy || models().includes(name)) return;
            run(() => saveModels([...models(), name])).then(() => own.querySelector('[name=model]').focus());
        });
        own.addEventListener('change', (e) => {
            const t = e.target;
            if (t.matches('select')) { state.target = t.value; return; }
            if (t.hasAttribute('data-all')) groups().forEach(([k]) => { if (t.checked) state.picked.add(k); else state.picked.delete(k); });
            else if (t.dataset.key !== undefined) { if (t.checked) state.picked.add(t.dataset.key); else state.picked.delete(t.dataset.key); }
            else return;
            const focus = t.dataset.key;
            draw();
            const again = [...own.querySelectorAll('[data-key]')].find((x) => x.dataset.key === focus);
            if (again) again.focus({ preventScroll: true });
        });
        own.addEventListener('input', (e) => { if (e.target.hasAttribute('data-extra')) state.extra = e.target.value; });
        let dragged = null;
        const overRow = (e) => dragged !== null && e.target.closest('[data-model]');
        const clearOver = () => own.querySelectorAll('.ct-over').forEach((x) => x.classList.remove('ct-over'));
        own.addEventListener('dragstart', (e) => {
            const li = e.target.closest && e.target.closest('[data-model]');
            if (!li) return;
            dragged = li.dataset.model;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', dragged);
        });
        own.addEventListener('dragover', (e) => {
            const li = overRow(e);
            clearOver();
            if (!li) return;
            e.preventDefault();
            li.classList.add('ct-over');
        });
        own.addEventListener('drop', (e) => {
            const li = overRow(e);
            if (!li) return;
            e.preventDefault();
            move(dragged, li.dataset.model);
        });
        own.addEventListener('dragend', () => { dragged = null; clearOver(); });
        own.addEventListener('keydown', (e) => {
            const grip = e.target.dataset.grip;
            if (grip !== undefined && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                e.preventDefault();
                const list = models(), to = list[list.indexOf(grip) + (e.key === 'ArrowDown' ? 1 : -1)];
                if (to !== undefined) move(grip, to);
                return;
            }
            if (e.target.dataset.key === undefined || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
            e.preventDefault();
            const list = [...own.querySelectorAll('[data-key]')];
            const next = list[list.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)];
            if (next) next.focus();
        });
        own.addEventListener('click', (e) => {
            if (e.target === own || e.target.closest('[data-close]')) { closeClass(); return; }
            const who = e.target.closest('[data-who]');
            if (who) {
                const key = who.dataset.who;
                if (state.open.has(key)) state.open.delete(key); else state.open.add(key);
                draw();
                return;
            }
            if (e.target.closest('a')) { state.away = true; return; }
            if (state.busy) return;
            const del = e.target.closest('[data-del]');
            if (del) run(() => saveModels(models().filter((m) => m !== del.dataset.del)));
            else if (e.target.closest('[data-apply]')) apply();
            else if (e.target.closest('[data-undo]')) undo();
        });

        draw();
        document.body.appendChild(own);
        window.addEventListener('focus', reload);
        own.cleanup = () => window.removeEventListener('focus', reload);
        const { data, error } = await sb.from('companies').select('*').order('created_at', { ascending: true });
        if (box !== own) return;
        state.loading = false;
        state.error = !!error;
        if (error) console.error(error);
        else {
            state.rows = data;
            data.forEach(take);
            renderTable();
            render();
            fit();
            showPick(pick);
        }
        draw();
    }

    function closeClass() {
        if (box) { if (box.cleanup) box.cleanup(); box.remove(); }
        box = null;
    }

    // 모델 [전체보기] — 비율 카드가 위로 커지며 월별 판매·임대 자리까지 덮는다
    let allModels = false;
    function allCard(f) {
        const total = f.lease.length + f.sale.length;
        const rows = [...f.types.filter((t) => t.name !== '미정리'), ...f.types.filter((t) => t.name === '미정리')];
        const max = Math.max(1, ...rows.map((t) => t.sale + t.lease));
        return rows.map((t) => {
            const n = t.sale + t.lease, none = t.name === '미정리', name = none ? '이름 미정리' : t.name;
            return `<div class="ct-mrow${none ? ' none' : ''}"><b title="${esc(name)}">${esc(name)}</b><span class="ct-mbar"><i style="width:${t.sale / max * 100}%"></i><i class="l" style="width:${t.lease / max * 100}%"></i></span><strong>${n}대</strong><em>${Math.round(n / total * 100)}%</em><small>판매 ${t.sale} · 임대 ${t.lease}</small></div>`;
        }).join('');
    }
    function showAll(on, move) {
        const col = view && view.querySelector('.ct-b');
        if (!col) return;
        const months = col.querySelector('.ct-months');
        let big = col.querySelector('.ct-all');
        allModels = on;
        if (!on) {
            if (!big) return;
            if (!move) { big.remove(); return; }
            big.classList.remove('show');
            setTimeout(() => { if (!big.classList.contains('show')) big.remove(); }, 320);
            return;
        }
        if (big) big.remove();
        const f = figures();
        big = document.createElement('section');
        big.className = 'ct-card ct-all';
        big.innerHTML = `<h2>모델별 설치 비율<span class="ct-allbox"><u class="ct-key"></u>판매<u class="ct-key ct-lease"></u>임대 · 전체 ${f.lease.length + f.sale.length}대<button type="button" class="ct-allbtn" data-models="0" aria-label="닫기">✕</button></span></h2><div class="ct-mlist">${allCard(f)}</div>`;
        big.style.top = `${months.offsetTop}px`;
        col.appendChild(big);
        if (move) big.offsetHeight;
        else big.style.transition = 'none';
        big.classList.add('show');
    }

    function render() {
        if (!view) return;
        const f = figures();
        const byId = new Map(companies().map((c) => [String(c.id), c]));
        const groups = groupOrder.map((k) => [groupNames[k], f.items.filter((c) => c.groupId === k).length]).filter((g) => g[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map((g) => `${esc(g[0])} ${g[1]}`).join(' · ');
        const month = recent30(f);
        const done = sched.filter((x) => x.status === '완료').length;
        const now = todayZero();
        const add = [f.soon ? `설치예정 ${f.soon}대` : '', f.routers ? `라우터 ${f.routers}대` : ''].filter(Boolean).map((x) => ` · ${x}`).join('');
        const btns = [['company', '+ 업체'], ['schedule', '+ 일정'], ['partner', '+ 거래처']].map(([k, t]) => `<button type="button" data-act="${k}">${t}</button>`).join('');
        const col = (cls, body) => `<div class="ct-col ${cls}">${body}</div>`;
        view.innerHTML = `<div class="ct-wrap">
            <header class="ct-title"><h1>오늘의 관제실</h1><p>${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 (${'일월화수목금토'[now.getDay()]})</p><div class="ct-acts">${btns}${isGuestUser() ? '' : `<button type="button" class="ct-classbtn" data-class>⚙ 모델 정리${unmatched() ? `<i>남은 ${unmatched()}대</i>` : ''}</button>`}</div></header>
            <div class="ct-kpis">
                ${kpi('', 'co', '총 관리 업체', f.items.length, '곳', groups)}
                ${kpi('', 'dev', '설치 기기', f.lease.length + f.sale.length, '대', `판매 ${f.sale.length}대 · 임대 ${f.lease.length}대${add}`)}
                ${kpi('ct-new', 'add', '최근 30일 설치', month.now, '대', month.gap ? `그 전 30일보다 ${month.gap > 0 ? '+' : ''}${month.gap}대` : '그 전 30일과 같음')}
                ${kpi('', 'cal', '이번 주 일정', schedError ? '-' : sched.length, '건', schedError ? '' : `완료 ${done} · 예정 ${sched.length - done}`)}
                ${kpi('ct-alert', 'fix', 'AS 대기', f.as.length, '건', f.as.length ? esc(f.as[0].placeName) + (f.as.length > 1 ? ` 외 ${f.as.length - 1}곳` : '') : '')}
            </div>
            ${col('ct-a', todayCard(byId) + recentCard(f) + asCard(f))}
            ${col('ct-b', journeyCard(f) + monthCard(f) + modelCard(f))}
            ${col('ct-c', mapCard(f))}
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
        trimRows();
        drawChart();
        if (allModels) showAll(true);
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
        closeClass();
        allModels = false;
        if (!view || view.hidden) return;
        view.hidden = true;
        mark(false);
    }

    function onClick(e) {
        if (allModels && !e.target.closest('.ct-all')) { showAll(false, true); return; } // 떠 있는 창 바깥 = 닫기
        const hit = e.target.closest('[data-open],[data-act],[data-reg],[data-area],[data-back],[data-class],[data-models]');
        if (!hit) return;
        if (hit.hasAttribute('data-class')) { openModels(); return; }
        if (hit.dataset.models) { showAll(hit.dataset.models === '1', true); return; }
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
    window.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !allModels) return; e.stopImmediatePropagation(); e.preventDefault(); showAll(false, true); }, true); // Esc = 이 창만 닫기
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
        if (box) closeClass(); else if (pick) showPick(null); else close();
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
