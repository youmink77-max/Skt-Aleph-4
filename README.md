# T04 · 서울 도트 기상판 (Seoul Pixel Info Board)

외부 공개 동적 데이터(**Open-Meteo 서울 실시간 기온 `°C`**)를 무서버 정적 웹 구조로 조회·정규화·보존하고, 고정 자산 9종 결정론 fixture를 통해 5가지 외부 장애 유형(`timeout`, `auth`, `rate_limit`, `offline`, `schema_error`)과 `stale` 폴백·복구를 검증하는 모니터링 대시보드입니다.

| 항목 | 내용 |
| --- | --- |
| **라이브 URL** | https://youmink77-max.github.io/Skt-Aleph-4/ |
| **소스 저장소** | https://github.com/youmink77-max/Skt-Aleph-4 |
| **접근 방식** | 무인증 공개 정적 웹 (계정 생성·로그인·비밀키·OAuth·CAPTCHA 없이 즉시 열람) |
| **핵심 기술** | Vanilla HTML5 · CSS3 · ES Modules (Open-Meteo HTTPS+CORS · 도트 Canvas 2D · `Web Crypto API` SHA-256 실시간 검증) |
| **검증 현황** | 단위 테스트 **8/8 PASS** · 고정 자산 **17/17 SHA-256 일치** · `1366×768`·`1920×1080` 오버플로 0건 · 콘솔 오류 0건 |

---

## 1. 화면 미리보기

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/viewport-1366x768.png" alt="T04 1366x768 대시보드 첫 화면" width="100%" /><br />
      <sub>1366×768 서울 도트 기상판 첫 화면 (2일 실측 기록 및 도트 날씨 씬)</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/failure-stale-1366x768.png" alt="T04 장애 stale 폴백 화면" width="100%" /><br />
      <sub>고정 자산 장애 시뮬레이션 시 stale 폴백 및 재시도 복구 UI</sub>
    </td>
  </tr>
</table>

---

## 2. 핵심 구현 및 기능

- **무인증 공개 데이터 연동 & 비밀키 원문 0건**
  - API 키가 불필요한 Open-Meteo HTTPS + CORS 공개 API를 직접 호출해 서울 실시간 기온(`°C`)과 `weather_code`를 수집·정규화합니다.
- **3계층 상태 격리 (`live-daily-records` · `liveSession` · `replayState`)**
  - **계층 A (`data/live-daily-records.json`)**: 실제 KST 서로 다른 날짜 2건(`2026-12-06` `10.5 °C`, `2026-12-07` `9.6 °C`, 전일 대비 `-0.9 °C`) 정본 스냅샷 보존
  - **계층 B (`liveSession`)**: 브라우저 실시간 즉시 조회 및 원자료↔저장값↔화면값 3자 대조
  - **계층 C (`replayState`)**: 고정 자산 9종 결정론 fixture 평가 샌드박스 (`Reset` 시 합성 상태만 초기화하며 실제 2일 기록 보존)
- **5종 외부 장애 폴백 & 내장 SHA-256 검증기**
  - `timeout`, `auth(401/403)`, `rate_limit(429 + Retry-After)`, `offline`, `schema_error` 발생 시 마지막 정상값을 보존한 채 `stale` 상태와 재시도 복구를 제공합니다.
  - 7종 도트 날씨 씬, 동적 도트 배경·온도계·수달 관측 마스코트, `Web Crypto API` 기반 고정 자산 17개 파일 SHA-256 실시간 검증표를 내장했습니다.
- **2번 과제(`픽셀 크로니클 5×12`) 데이터 격리 연계 탭**
  - T04 정본 상태와 완전히 분리된 읽기 전용 연계 뷰(`role="tablist"` 전환)로 영웅 5종·업적 6종·유물 12종 및 동일 도메인 `localStorage` 세이브 연동을 제공합니다.

---

## 3. 빠른 확인 방법

1. **접속**: 새 시크릿 창에서 https://youmink77-max.github.io/Skt-Aleph-4/ 에 로그인 없이 접속해 KST 2일 기록(`10.5 °C` → `9.6 °C`, `-0.9 °C`)을 확인합니다.
2. **핵심 조작**: 실시간 조회 버튼, 고정 자산 장애 시뮬레이션(`TIMEOUT` 등) 후 재시도 복구, `SHA-256 검증` 실행 및 `T02 연계` 탭 전환을 차례로 확인합니다.
3. **통과 기준**: 장애 시 마지막 정상값이 `stale`로 보존되고 재시도 시 정상 복구되며, `Reset` 후에도 실제 2일 기록이 유지되고 콘솔 오류 0건이면 정상입니다.

---

## 4. 로컬 실행 및 검증

```powershell
# 1. 엔진·스키마·Mock Clock·T02 브리지 단위 테스트 (8/8 PASS)
npm test

# 2. 실제 Open-Meteo 일별 기록 수집
npm run capture

# 3. 정적 서버 + 헤드리스 Chromium 전수 QA
npm run qa
```

---

## 5. 품질 · 보안 검증 요약

| 점검 항목 | 실측 결과 | 비고 |
| --- | --- | --- |
| **고정 자산 무결성** | `asset-manifest.json` **17 / 17 파일** 크기·SHA-256 100% 일치 | Node + 브라우저 이중 검증 |
| **해상도 & 접근성** | `1366×768` · `1920×1080` 가로 오버플로 `0건` · 최소 대비 `6.46:1` / `6.69:1` | 건너뛴 헤딩 `0건` · Tab 38개 |
| **오류 · 네트워크** | `consoleErrors: 0` · `pageErrors: 0` · `failedRequests: 0` | 5종 장애 폴백 및 UI 복구 통과 |
| **비밀키 · 개인정보 스캔** | 작업 트리 + `git log -p --all` 전수 스캔 **`0건`** | `--local` 과제 계정 격리 |

---

## 6. 문서 및 산출물

- [T04 설계서](docs/T04_설계서.md)
- [검증 기록 및 고정 자산 SHA-256 대조서](docs/T04_검증기록_및_고정자산대조.md)
- [실제 2일 기록 및 전일 대비 재계산 대조서](docs/T04_실제2일기록_대조서.md)
- [Day 1 검증 기록서](docs/T04_Day1_검증기록.md)
- 스크린샷: `docs/screenshots/viewport-1366x768.png`, `docs/screenshots/viewport-1920x1080.png`, `docs/screenshots/failure-stale-1366x768.png`, `docs/screenshots/recovered-d2-1366x768.png`

---

## 7. SKT-ALEPH 과제 시리즈

| 과제 | 프로젝트 | 라이브 | 저장소 |
| --- | --- | --- | --- |
| T01 | 자기소개 웹사이트 (Beom Yun Joon · Louis) | [라이브](https://youmink77-max.github.io/Skt-Aleph-1/) | [Skt-Aleph-1](https://github.com/youmink77-max/Skt-Aleph-1) |
| T02 | 픽셀 크로니클: 5×12 2D 턴제 아레나 | [라이브](https://youmink77-max.github.io/Skt-Aleph-2/) | [Skt-Aleph-2](https://github.com/youmink77-max/Skt-Aleph-2) |
| T03 | 글담 스튜디오 (한글 카드·밈 이미지 편집기) | [라이브](https://youmink77-max.github.io/Skt-Aleph-3/) | [Skt-Aleph-3](https://github.com/youmink77-max/Skt-Aleph-3) |
| **T04 (현재)** | **서울 도트 기상판 (Seoul Pixel Info Board)** | **[라이브](https://youmink77-max.github.io/Skt-Aleph-4/)** | **[Skt-Aleph-4](https://github.com/youmink77-max/Skt-Aleph-4)** |
| T05 | 대화가 끊겨도 이어지는 프로젝트 (세션 인수인계) | [보고서](https://youmink77-max.github.io/Skt-Aleph-5/) · [개선 앱](https://youmink77-max.github.io/Skt-Aleph-5/app/) | [Skt-Aleph-5](https://github.com/youmink77-max/Skt-Aleph-5) |
| T06 | 플랜두씨 다이어리 1 (Plan-Do-See 데이터 연계) | [라이브](https://youmink77-max.github.io/Skt-Aleph-6/) | [Skt-Aleph-6](https://github.com/youmink77-max/Skt-Aleph-6) |
| T07 | 플랜두씨 다이어리 2 (회원 인증·인가·세션) | [라이브](https://youmink77-max.github.io/Skt-Aleph-7/) | [Skt-Aleph-7](https://github.com/youmink77-max/Skt-Aleph-7) |
