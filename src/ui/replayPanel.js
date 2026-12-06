/**
 * @fileoverview 우측 고정 자산 9종 합성 장애·복구 콘솔 및 일별 Replay 테이블 렌더러.
 */

import { formatDeltaText, formatKstDisplay, getErrorGuidance } from '../core/engine.js';
import { escapeHtml } from './liveBoard.js';
import { renderStatusIconSvg } from './pixelArt.js';

/**
 * 우측 Replay 콘솔 전체를 렌더링합니다.
 * @param {HTMLElement} container
 * @param {ReturnType<ReturnType<typeof import('../core/replayAdapter.js').createReplayController>['getSnapshot']>} snapshot
 * @param {{ packageId: string, fileCount: number } | null} assetMeta
 */
export function renderReplayPanel(container, snapshot, assetMeta) {
  const { state } = snapshot;
  const status = state.status;
  const reading = state.current_reading;
  const isStale = status?.freshness === 'stale';
  const isFresh = status?.freshness === 'fresh';

  const statusBadge = !status
    ? `<span class="status-pill is-neutral"><span>대기 중 · Reset 상태</span></span>`
    : isFresh
      ? `<span class="status-pill is-fresh" data-testid="replay-status-badge">${renderStatusIconSvg('fresh')}<span>FRESH · error_code: none</span></span>`
      : `<span class="status-pill is-stale" data-testid="replay-status-badge">${renderStatusIconSvg(status.error_code)}<span>${escapeHtml(getErrorGuidance(status.error_code, state.last_run?.retry_after_seconds).badgeKo)}</span></span>`;

  const lastGoodText = reading ? `${reading.normalized_value} ${reading.unit}` : '없음 (초기 상태)';
  const lastFixture = state.last_run?.fixture_id || '없음';

  let guidanceHtml = `
    <div class="replay-guide is-neutral" data-testid="replay-guidance">
      <strong>실행 안내:</strong> 아래 시퀀스 또는 개별 fixture를 눌러 일별 Upsert, 실패 5유형 유지, 복구 전이를 검증하세요.
    </div>
  `;

  if (isStale && status) {
    const guide = getErrorGuidance(status.error_code, state.last_run?.retry_after_seconds);
    guidanceHtml = `
      <div class="replay-guide is-stale" role="alert" data-testid="replay-guidance">
        <div class="guide-head">
          ${renderStatusIconSvg(status.error_code)}
          <strong>${escapeHtml(guide.titleKo)}</strong>
          <span class="stale-tag">오래된 값 (stale) 표시 중</span>
        </div>
        <p class="guide-cause">${escapeHtml(guide.causeKo)}</p>
        <p class="guide-action"><strong>다음 조치:</strong> ${escapeHtml(guide.actionKo)}</p>
        <div class="retry-row">
          <button type="button" id="btn-replay-retry" class="btn-pixel-yellow">
            다시 시도 (T04-RECOVER-D2)
          </button>
          <span class="retry-note">실패 뒤에도 마지막 정상값 <strong>${escapeHtml(lastGoodText)}</strong> 유지됨</span>
        </div>
      </div>
    `;
  } else if (isFresh && reading) {
    guidanceHtml = `
      <div class="replay-guide is-fresh" data-testid="replay-guidance">
        <div class="guide-head">
          ${renderStatusIconSvg('fresh')}
          <strong>정상 수신 (fresh / none)</strong>
          <span>최근 실행: ${escapeHtml(lastFixture)}</span>
        </div>
        <p class="guide-cause">출처 시각: ${escapeHtml(formatKstDisplay(reading.source_time))} · 전일 대비: <strong>${escapeHtml(formatDeltaText(state.last_comparison))}</strong></p>
      </div>
    `;
  }

  const rowsHtml =
    state.daily_readings.length === 0
      ? `<tr><td colspan="4" class="empty-cell">합성 평가 행 0건 (Reset 완료)</td></tr>`
      : state.daily_readings
          .map(
            (row) => `
          <tr>
            <td><code class="mono-sm">${escapeHtml(row.record_id)}</code></td>
            <td>${escapeHtml(row.record_date)}</td>
            <td class="num-cell"><strong>${escapeHtml(row.normalized_value)} ${escapeHtml(row.unit)}</strong></td>
            <td>${escapeHtml(row.reading?.source_time === null ? '출처 시각 미제공 (null)' : formatKstDisplay(row.reading?.source_time))}</td>
          </tr>
        `
          )
          .join('');

  container.innerHTML = `
    <article class="pixel-surface board-card">
      <div class="section-head">
        <div class="section-title-wrap">
          <span class="pixel-marker" aria-hidden="true"></span>
          <h2>합성 장애 · 복구 재현 콘솔 (고정 자산)</h2>
        </div>
        ${statusBadge}
      </div>

      <div class="replay-summary-bar">
        <div>
          <span class="summary-label">마지막 정상값</span>
          <strong class="summary-value" data-testid="replay-last-good">${escapeHtml(lastGoodText)}</strong>
        </div>
        <div>
          <span class="summary-label">보존 행 수</span>
          <strong class="summary-value" data-testid="replay-row-count">${escapeHtml(state.daily_readings.length)}건</strong>
        </div>
        <div>
          <span class="summary-label">전일 대비</span>
          <strong class="summary-value" data-testid="replay-delta">${escapeHtml(formatDeltaText(state.last_comparison))}</strong>
        </div>
        <button type="button" id="btn-replay-reset" class="btn-pixel-outline">Reset</button>
      </div>

      ${guidanceHtml}

      <div class="fixture-controls">
        <div class="control-group">
          <h3>원클릭 공식 시퀀스</h3>
          <div class="btn-row">
            <button type="button" class="btn-seq" data-seq="success">정상 D1→D2</button>
            <button type="button" class="btn-seq" data-seq="failure_baseline">실패 기준선 (D1-A→D1-B)</button>
            <button type="button" class="btn-seq" data-seq="recovery_c19">C19 복구 흐름</button>
          </div>
        </div>

        <div class="control-group">
          <h3>9종 결정론 Fixture 개별 재생 (합성 시험값 전용)</h3>
          <div class="fixture-grid">
            <button type="button" class="btn-fix is-normal" data-fixture="T04-NORMAL-D1-A">D1-A (100)</button>
            <button type="button" class="btn-fix is-normal" data-fixture="T04-NORMAL-D1-B">D1-B (105)</button>
            <button type="button" class="btn-fix is-normal" data-fixture="T04-NORMAL-D2">D2 (120)</button>
            <button type="button" class="btn-fix is-fail" data-fixture="T04-TIMEOUT">TIMEOUT</button>
            <button type="button" class="btn-fix is-fail" data-fixture="T04-AUTH-401">AUTH-401</button>
            <button type="button" class="btn-fix is-fail" data-fixture="T04-RATE-429">RATE-429</button>
            <button type="button" class="btn-fix is-fail" data-fixture="T04-OFFLINE">OFFLINE</button>
            <button type="button" class="btn-fix is-fail" data-fixture="T04-SCHEMA-BREAK">SCHEMA-BREAK</button>
            <button type="button" class="btn-fix is-recover" data-fixture="T04-RECOVER-D2">RECOVER-D2</button>
          </div>
        </div>
      </div>

      <div class="replay-table-block">
        <h3>Replay 일별 저장 행 (Reset 시 합성 상태만 초기화)</h3>
        <div class="table-wrap">
          <table class="pixel-table">
            <thead>
              <tr>
                <th>record_id</th>
                <th>날짜 (KST)</th>
                <th>저장값</th>
                <th>출처 시각</th>
              </tr>
            </thead>
            <tbody data-testid="replay-rows">${rowsHtml}</tbody>
          </table>
        </div>
      </div>

      <div class="asset-footer-strip" data-testid="asset-manifest-summary">
        고정 자산: <code>${escapeHtml(assetMeta?.packageId || 'aleph-t04-real-information-board-public-contract-v2')}</code> · ${escapeHtml(assetMeta?.fileCount ?? 17)}개 파일 검증
      </div>
    </article>
  `;
}

/**
 * 하단 고정 자산 SHA-256 무결성 검증 패널(Web Crypto API 실시간 검증)을 렌더링합니다.
 * @param {HTMLElement} container
 * @param {{
 *   expanded: boolean,
 *   loading: boolean,
 *   result: Awaited<ReturnType<typeof import('../core/replayAdapter.js').verifyAssetHashesInBrowser>> | null,
 *   packageId: string,
 *   fileCount: number
 * }} state
 */
export function renderAssetHashPanel(container, state) {
  const { expanded, loading, result, packageId, fileCount } = state;

  let badgeHtml = `<span class="status-pill is-neutral"><span>${escapeHtml(fileCount)}개 파일 · 클릭 시 브라우저 SHA-256 실시간 계산</span></span>`;
  if (loading) {
    badgeHtml = `<span class="status-pill is-neutral"><span>SHA-256 계산 중...</span></span>`;
  } else if (result) {
    badgeHtml = result.allMatch
      ? `<span class="status-pill is-fresh" data-testid="hash-verify-badge">${renderStatusIconSvg('fresh')}<span>${escapeHtml(result.matched)} / ${escapeHtml(result.total)} SHA-256 일치 PASS</span></span>`
      : `<span class="status-pill is-stale" data-testid="hash-verify-badge">${renderStatusIconSvg('schema_error')}<span>${escapeHtml(result.matched)} / ${escapeHtml(result.total)} 불일치</span></span>`;
  }

  let bodyHtml = '';
  if (expanded) {
    const rowsHtml = !result
      ? `<tr><td colspan="4" class="empty-cell">검증 중입니다...</td></tr>`
      : result.items
          .map(
            (item) => `
          <tr>
            <td><code class="mono-sm">${escapeHtml(item.path)}</code></td>
            <td class="num-cell">${escapeHtml(item.actualBytes)} B</td>
            <td><code class="mono-sm break-all">${escapeHtml(item.actualSha256)}</code></td>
            <td class="nowrap-cell"><span class="status-pill ${item.match ? 'is-fresh' : 'is-stale'}">${item.match ? 'PASS' : 'FAIL'}</span></td>
          </tr>
        `
          )
          .join('');

    bodyHtml = `
      <div id="asset-hash-body" class="asset-hash-body">
        <div class="table-wrap">
          <table class="pixel-table" data-testid="asset-hash-table">
            <thead>
              <tr>
                <th>고정 자산 경로</th>
                <th>크기</th>
                <th>브라우저 실측 SHA-256</th>
                <th>판정</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="section-head">
      <div class="section-title-wrap">
        <span class="pixel-marker" aria-hidden="true"></span>
        <h2>고정 자산 SHA-256 무결성 검증 (카드 3 첫 행동)</h2>
      </div>
      <div class="header-actions">
        ${badgeHtml}
        <button
          type="button"
          id="btn-verify-hashes"
          class="btn-pixel-outline"
          aria-expanded="${String(expanded)}"
          aria-controls="asset-hash-body"
        >
          ${expanded ? 'SHA-256 검증표 닫기' : `${escapeHtml(fileCount)}개 파일 SHA-256 실시간 검증 펼치기`}
        </button>
      </div>
    </div>
    <p class="asset-desc">패키지 ID: <code>${escapeHtml(packageId)}</code> — ZIP 원본 17개 파일의 바이트 크기와 SHA-256 해시를 브라우저 <code>Web Crypto API</code>로 직접 대조합니다.</p>
    ${bodyHtml}
  `;
}
