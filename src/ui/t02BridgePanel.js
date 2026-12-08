/**
 * @fileoverview 2번 과제(픽셀 크로니클 5×12) 게임 데이터 연계 화면 렌더러.
 */

import { formatKstDisplay } from '../core/engine.js';
import {
  T02_ACHIEVEMENTS,
  T02_BASE_HERO_IDS,
  T02_GAME_SPEC,
  T02_HEROES,
  T02_PUBLIC_URL,
  T02_RELICS,
  T02_STORAGE_KEY
} from '../core/t02Bridge.js';
import { escapeHtml } from './liveBoard.js';
import { renderStatusIconSvg } from './pixelArt.js';

/**
 * 2번 과제 연계 패널 전체를 렌더링합니다.
 * @param {HTMLElement} container
 * @param {{
 *   saveState: ReturnType<typeof import('../core/t02Bridge.js').readT02LocalSave>,
 *   probeState: { loading: boolean, result: Awaited<ReturnType<typeof import('../core/t02Bridge.js').probeT02PublicStatus>> | null }
 * }} model
 */
export function renderT02BridgePanel(container, { saveState, probeState }) {
  const { status, statusLabel, data } = saveState;
  const hiddenUnlocked = T02_BASE_HERO_IDS.every((id) => data.clearedHeroes.includes(id));

  const savePillClass =
    status === 'loaded' ? 'is-fresh' : status === 'corrupted' ? 'is-stale' : 'is-neutral';
  const saveIconCode = status === 'loaded' ? 'fresh' : status === 'corrupted' ? 'schema_error' : 'fresh';

  let probeHtml = `<span>미점검 — 버튼 클릭 시 <code>${escapeHtml(T02_PUBLIC_URL)}</code> 응답 상태를 확인합니다.</span>`;
  let probeClass = 'is-neutral';
  if (probeState.loading) {
    probeHtml = `<span>점검 중... (${escapeHtml(T02_PUBLIC_URL)})</span>`;
  } else if (probeState.result) {
    const r = probeState.result;
    probeClass = r.ok ? 'is-fresh' : 'is-stale';
    probeHtml = `${renderStatusIconSvg(r.ok ? 'fresh' : r.errorCode)}<span>${escapeHtml(r.message)} · 확인 시각: ${escapeHtml(formatKstDisplay(r.checkedAt))}</span>`;
  }

  const heroRowsHtml = T02_HEROES.map((hero) => {
    const isCleared = data.clearedHeroes.includes(hero.id);
    const isSelected = data.selectedHeroId === hero.id;
    const isLocked = hero.hidden && !hiddenUnlocked;
    const badgeHtml = isCleared
      ? `<span class="status-pill is-fresh">★ 정복</span>`
      : isLocked
        ? `<span class="status-pill is-neutral">히든 잠금</span>`
        : `<span class="status-pill is-neutral">도전 가능</span>`;

    return `
      <tr class="${isSelected ? 'is-selected-row' : ''}">
        <td>
          <strong>${escapeHtml(hero.name)}</strong>
          <div class="hero-sub-meta">${escapeHtml(hero.originTag)} · ${escapeHtml(hero.category)}</div>
        </td>
        <td class="num-cell">${escapeHtml(hero.maxHp)} / ${escapeHtml(hero.attackDmg)}</td>
        <td>
          <strong>${escapeHtml(hero.skillName)}</strong> (${escapeHtml(hero.skillDmg)})
          <div class="hero-sub-meta">오의: ${escapeHtml(hero.ultName)} (${escapeHtml(hero.ultDmg)})</div>
        </td>
        <td>${escapeHtml(hero.traitText)}</td>
        <td class="nowrap-cell">${badgeHtml}</td>
      </tr>
    `;
  }).join('');

  const historyHtml =
    data.runHistory.length === 0
      ? `<tr><td colspan="5" class="empty-cell">현재 브라우저에 저장된 T02 플레이 전적이 없습니다. 같은 도메인에서 T02 게임을 플레이하면 읽기 전용으로 반영됩니다.</td></tr>`
      : data.runHistory
          .map(
            (run, idx) => `
          <tr>
            <td class="num-cell">#${idx + 1}</td>
            <td><span class="status-pill ${run.outcome === '성공' ? 'is-fresh' : 'is-stale'}">${escapeHtml(run.outcome)}</span></td>
            <td>${escapeHtml(run.heroName)}</td>
            <td class="num-cell"><strong>${escapeHtml(run.score)}점</strong> (Stage ${escapeHtml(run.stageReached)})</td>
            <td class="num-cell">${escapeHtml(run.turns)}턴 · ${escapeHtml(run.elapsedSec)}초</td>
          </tr>
        `
          )
          .join('');

  const achHtml = T02_ACHIEVEMENTS.map((ach) => {
    const unlocked = data.achievements.includes(ach.id);
    return `
      <div class="t02-ach-card ${unlocked ? 'is-unlocked' : ''}">
        <div class="t02-ach-head">
          <strong>${escapeHtml(ach.label)}</strong>
          <span class="status-pill ${unlocked ? 'is-fresh' : 'is-neutral'}">${unlocked ? '달성' : '미달성'}</span>
        </div>
        <div class="hero-sub-meta">${escapeHtml(ach.desc)}</div>
      </div>
    `;
  }).join('');

  const relicChipsHtml = T02_RELICS.map(
    (r) => `<span class="meta-chip"><strong>${escapeHtml(r.name)}</strong> (${escapeHtml(r.badge)})</span>`
  ).join('');

  const tileRowsHtml = T02_GAME_SPEC.specialTiles
    .map(
      (t) => `<li><strong>${escapeHtml(t.name)}</strong>: ${escapeHtml(t.effect)}</li>`
    )
    .join('');

  container.innerHTML = `
    <article class="pixel-surface board-card">
      <div class="section-head">
        <div class="section-title-wrap">
          <span class="pixel-marker" aria-hidden="true"></span>
          <h2>2번 과제(픽셀 크로니클 5×12) 게임 데이터 연계</h2>
        </div>
        <div class="header-actions">
          <span class="status-pill ${savePillClass}" data-testid="t02-save-status">
            ${status !== 'empty' ? renderStatusIconSvg(saveIconCode) : ''}
            <span>${escapeHtml(statusLabel)}</span>
          </span>
          <button type="button" id="btn-t02-refresh" class="btn-pixel-outline">세이브 다시 읽기</button>
          <button type="button" id="btn-t02-probe" class="btn-pixel-outline" ${probeState.loading ? 'disabled' : ''}>
            ${probeState.loading ? '점검 중...' : 'T02 공개 배포 상태 점검'}
          </button>
          <a href="${escapeHtml(T02_PUBLIC_URL)}" target="_blank" rel="noopener noreferrer" class="btn-pixel-yellow">
            T02 게임 열기 ↗
          </a>
        </div>
      </div>

      <div class="t02-kpi-grid" aria-label="2번 과제 연동 요약 지표">
        <div class="t02-kpi-box">
          <span class="summary-label">최고 점수 (Best Score)</span>
          <strong class="t02-kpi-val" data-testid="t02-best-score">${escapeHtml(data.bestScore)}점</strong>
        </div>
        <div class="t02-kpi-box">
          <span class="summary-label">누적 플레이 / 완주</span>
          <strong class="t02-kpi-val" data-testid="t02-runs">${escapeHtml(data.totalRuns)}판 / ${escapeHtml(data.totalClears)}승</strong>
        </div>
        <div class="t02-kpi-box">
          <span class="summary-label">정복 영웅</span>
          <strong class="t02-kpi-val" data-testid="t02-cleared-count">${escapeHtml(data.clearedHeroes.length)} / ${T02_HEROES.length}종</strong>
        </div>
        <div class="t02-kpi-box">
          <span class="summary-label">달성 업적</span>
          <strong class="t02-kpi-val" data-testid="t02-ach-count">${escapeHtml(data.achievements.length)} / ${T02_ACHIEVEMENTS.length}종</strong>
        </div>
      </div>

      <div class="t02-probe-bar ${probeClass}" data-testid="t02-probe-status">
        ${probeHtml}
      </div>

      <p class="asset-desc">
        <strong>격리 및 개인정보 보호 원칙:</strong> 동일 도메인(<code>youmink77-max.github.io</code>) 브라우저 <code>localStorage(${escapeHtml(T02_STORAGE_KEY)})</code>만 클라이언트에서 읽기 전용으로 조회하며, 저장소·서버·T04 일별 보존 스냅샷(2건)에는 개인 기록을 섞거나 저장하지 않습니다.
      </p>
    </article>

    <div class="t02-two-col">
      <section class="col-stack">
        <article class="pixel-surface board-card">
          <div class="section-head">
            <div class="section-title-wrap">
              <span class="pixel-marker" aria-hidden="true"></span>
              <h2>T02 도트 영웅 5종 스탯 &amp; 정복 현황</h2>
            </div>
            <span class="count-pill">선택 영웅: ${escapeHtml(T02_HEROES.find((h) => h.id === data.selectedHeroId)?.name || '조개기사 수달')}</span>
          </div>

          <div class="table-wrap">
            <table class="pixel-table" data-testid="t02-heroes-table">
              <thead>
                <tr>
                  <th>영웅</th>
                  <th>HP / 공격</th>
                  <th>스킬 / 오의</th>
                  <th>전투 특성</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>${heroRowsHtml}</tbody>
            </table>
          </div>
        </article>

        <article class="pixel-surface board-card">
          <div class="section-head">
            <div class="section-title-wrap">
              <span class="pixel-marker" aria-hidden="true"></span>
              <h2>최근 플레이 전적 (최대 10판 · 브라우저 로컬)</h2>
            </div>
            <span class="count-pill">최근 결과: ${escapeHtml(data.lastOutcome)}</span>
          </div>

          <div class="table-wrap">
            <table class="pixel-table" data-testid="t02-history-table">
              <thead>
                <tr>
                  <th>순번</th>
                  <th>결과</th>
                  <th>영웅</th>
                  <th>점수 · 스테이지</th>
                  <th>턴 · 시간</th>
                </tr>
              </thead>
              <tbody>${historyHtml}</tbody>
            </table>
          </div>
        </article>
      </section>

      <aside class="col-stack">
        <article class="pixel-surface board-card">
          <div class="section-head">
            <div class="section-title-wrap">
              <span class="pixel-marker" aria-hidden="true"></span>
              <h2>T02 공개 밸런스 지표 &amp; 특수 타일</h2>
            </div>
            <span class="count-pill">enemyAtkMultiplier: ${escapeHtml(T02_GAME_SPEC.enemyAtkMultiplier)}x</span>
          </div>

          <div class="t02-spec-box">
            <div><strong>전장 규격:</strong> ${escapeHtml(T02_GAME_SPEC.board)} · ${escapeHtml(T02_GAME_SPEC.stages)}스테이지 (보스 2페이즈 각성)</div>
            <div>
              <strong>20회 밸런스 실측:</strong>
              ${escapeHtml(T02_GAME_SPEC.tuningBenchmark.before.multiplier)} (${escapeHtml(T02_GAME_SPEC.tuningBenchmark.before.record)}, 중앙값 ${escapeHtml(T02_GAME_SPEC.tuningBenchmark.before.medianScore)}점)
              → <strong>${escapeHtml(T02_GAME_SPEC.tuningBenchmark.after.multiplier)} (${escapeHtml(T02_GAME_SPEC.tuningBenchmark.after.record)}, 중앙값 ${escapeHtml(T02_GAME_SPEC.tuningBenchmark.after.medianScore)}점)</strong>
            </div>
            <ul class="t02-tile-list">${tileRowsHtml}</ul>
          </div>
        </article>

        <article class="pixel-surface board-card">
          <div class="section-head">
            <div class="section-title-wrap">
              <span class="pixel-marker" aria-hidden="true"></span>
              <h2>업적 6종 &amp; 유물 도감 12종</h2>
            </div>
          </div>

          <h3>업적 6종</h3>
          <div class="t02-badge-grid" data-testid="t02-achievements-grid">${achHtml}</div>

          <h3>유물 풀 12종 (Stage 1~4 돌파 3택 1)</h3>
          <div class="t02-relic-chips" data-testid="t02-relics-list">${relicChipsHtml}</div>
        </article>
      </aside>
    </div>
  `;
}
