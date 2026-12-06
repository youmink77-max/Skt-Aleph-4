# T04 · 서울 도트 기상판 (Seoul Pixel Info Board)

외부 공개 동적 데이터(**Open-Meteo 서울 실시간 기온 `°C`**)를 무서버(GitHub Pages 정적 웹) 구조로 조회·정규화·보존하고, 고정 자산 9종 결정론 fixture를 통해 5가지 외부 장애 유형(`timeout`, `auth`, `rate_limit`, `offline`, `schema_error`)과 `stale` 폴백·복구를 검증하는 모니터링 대시보드입니다.

## 핵심 특징

- **무서버(No-Backend) · 무인증 공개(`T04-C01~C02`, `C29~C34`)**: 계정 생성, 로그인, 비밀번호, OAuth, CAPTCHA 없이 새 시크릿 창에서 즉시 열람 가능
- **비밀키 원문 0건(`T04-C11`)**: API 키가 불필요한 Open-Meteo HTTPS + CORS 공개 API 직접 호출
- **3계층 상태 격리(`C22~C24` 보호)**:
  - 계층 A (`data/live-daily-records.json`): 실제 KST 날짜별 정본 보존 스냅샷
  - 계층 B (`liveSession`): 브라우저 실시간 즉시 조회 및 원자료↔저장값↔화면값 3자 대조
  - 계층 C (`replayState`): 고정 자산 9종 합성 평가 샌드박스 (`Reset` 시 합성 상태만 초기화)
- **도트(픽셀) 그래픽 디자인**: 7종 도트 날씨 씬(`weather_code` 연동), 도트 수달 기상 관측 마스코트, 6종 도트 상태/장애 아이콘, 2일 도트 스텝 비교 차트, 인라인 SVG 도트 파비콘

## 로컬 실행 및 검증 방법

```powershell
# 1. 엔진·스키마·Mock Clock 단위 테스트
npm test

# 2. 실제 Open-Meteo 일별 기록 수집 (Day 1 / Day 2)
npm run capture

# 3. 정적 서버 + 헤드리스 Chromium 전수 QA
npm run qa
```
