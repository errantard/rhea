/* ═══════════════════════════════════════════════════════════════
   RheaOps 기능 목록 (모듈) — 업체관리에 붙는 추가 기능
   - 줄 하나 = 기능 하나 = 폴더 하나. 업체관리(dashboard.html)는 이 목록을 보고
     PC 검색줄 버튼 + 폰 로고줄 금화를 알아서 만듦 (dashboard 안엔 기능 이름이 없음)
   - 빼기: 줄을 지우거나 on: false  ·  더하기: 폴더 만들고 줄 추가 (README.md "모듈 붙이기")
   - 칸: id(폴더 이름) · name(버튼 글자) · title(마우스 올렸을 때) · url · coin(폰 금화 그림 96px, 모듈 폴더 안)
         · icon(PC 버튼 앞 작은 그림 · SVG) · on
   ═══════════════════════════════════════════════════════════════ */
window.RHEA_MODULES = [
    {
        id: 'schedule', name: '일정', title: '주간 현장 일정 (동선 짜기)', url: 'schedule/', coin: 'schedule/coin.webp', on: true,
        icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/></svg>'
    }
];
