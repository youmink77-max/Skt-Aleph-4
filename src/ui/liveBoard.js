/**
 * @fileoverview 좌측 실시간 공개 데이터 모니터링 보드, 2일 비교, 3자 대조 패널 렌더러.
 */

import { formatDeltaText, formatKstDisplay, getErrorGuidance } from '../core/engine.js';
import {
  classifyWeatherCode,
  renderComparisonChartSvg,
  renderStatusIconSvg,
  renderThermometerSvg,
  renderWeatherSceneSvg
} from './pixelArt.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const WEATHER_THEME_NAMES = Object.freeze({
  clear: '맑음',
  partly: '구름 조금',
  cloudy: '흐림',
  fog: '안개',
  rain: '비',
  snow: '눈',
  storm: '뇌우'
});

/**
 * 좌측 상단 현재 관측 히어로 카드 + 2일 보존 기록 카드를 렌더링합니다.
 * @param {HTMLElement} container
 * @param {ReturnType<ReturnType<typeof import('../core/storage.js').createLiveSessionStore>['getSnapshot']>} snapshot
 * @param {{
 *   isFetching?: boolean,
 *   selectedViewKey?: string,
 *   activeWeatherKey?: string,
 *   weatherOverrideKey?: string | null
 * }} [uiState={}]
 */
export function renderLiveBoard(
  container,
  snapshot,
  { isFetching = false, selectedViewKey = 'day-0', activeWeatherKey = 'cloudy', weatherOverrideKey = null } = {}
) {
  const { state, latest_meta, source_mode, preserved } = snapshot;
  const preservedRows = preserved.daily_readings || [];

  // 선택한 날짜(day-0, day-1) 또는 방금 실시간 조회(live-now)에 맞춰 히어로 표시 데이터 결정
  let reading = state.current_reading;
  let activeMeta = latest_meta;
  let viewBadgeLabel = source_mode === 'live' ? '실시간 조회' : '보존 스냅샷';
  let selectedDayIndex = -1;

  if (selectedViewKey && selectedViewKey.startsWith('day-')) {
    const idx = Number(selectedViewKey.slice(4));
    if (Number.isInteger(idx) && preservedRows[idx]) {
      selectedDayIndex = idx;
      reading = preservedRows[idx].reading;
      activeMeta = preservedRows[idx].weather_meta || latest_meta;
      viewBadgeLabel = `Day ${idx + 1} · ${preservedRows[idx].record_date}`;
    }
  } else if (source_mode === 'live' && preservedRows.length > 0 && reading) {
    const matchingIdx = preservedRows.findIndex((r) => r.record_date === reading.record_date);
    selectedDayIndex = matchingIdx;
  }

  const status = state.status || { freshness: 'stale', error_code: 'offline' };
  const isFresh = selectedDayIndex >= 0 ? true : status.freshness === 'fresh';
  const weatherCode = activeMeta?.weather_code ?? null;
  const weatherInfo = classifyWeatherCode(weatherCode);

  const valueText = reading ? `${reading.normalized_value}` : '--';
  const unitText = reading ? reading.unit : '°C';
  const sourceName = reading ? reading.source_name : 'Open-Meteo 서울 기상 API';
  const sourceUrl = reading ? reading.source_url : '#';
  const sourceTimeText = reading ? formatKstDisplay(reading.source_time) : '미수신';
  const sourceTimeIso = reading?.source_time === null ? 'null' : reading?.source_time || '-';
  const fetchedAtText = reading ? formatKstDisplay(reading.fetched_at) : '미수신';
  const fetchedAtIso = reading?.fetched_at || '-';
  const timezoneText = reading ? `${reading.record_timezone} (KST, UTC+9)` : 'Asia/Seoul (KST, UTC+9)';

  const statusBadge = isFresh
    ? `<span class="status-pill is-fresh">${renderStatusIconSvg('fresh')}<span>FRESH · 정상 (${escapeHtml(viewBadgeLabel)})</span></span>`
    : `<span class="status-pill is-stale">${renderStatusIconSvg(status.error_code)}<span>STALE · 오래된 값 (${escapeHtml(status.error_code)})</span></span>`;

  const errorBanner =
    selectedDayIndex < 0 && !isFresh
      ? (() => {
          const guide = getErrorGuidance(status.error_code, state.last_run?.retry_after_seconds);
          return `
            <div class="alert-box is-stale" role="alert">
              <strong>${escapeHtml(guide.titleKo)}</strong> — ${escapeHtml(guide.causeKo)}
              <div class="alert-action">다음 조치: ${escapeHtml(guide.actionKo)}</div>
            </div>
          `;
        })()
      : '';

  const cmp = preserved.comparison;
  const preservedCountLabel =
    preservedRows.length >= 2
      ? '보존 기록 2 / 2건 완료 (날짜 클릭 시 배경 전환)'
      : `보존 기록 ${preservedRows.length} / 2건 (2일차 대기 중)`;

  const rowHtml =
    preservedRows.length === 0
      ? `<tr><td colspan="4" class="empty-cell">아직 저장된 일별 기록이 없습니다.</td></tr>`
      : preservedRows
          .map((row, idx) => {
            const isSelected = idx === selectedDayIndex;
            const rowWeather = classifyWeatherCode(row.weather_meta?.weather_code);
            return `
          <tr class="${isSelected ? 'is-selected-row' : ''}">
            <td class="nowrap-cell">
              <button
                type="button"
                class="day-select-btn ${isSelected ? 'is-selected' : ''}"
                data-select-day="${idx}"
                aria-pressed="${isSelected}"
                title="클릭하여 ${escapeHtml(row.record_date)} 기록 및 ${escapeHtml(rowWeather.label)} 배경 보기"
              >
                <strong>Day ${idx + 1}</strong> · ${escapeHtml(row.record_date)}
                <span class="weather-tag-mini">${escapeHtml(WEATHER_THEME_NAMES[rowWeather.key] || rowWeather.label)}</span>
              </button>
            </td>
            <td class="num-cell"><strong>${escapeHtml(row.normalized_value)} ${escapeHtml(row.unit)}</strong></td>
            <td>${escapeHtml(formatKstDisplay(row.reading?.source_time ?? null))}</td>
            <td class="nowrap-cell"><a href="${escapeHtml(row.reading?.source_url || '#')}" target="_blank" rel="noopener noreferrer" class="inline-link">Open-Meteo ↗</a></td>
          </tr>
        `;
          })
          .join('');

  const recalcText =
    cmp && cmp.state === 'comparable'
      ? `재계산: ${cmp.current_value} - ${cmp.previous_value} = ${formatDeltaText(cmp)} (${cmp.direction === 'increase' ? '▲ 상승' : cmp.direction === 'decrease' ? '▼ 하락' : '─ 동일'})`
      : '전일 대비: 서로 다른 KST 날짜 2건이 모이면 자동 재계산됩니다.';

  const activeThemeName = WEATHER_THEME_NAMES[activeWeatherKey] || activeWeatherKey;
  const backdropStatusText = weatherOverrideKey
    ? `배경 미리보기: ${activeThemeName}`
    : `배경 연동: ${activeThemeName} (${reading ? reading.record_date : '기본'})`;

  const previewButtons = [
    ['auto', '기록 연동'],
    ['clear', '맑음'],
    ['partly', '구름'],
    ['cloudy', '흐림'],
    ['rain', '비'],
    ['snow', '눈'],
    ['storm', '뇌우']
  ]
    .map(([key, label]) => {
      const isCurrent = key === 'auto' ? !weatherOverrideKey : weatherOverrideKey === key;
      return `<button type="button" class="btn-weather-chip ${isCurrent ? 'is-active' : ''}" data-weather-preview="${key}" aria-pressed="${isCurrent}">${label}</button>`;
    })
    .join('');

  container.innerHTML = `
    <article class="pixel-surface board-card">
      <div class="section-head">
        <div class="section-title-wrap">
          <span class="pixel-marker" aria-hidden="true"></span>
          <h2>실시간 공개 데이터 모니터링 (Live)</h2>
        </div>
        ${statusBadge}
      </div>

      <div class="hero-metrics">
        <div class="weather-scene-box">
          <div class="weather-dot-pair">
            ${renderWeatherSceneSvg(weatherCode)}
            ${renderThermometerSvg(reading ? reading.normalized_value : null)}
          </div>
          <span class="weather-caption">${escapeHtml(weatherInfo.label)}</span>
        </div>

        <div class="value-cluster">
          <div class="main-reading">
            <span class="reading-number" data-testid="live-value">${escapeHtml(valueText)}</span>
            <span class="reading-unit" data-testid="live-unit">${escapeHtml(unitText)}</span>
          </div>
          <div class="aux-chips">
            <span class="meta-chip">서울시청 (37.57°N, 126.98°E)</span>
            ${activeMeta?.relative_humidity_2m != null ? `<span class="meta-chip">습도 ${escapeHtml(activeMeta.relative_humidity_2m)}%</span>` : ''}
            ${activeMeta?.wind_speed_10m != null ? `<span class="meta-chip">풍속 ${escapeHtml(activeMeta.wind_speed_10m)} km/h</span>` : ''}
          </div>
        </div>

        <div class="hero-cta-col">
          <button type="button" id="btn-live-fetch" class="btn-pixel-yellow" ${isFetching ? 'disabled' : ''}>
            ${isFetching ? '조회 중...' : '실시간 최신값 조회'}
          </button>
          <span class="cta-sub">무키(Keyless) HTTPS · CORS 직접 호출</span>
        </div>
      </div>

      ${errorBanner}

      <dl class="context-grid" aria-label="공개 데이터 맥락 6대 항목">
        <div class="ctx-item">
          <dt>출처 (Source)</dt>
          <dd>
            <span data-testid="live-source-name">${escapeHtml(sourceName)}</span>
            <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link" data-testid="live-source-url">원천 API ↗</a>
          </dd>
        </div>
        <div class="ctx-item">
          <dt>기준 시간대 (Timezone)</dt>
          <dd data-testid="live-timezone">${escapeHtml(timezoneText)}</dd>
        </div>
        <div class="ctx-item">
          <dt>출처 시각 (Source Time)</dt>
          <dd>
            <span data-testid="live-source-time">${escapeHtml(sourceTimeText)}</span>
            <code class="iso-code">${escapeHtml(sourceTimeIso)}</code>
          </dd>
        </div>
        <div class="ctx-item">
          <dt>조회 시각 (Fetched At)</dt>
          <dd>
            <span data-testid="live-fetched-at">${escapeHtml(fetchedAtText)}</span>
            <code class="iso-code">${escapeHtml(fetchedAtIso)}</code>
          </dd>
        </div>
      </dl>
    </article>

    <article class="pixel-surface board-card">
      <div class="section-head">
        <div class="section-title-wrap">
          <span class="pixel-marker" aria-hidden="true"></span>
          <h2>보존된 실제 2일 기록 &amp; 전일 대비</h2>
        </div>
        <span class="count-pill" data-testid="preserved-count">${escapeHtml(preservedCountLabel)}</span>
      </div>

      <div class="daily-compare-layout">
        <div class="table-wrap">
          <table class="pixel-table">
            <thead>
              <tr>
                <th>KST 날짜 (클릭 시 날씨 전환)</th>
                <th>값 · 단위</th>
                <th>출처 시각</th>
                <th>원천 URL</th>
              </tr>
            </thead>
            <tbody>${rowHtml}</tbody>
          </table>
          <div class="delta-recalc-bar" data-testid="live-delta-text">${escapeHtml(recalcText)}</div>
        </div>

        <div class="chart-box">
          ${renderComparisonChartSvg(preservedRows, selectedDayIndex)}
        </div>
      </div>

      <div class="weather-preview-bar" aria-label="도트 날씨 배경 테마 제어">
        <span class="weather-preview-status" data-testid="weather-backdrop-status">${escapeHtml(backdropStatusText)}</span>
        <div class="weather-chip-row">${previewButtons}</div>
      </div>
    </article>
  `;
}

/**
 * 하단 원자료 ↔ 정규화 저장값 ↔ 화면 표시값 3자 대조 패널을 렌더링합니다. (T04-C10, T04-C23)
 * @param {HTMLElement} container
 * @param {ReturnType<ReturnType<typeof import('../core/storage.js').createLiveSessionStore>['getSnapshot']>} snapshot
 * @param {string} activeTab
 */
export function renderTripletComparison(container, snapshot, activeTab = 'latest') {
  const rows = snapshot.preserved.daily_readings || [];
  const tabs = [];
  rows.forEach((row, idx) => {
    tabs.push({
      id: `day-${idx}`,
      label: `Day ${idx + 1} 보존 (${row.record_date})`,
      reading: row.reading,
      raw: row.raw_response
    });
  });

  if (snapshot.source_mode === 'live' && snapshot.state.current_reading) {
    tabs.push({
      id: 'live-now',
      label: '방금 실시간 조회',
      reading: snapshot.state.current_reading,
      raw: snapshot.latest_raw_response
    });
  }

  const chosen =
    tabs.find((t) => t.id === activeTab) ||
    tabs[tabs.length - 1] || {
      id: 'empty',
      label: '기록 없음',
      reading: null,
      raw: null
    };

  const tabButtons = tabs
    .map(
      (t) =>
        `<button type="button" class="tab-btn ${t.id === chosen.id ? 'is-active' : ''}" data-triplet-tab="${escapeHtml(t.id)}" aria-pressed="${t.id === chosen.id}">${escapeHtml(t.label)}</button>`
    )
    .join('');

  const rawValue = chosen.raw?.current?.temperature_2m ?? null;
  const storedValue = chosen.reading?.normalized_value ?? null;
  const displayedText = chosen.reading
    ? `${chosen.reading.normalized_value} ${chosen.reading.unit}`
    : '없음';
  const matchOk =
    chosen.reading &&
    rawValue !== null &&
    rawValue === storedValue &&
    chosen.reading.record_timezone === 'Asia/Seoul';

  container.innerHTML = `
    <div class="section-head">
      <div class="section-title-wrap">
        <span class="pixel-marker" aria-hidden="true"></span>
        <h2>원자료 ↔ 정규화 저장값 ↔ 화면 표시값 3자 대조 (T04-C10 · C23)</h2>
      </div>
      <div class="triplet-tabs">${tabButtons}</div>
    </div>

    <div class="triplet-status-bar">
      <span class="status-pill ${matchOk ? 'is-fresh' : 'is-stale'}">
        ${renderStatusIconSvg(matchOk ? 'fresh' : 'schema_error')}
        <span>${matchOk ? '3자 일치 검증 PASS (원자료 = 저장값 = 화면값)' : '대조 데이터 대기 중'}</span>
      </span>
    </div>

    <div class="triplet-grid">
      <section class="triplet-col">
        <h3>1. 원자료 응답 (Raw API JSON)</h3>
        <pre class="json-pre" data-testid="triplet-raw">${escapeHtml(chosen.raw ? JSON.stringify({ timezone: chosen.raw.timezone, current_units: chosen.raw.current_units, current: chosen.raw.current }, null, 2) : '데이터 없음')}</pre>
      </section>
      <section class="triplet-col">
        <h3>2. 정규화 저장값 (9개 필수 키)</h3>
        <pre class="json-pre" data-testid="triplet-stored">${escapeHtml(chosen.reading ? JSON.stringify(chosen.reading, null, 2) : '데이터 없음')}</pre>
      </section>
      <section class="triplet-col">
        <h3>3. 화면 표시값 (Rendered UI)</h3>
        <ul class="display-audit-list" data-testid="triplet-displayed">
          <li><strong>값 · 단위:</strong> <span>${escapeHtml(displayedText)}</span></li>
          <li><strong>출처명:</strong> <span>${escapeHtml(chosen.reading?.source_name || '-')}</span></li>
          <li><strong>출처 URL:</strong> <span class="break-all">${escapeHtml(chosen.reading?.source_url || '-')}</span></li>
          <li><strong>출처 시각:</strong> <span>${escapeHtml(chosen.reading ? formatKstDisplay(chosen.reading.source_time) : '-')}</span></li>
          <li><strong>조회 시각:</strong> <span>${escapeHtml(chosen.reading ? formatKstDisplay(chosen.reading.fetched_at) : '-')}</span></li>
          <li><strong>기준 시간대:</strong> <span>${escapeHtml(chosen.reading?.record_timezone || '-')}</span></li>
        </ul>
      </section>
    </div>
  `;
}
