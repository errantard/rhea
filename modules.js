/* ═══════════════════════════════════════════════════════════════
   RheaOps 기능 목록 (모듈) — 업체관리에 붙는 추가 기능
   - 줄 하나 = 기능 하나 = 폴더 하나. 업체관리(dashboard.html)는 이 목록을 보고
     PC 검색줄 버튼 + 폰 로고줄 금화를 알아서 만듦 (dashboard 안엔 기능 이름이 없음)
   - 빼기: 줄을 지우거나 on: false  ·  더하기: 폴더 만들고 줄 추가 (README.md "모듈 붙이기")
   - 칸: id(폴더 이름) · name(버튼 글자) · title(마우스 올렸을 때) · url · coin(폰 금화 그림 96px, 모듈 폴더 안)
         · btn(PC 머리줄 버튼 아이콘 그림 160px · 없으면 icon) · rail(왼쪽 레일 아이콘 · SVG) · icon(btn 없을 때 PC 버튼 아이콘 · SVG) · on
   ═══════════════════════════════════════════════════════════════ */
window.RHEA_MODULES = [
    {
        id: 'schedule', name: '일정관리', title: '주간 현장 일정 (동선 짜기)', url: 'schedule/', coin: 'schedule/coin.webp', btn: 'schedule/hd.png?v=390', on: true,
        rail: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/></svg>', 
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.4" y="4.6" width="16.4" height="14.6" rx="2" fill="#ECEAE4"/><path d="M2.4 6.6a2 2 0 0 1 2-2h12.4a2 2 0 0 1 2 2v2.6H2.4z" fill="#E3B868"/><rect x="5.4" y="2.5" width="1.7" height="4.2" rx=".85" fill="#B98A35"/><rect x="14.1" y="2.5" width="1.7" height="4.2" rx=".85" fill="#B98A35"/><g fill="#8E98A6"><rect x="4.4" y="10.9" width="2.5" height="2.3" rx=".4"/><rect x="7.9" y="10.9" width="2.5" height="2.3" rx=".4"/><rect x="11.4" y="10.9" width="2.5" height="2.3" rx=".4"/><rect x="4.4" y="14.4" width="2.5" height="2.3" rx=".4"/><rect x="7.9" y="14.4" width="2.5" height="2.3" rx=".4"/></g><circle cx="17" cy="16.6" r="5.1" fill="#1D5FB8" stroke="#0B1A2E" stroke-width="1"/><circle cx="17" cy="16.6" r="3.5" fill="none" stroke="#fff" stroke-width="1.05"/><path d="M17 14.6v2.1h1.7" fill="none" stroke="#fff" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    }
];
