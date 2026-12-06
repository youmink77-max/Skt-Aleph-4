# T04 · Day 1 (`2026-12-06` KST) 구현 및 검증 기록

- **점검 일시**: `2026-12-06` (Day 1)
- **대상 저장소**: `youmink77-max/Skt-Aleph-4` (`G:\내 드라이브\#SKT-ALEPH\# 과제\4번\Skt-Aleph-4`)
- **검증 스크립트**: `tests/engine.test.mjs`, `qa/verify_t04.mjs` (Headless Chromium `1366×768` / `1920×1080`)

---

## 1. Day 1 (`2026-12-06` KST) 실제 공개 원천 수집 기록 (`T04-C03` ~ `C10`)

- **데이터 원천**: Open-Meteo 서울 실시간 기온 (`https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul`)
- **수집 결과 (`data/live-daily-records.json`, 1건 보존)**:
  - `record_date`: `2026-12-06` (`Asia/Seoul`)
  - `normalized_value`: `10.5`
  - `unit`: `°C`
  - `source_observed_at` (`source_time`): `2026-12-06T19:45:00+09:00`
  - `fetched_at`: `2026-12-06T10:53:34.484Z`
  - `source_url`: `https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul`
- **원자료·저장값·화면값 일치 (`T04-C10`)**: `raw.current.temperature_2m (10.5)` = `normalized_value (10.5)` = 화면 표시값 (`10.5 °C`)

---

## 2. 고정 자산 무결성 및 결정론 Replay·복구 검증 (`T04-C12` ~ `C21`, `C26`)

- **고정 자산 SHA-256 검증**:
  - Node 검증(`npm test`): `asset-manifest.json` 기준 `17 / 17` 파일 크기·해시 전수 일치 (`PASS`)
  - 브라우저 실시간 검증(`Web Crypto API`, `#btn-verify-hashes`): 페이지 내 클릭 시 17개 파일 바이트·SHA-256 `17 / 17 SHA-256 일치 PASS` 확인
- **도트 그래픽 및 UI 보강 검증**:
  - `24×24` 도트 날씨 씬 7종 + `16×32` 동적 도트 온도계(`.pixel-thermometer-svg`) + 도트 수달 관측 요원 클릭 상호작용(`#btn-mascot-action`) 정상 동작
  - 3자 대조 패널 `.json-pre` 줄바꿈(`scrollWidth <= clientWidth + 1`) 가로 잘림 `0건` 확인
- **Node 단위 테스트 (`npm test`)**: `7 / 7` 통과
  - 정상 시퀀스 `D1-A (100) → D1-B (105, source_time: null) → D2 (120, +15 pt)` 행 수 `1 → 1 → 2` 및 동일 `record_id` 유지 확인
  - 실패 5종(`timeout`, `auth`, `rate_limit`, `offline`, `schema_error`) 각각 고유 상태·원인·다음 조치 표시 및 마지막 정상값 `105 pt`·행 `1건` 유지
  - `T04-SCHEMA-BREAK` 문자열 `"105"` 암묵 형변환 차단 (`schema_error` 판정)
  - Mock Clock 같은 KST 날짜 3회(`1건`) → 다음 KST 날짜 1회(`2건`), UTC `14:59Z` vs `15:01Z` 자정 경계 검증 통과
- **브라우저 UI `T04-C19` 복구 검증**:
  - `T04-TIMEOUT` 직후(`stale / timeout`, `105 pt`, 행 `1건`) → UI **[다시 시도 (T04-RECOVER-D2)]** 클릭 → `fresh / none`, 행 `2건`, `2026-08-25` 신규 행 `1건`, `120 pt`, 전일 대비 `+15 pt` 확인
- **상태 격리 검증**: Replay `[Reset]` 실행 시 Replay 행만 `0건`으로 초기화되고 실제 Day 1 보존 기록(`1건`)은 유지됨

---

## 3. 해상도 · 접근성 · 오류 · 보안 점검 (`T04-C01`, `C02`, `C11`, `C25`, `C29~C33`)

- **뷰포트**: `1366×768` (`scrollWidth=1366`, 오버플로 `0건`), `1920×1080` (`scrollWidth=1920`, 오버플로 `0건`)
- **명도 대비 & 접근성**: 가시 텍스트 `107개` 최소 대비율 `6.7:1` (`>= 4.5:1`), 건너뛴 헤딩 `0`, `Tab` 포커스 가능 요소 `23개`, `모션 줄이기` 토글 정상 동작
- **브라우저 오류**: 콘솔 오류 `0건`, 페이지 예외 `0건`, 네트워크 오류(파비콘 포함) `0건`
- **비밀키·개인정보 정적 스캔**: 저장소 전체 비밀키 원문 및 개인정보 `0건`
- **Git 계정 격리**: `user.name=youmink77-max`, `credential.useHttpPath=true` (`--local`)

---

## 4. Day 2 (`2026-12-07` KST) 진행 예정 사항

1. 내일(`2026-12-07` KST) `npm run capture` 실행해 실제 2일차 기록 추가 (총 2건 완성, 전일 대비 재계산 검증).
2. `npm test && npm run qa` 최종 실행 및 `4번\최종_산출물\` (`.zip` 미포함) 정리.
3. 최종 커밋 후 40자리 commit hash URL 확보 및 플랫폼 제출.
