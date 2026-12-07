# 📅 주간 현장 일정 (모듈)

외근 동선을 짜는 주간 일정표. 업체관리와 **로그인만 같이 쓰는 따로 된 페이지**.
PC = 한 주 계획(끌어서 배치) · 폰 = 오늘 동선 확인·처리 · 네이버 지도 핀 · 폰에서 네이버 경로 / 카카오내비.

- 파일: `index.html` · `schedule.js`(맨 위 상수 = 설정) · `schedule.css`(아래 `@media` = 폰) · `manifest.webmanifest`·아이콘 · `coin.webp`(업체관리 금화)
- 데이터: `sch_items`(일정) · `sch_memos`(잊지 말 것) · 업체·거래처 표는 읽기만
- 본체와 닿는 곳: `../modules.js` 한 줄 · `../manifest.webmanifest` 바로가기 한 줄
- 빼기: 위 두 줄 지우기 → 이 폴더 삭제 → `drop table sch_items, sch_memos;`

> 세부 설명은 "시스템 전체 내려받기" 만들 때 최종 버전 기준으로 채움.
