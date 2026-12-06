/**
 * @fileoverview 무서버 3계층 상태 격리 관리 모듈.
 * 계층 A(정본 2일 스냅샷 data/live-daily-records.json)는 읽기 전용 보존,
 * 계층 B(브라우저 실시간 조회)는 별도 세션 상태, 계층 C(Replay)는 replayAdapter에서 독립 관리합니다.
 */

import {
  applyError,
  applySuccessfulReading,
  clone,
  comparisonFor,
  resetEvaluationState
} from './engine.js';

const PREFS_KEY = 't04_pixel_board_prefs_v1';

/**
 * 저장소의 정본 일별 기록 JSON(./data/live-daily-records.json)을 불러옵니다.
 * @param {string} [path='./data/live-daily-records.json']
 * @param {typeof fetch} [fetchImpl=globalThis.fetch]
 */
export async function loadPreservedDailyStore(
  path = './data/live-daily-records.json',
  fetchImpl = globalThis.fetch
) {
  try {
    const res = await fetchImpl(path, { cache: 'no-store' });
    if (!res.ok) {
      return createEmptyPreservedStore();
    }
    const parsed = await res.json();
    if (!parsed || !Array.isArray(parsed.daily_readings)) {
      return createEmptyPreservedStore();
    }
    const rows = [...parsed.daily_readings].sort((a, b) =>
      a.record_date.localeCompare(b.record_date)
    );
    const latestRow = rows[rows.length - 1] || null;
    const comparison = comparisonFor(rows, latestRow);
    return {
      schema_version: parsed.schema_version || 't04-live-daily-records-v1',
      signal_id: parsed.signal_id || 'seoul-temperature-2m',
      updated_at: parsed.updated_at || null,
      daily_readings: rows,
      latest_row: latestRow,
      comparison
    };
  } catch {
    return createEmptyPreservedStore();
  }
}

export function createEmptyPreservedStore() {
  return {
    schema_version: 't04-live-daily-records-v1',
    signal_id: 'seoul-temperature-2m',
    updated_at: null,
    daily_readings: [],
    latest_row: null,
    comparison: comparisonFor([], null)
  };
}

/**
 * 계층 B(브라우저 실시간 조회 상태)를 생성합니다.
 * 초기값은 계층 A의 최신 보존 기록을 채워 보여주며, 실시간 조회 결과는
 * 계층 A의 정본 2건 배열을 절대 변조하지 않습니다.
 * @param {ReturnType<typeof createEmptyPreservedStore>} preservedStore
 */
export function createLiveSessionStore(preservedStore) {
  let state = resetEvaluationState();
  let latestMeta = null;
  let latestRawResponse = null;
  let latestSourceMode = 'preserved';

  if (preservedStore.latest_row) {
    const latest = preservedStore.latest_row;
    state = applySuccessfulReading(
      state,
      latest.reading,
      {
        virtual_now: latest.reading.fetched_at,
        weather_meta: latest.weather_meta,
        raw_response: latest.raw_response
      },
      'live'
    );
    latestMeta = latest.weather_meta ? clone(latest.weather_meta) : null;
    latestRawResponse = latest.raw_response !== undefined ? clone(latest.raw_response) : null;
    // 정본 2건의 비교값을 우선 표시해 1일차/2일차 흐름을 유지
    state.daily_readings = clone(preservedStore.daily_readings);
    state.last_comparison = clone(preservedStore.comparison);
    state.last_delta = preservedStore.comparison.magnitude;
  }

  function applyLiveResult(result) {
    if (result.ok) {
      // 계층 B 자체의 현재 관측값만 갱신하고, 계층 A(preservedStore.daily_readings)는 건드리지 않음
      const next = applySuccessfulReading(
        resetEvaluationState(),
        result.reading,
        {
          virtual_now: result.fetched_at,
          weather_meta: result.weather_meta,
          raw_response: result.raw_response
        },
        'live'
      );
      state.current_reading = next.current_reading;
      state.status = next.status;
      state.sequence += 1;
      state.last_run = next.last_run;
      latestMeta = result.weather_meta ? clone(result.weather_meta) : null;
      latestRawResponse = result.raw_response !== undefined ? clone(result.raw_response) : null;
      latestSourceMode = 'live';
    } else {
      state = applyError(state, result.error_code, {
        retry_after_seconds: result.retry_after_seconds ?? null,
        virtual_now: new Date().toISOString()
      });
    }
    return getSnapshot();
  }

  function getSnapshot() {
    return {
      state: clone(state),
      latest_meta: latestMeta ? clone(latestMeta) : null,
      latest_raw_response: latestRawResponse ? clone(latestRawResponse) : null,
      source_mode: latestSourceMode,
      preserved: clone(preservedStore)
    };
  }

  return {
    applyLiveResult,
    getSnapshot
  };
}

/**
 * UI 접근성 선호 설정(모션 줄이기)을 localStorage에서 안전하게 읽습니다.
 */
export function loadUiPreferences() {
  const defaults = {
    reduceMotion:
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    recoveredFromCorruption: false
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.reduceMotion !== 'boolean') {
      throw new Error('corrupted prefs');
    }
    return { reduceMotion: parsed.reduceMotion, recoveredFromCorruption: false };
  } catch {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ reduceMotion: defaults.reduceMotion }));
    } catch {
      // ignore storage quota errors
    }
    return { ...defaults, recoveredFromCorruption: true };
  }
}

/**
 * UI 접근성 선호 설정을 저장합니다.
 * @param {{ reduceMotion: boolean }} prefs
 */
export function saveUiPreferences(prefs) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ reduceMotion: Boolean(prefs.reduceMotion) }));
    }
  } catch {
    // ignore storage errors
  }
}
