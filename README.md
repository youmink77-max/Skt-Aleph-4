# T04 · 서울 도트 기상판 (Seoul Pixel Info Board)

외부 공개 동적 데이터(**Open-Meteo 서울 실시간 기온 `°C`**)를 무서버(GitHub Pages 정적 웹) 구조로 조회·정규화·보존하고, 고정 자산 9종 결정론 fixture를 통해 5가지 외부 장애 유형(`timeout`, `auth`, `rate_limit`, `offline`, `schema_error`)과 `stale` 폴백·복구를 검증하는 모니터링 대시보드입니다.

## 핵심 특징

- **무서버(No-Backend) · 무인증 공개(`T04-C01~C02`, `C29~C34`)**: 계정 생성, 로그인, 비밀번호, OAuth, CAPTCHA 없이 새 시크릿 창에서 즉시 열람 가능
- **비밀키 원문 0건(`T04-C11`)**: API 키가 불필요한 Open-Meteo HTTPS + CORS 공개 API 직접 호출
- **3계층 상태 격리(`C22~C24` 보호)**:
  - 계층 A (`data/live-daily-records.json`): 실제 KST 서로 다른 날짜 2건(`2026-12-06` `10.5 °C`, `2026-12-07` `9.6 °C`, 전일 대비 `-0.9 °C`) 정본 보존 스냅샷
  - 계층 B (`liveSession`): 브라우저 실시간 즉시 조회 및 원자료↔저장값↔화면값 3자 대조
  - 계층 C (`replayState`): 고정 자산 9종 합성 평가 샌드박스 (`Reset` 시 합성 상태만 초기화)
- **도트(픽셀) 그래픽 디자인 & 내장 검증기**: 7종 도트 날씨 씬(`weather_code` 연동), 동적 도트 온도계, 클릭 상호작용 도트 수달 관측 마스코트, 6종 도트 상태/장애 아이콘, 2일 도트 스텝 비교 차트, 브라우저 `Web Crypto API` 17개 파일 SHA-256 실시간 검증표

## 로컬 실행 및 검증 방법

```powershell
# 1. 엔진·스키마·Mock Clock 단위 테스트 (7/7 통과)
npm test

# 2. 실제 Open-Meteo 일별 기록 수집 (Day 1 / Day 2 완료)
npm run capture

# 3. 정적 서버 + 헤드리스 Chromium 전수 QA (35개 기준·해상도·대비·보안 스캔)
npm run qa
```

## 문서 목록

- [설계서](docs/T04_설계서.md)
- [검증 기록 및 고정 자산 SHA-256 대조서](docs/T04_검증기록_및_고정자산대조.md)
- [실제 2일 기록 및 전일 대비 재계산 대조서](docs/T04_실제2일기록_대조서.md)
