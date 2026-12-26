/* ═══════════════════════════════════════════════════════════════
   RheaOps 기능 목록 (모듈) — 업체관리에 붙는 추가 기능
   - 줄 하나 = 기능 하나 = 폴더 하나. 업체관리(dashboard.html)는 이 목록을 보고
     PC 검색줄 버튼 + 폰 로고줄 금화를 알아서 만듦 (dashboard 안엔 기능 이름이 없음)
   - 빼기: 줄을 지우거나 on: false  ·  더하기: 폴더 만들고 줄 추가 (README.md "모듈 붙이기")
   - 칸: id(폴더 이름) · name(버튼 글자) · title(마우스 올렸을 때) · url · coin(폰 금화 그림 96px, 모듈 폴더 안)
         · icon(PC 머리줄 버튼 선 아이콘 · SVG) · rail(왼쪽 레일 아이콘 · SVG) · on
   ═══════════════════════════════════════════════════════════════ */
window.RHEA_MODULES = [
    {
        id: 'schedule', name: '일정관리', title: '주간 현장 일정 (동선 짜기)', url: 'schedule/', coin: 'schedule/coin.webp', on: true,
        rail: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/></svg>', 
        icon: '<svg class="ic ic-calendar" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-f" x="3" y="5" width="18" height="16" rx="2.5"/><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18"/><path class="rings" d="M8 3v4M16 3v4"/><circle cx="15" cy="15" r="1.4"/></svg>'
    }
];
