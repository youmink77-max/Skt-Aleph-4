/**
 * @fileoverview T04 고정 자산(9종 결정론 fixture) 로드 및 격리된 Replay 상태 제어기.
 */

import { clone, resetEvaluationState, runFixture } from './engine.js';

export const FIXTURE_IDS = Object.freeze([
  'T04-NORMAL-D1-A',
  'T04-NORMAL-D1-B',
  'T04-NORMAL-D2',
  'T04-TIMEOUT',
  'T04-AUTH-401',
  'T04-RATE-429',
  'T04-OFFLINE',
  'T04-SCHEMA-BREAK',
  'T04-RECOVER-D2'
]);

export const REPLAY_SEQUENCES = Object.freeze({
  success: ['T04-NORMAL-D1-A', 'T04-NORMAL-D1-B', 'T04-NORMAL-D2'],
  failure_baseline: ['T04-NORMAL-D1-A', 'T04-NORMAL-D1-B'],
  recovery_c19: ['T04-NORMAL-D1-A', 'T04-NORMAL-D1-B', 'T04-TIMEOUT', 'T04-RECOVER-D2']
});

/**
 * assets/t04-public-v1 폴더에서 매니페스트, 계약, 9개 fixture JSON을 읽어옵니다.
 * @param {string} [basePath='./assets/t04-public-v1']
 * @param {typeof fetch} [fetchImpl=globalThis.fetch]
 */
export async function loadPublicAssets(basePath = './assets/t04-public-v1', fetchImpl = globalThis.fetch) {
  const fetchJson = async (rel) => {
    const res = await fetchImpl(`${basePath}/${rel}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`고정 자산 로드 실패: ${rel} (${res.status})`);
    }
    return res.json();
  };

  const [publicContract, assetManifest, fixtureManifest] = await Promise.all([
    fetchJson('public-contract.json'),
    fetchJson('asset-manifest.json'),
    fetchJson('fixture-manifest.json')
  ]);

  const fixtureEntries = await Promise.all(
    fixtureManifest.fixtures.map(async (item) => {
      const data = await fetchJson(`fixtures/${item.file}`);
      return [item.fixture_id, data];
    })
  );

  return {
    publicContract,
    assetManifest,
    fixtureManifest,
    fixturesById: Object.fromEntries(fixtureEntries)
  };
}

/**
 * 합성 평가 상태(계층 C)만 격리 관리하는 컨트롤러를 생성합니다.
 * @param {Record<string, any>} fixturesById
 */
export function createReplayController(fixturesById) {
  let state = resetEvaluationState();
  let history = [];

  function reset() {
    state = resetEvaluationState();
    history = [];
    return getSnapshot();
  }

  function runById(fixtureId) {
    const fixture = fixturesById[fixtureId];
    if (!fixture) {
      throw new Error(`알 수 없는 fixture ID: ${fixtureId}`);
    }
    state = runFixture(state, fixture);
    history.push({
      sequence: state.sequence,
      fixture_id: fixture.fixture_id,
      freshness: state.status?.freshness || null,
      error_code: state.status?.error_code || null,
      row_count: state.daily_readings.length,
      stored_value: state.current_reading?.normalized_value ?? null,
      delta: state.last_delta
    });
    return getSnapshot();
  }

  function runSequence(sequenceIds) {
    reset();
    for (const id of sequenceIds) {
      runById(id);
    }
    return getSnapshot();
  }

  function retryRecovery() {
    return runById('T04-RECOVER-D2');
  }

  function getSnapshot() {
    return {
      state: clone(state),
      history: clone(history)
    };
  }

  return {
    reset,
    runById,
    runSequence,
    retryRecovery,
    getSnapshot
  };
}
