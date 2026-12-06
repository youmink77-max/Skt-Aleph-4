/**
 * @fileoverview ALEPH T04 공통 순수 상태·정규화·검증 엔진 (ESM).
 * Live adapter와 Replay adapter가 동일한 정규화 검증 및 일별 Upsert·비교 규칙을 공유합니다.
 */

export const NORMALIZED_KEYS = Object.freeze([
  'signal_id',
  'normalized_value',
  'unit',
  'source_name',
  'source_url',
  'source_time',
  'fetched_at',
  'record_timezone',
  'record_date'
]);

export const ERROR_CODES = Object.freeze([
  'timeout',
  'auth',
  'rate_limit',
  'offline',
  'schema_error'
]);

export const ERROR_GUIDANCE = Object.freeze({
  timeout: {
    code: 'timeout',
    badgeKo: 'STALE · 응답 지연 (timeout)',
    titleKo: '외부 응답 지연',
    causeKo: '외부 데이터 원천이 제한 시간 내에 응답하지 않았습니다.',
    actionKo: '잠시 후 [다시 시도] 버튼을 눌러 외부 원천 응답 복구 여부를 확인하세요.'
  },
  auth: {
    code: 'auth',
    badgeKo: 'STALE · 외부 원천 거절 (auth)',
    titleKo: '외부 원천 401/403 거절',
    causeKo: '외부 데이터 원천이 요청을 401/403으로 거절했습니다. (본 대시보드 로그인이 아님)',
    actionKo: '외부 API 접근 권한·허용 도메인·서버 측 키 상태를 점검한 뒤 [다시 시도]하세요.'
  },
  rate_limit: {
    code: 'rate_limit',
    badgeKo: 'STALE · 호출 제한 (rate_limit)',
    titleKo: '외부 원천 호출 제한 (429)',
    causeKo: '외부 데이터 원천의 단위 시간당 호출 한도를 초과했습니다.',
    actionKo: '안내된 대기 시간(Retry-After) 이후 불필요한 연타를 멈추고 [다시 시도]하세요.'
  },
  offline: {
    code: 'offline',
    badgeKo: 'STALE · 오프라인 (offline)',
    titleKo: '네트워크 연결 중단',
    causeKo: '기기 또는 브라우저가 오프라인 상태여서 외부 데이터 원천에 닿지 못했습니다.',
    actionKo: '네트워크 연결이 복구된 것을 확인한 뒤 [다시 시도]하세요.'
  },
  schema_error: {
    code: 'schema_error',
    badgeKo: 'STALE · 형식 변경 (schema_error)',
    titleKo: '응답 형식(스키마) 불일치',
    causeKo: 'HTTP 응답을 받았으나 필수 필드의 타입(예: 숫자형 값) 또는 구조가 규격과 다릅니다.',
    actionKo: '원자료 응답 구조 변경 여부를 확인하고 어댑터 파서를 점검한 뒤 [다시 시도]하세요.'
  }
});

/**
 * 깊은 복사(JSON-safe 데이터 전용).
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * 부동소수점 오차 방지를 위한 반올림 (소수점 3자리).
 * @param {number} num
 * @returns {number}
 */
export function roundMetric(num) {
  return Math.round(num * 1000) / 1000;
}

/**
 * ISO-8601 시각 문자열을 Asia/Seoul 기준 YYYY-MM-DD 날짜 문자열로 변환합니다.
 * @param {string} isoString
 * @returns {string}
 */
export function kstDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('fetched_at must be a valid ISO-8601 date-time');
  }
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

/**
 * ISO-8601 시각을 Asia/Seoul 기준 읽기 쉬운 문자열로 포맷합니다.
 * @param {string | null} isoString
 * @returns {string}
 */
export function formatKstDisplay(isoString) {
  if (isoString === null || isoString === undefined) {
    return '출처 시각 미제공 (null)';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return String(isoString);
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hour = byType.hour === '24' ? '00' : byType.hour;
  return `${byType.year}-${byType.month}-${byType.day} ${hour}:${byType.minute}:${byType.second} KST`;
}

/**
 * normalized-reading.schema.json 계약을 엄격히 검증합니다.
 * 주의: normalized_value 문자열("105" 등)을 Number()로 암묵 형변환하지 않습니다.
 * @param {Record<string, unknown>} reading
 * @returns {boolean}
 */
export function validateNormalizedReading(reading) {
  if (!reading || typeof reading !== 'object' || Array.isArray(reading)) {
    throw new TypeError('normalized reading must be an object');
  }

  const actualKeys = Object.keys(reading).sort();
  const expectedKeys = [...NORMALIZED_KEYS].sort();
  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new TypeError(`normalized reading keys must be exactly: ${NORMALIZED_KEYS.join(', ')}`);
  }

  if (
    typeof reading.signal_id !== 'string' ||
    !/^[a-z0-9][a-z0-9._-]*$/.test(reading.signal_id) ||
    reading.signal_id.length > 100
  ) {
    throw new TypeError('signal_id is invalid');
  }

  if (typeof reading.normalized_value !== 'number' || !Number.isFinite(reading.normalized_value)) {
    throw new TypeError('normalized_value must be a finite number');
  }

  if (typeof reading.unit !== 'string' || reading.unit.trim() === '' || reading.unit.length > 24) {
    throw new TypeError('unit must be a 1..24 char non-empty string');
  }

  if (
    typeof reading.source_name !== 'string' ||
    reading.source_name.trim() === '' ||
    reading.source_name.length > 120
  ) {
    throw new TypeError('source_name must be a 1..120 char non-empty string');
  }

  let sourceUrl;
  try {
    sourceUrl = new URL(String(reading.source_url));
  } catch {
    throw new TypeError('source_url must be an absolute URL');
  }
  if (sourceUrl.protocol !== 'https:') {
    throw new TypeError('source_url must use HTTPS');
  }

  if (
    reading.source_time !== null &&
    (typeof reading.source_time !== 'string' || Number.isNaN(new Date(reading.source_time).getTime()))
  ) {
    throw new TypeError('source_time must be a valid date-time or null');
  }

  if (
    typeof reading.fetched_at !== 'string' ||
    Number.isNaN(new Date(reading.fetched_at).getTime())
  ) {
    throw new TypeError('fetched_at must be a valid date-time');
  }

  if (reading.record_timezone !== 'Asia/Seoul') {
    throw new TypeError('record_timezone must be Asia/Seoul');
  }

  if (
    typeof reading.record_date !== 'string' ||
    !/^\d{4}-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/.test(reading.record_date) ||
    reading.record_date !== kstDate(reading.fetched_at)
  ) {
    throw new TypeError('record_date must be the Asia/Seoul date derived from fetched_at');
  }

  return true;
}

/**
 * reading-status.schema.json 계약을 검증합니다.
 * @param {unknown} status
 * @returns {boolean}
 */
export function validateStatus(status) {
  if (!status || typeof status !== 'object' || Array.isArray(status)) return false;
  if (status.freshness === 'fresh') return status.error_code === 'none';
  if (status.freshness === 'stale') return ERROR_CODES.includes(status.error_code);
  return false;
}

/**
 * 빈 평가/운영 상태 객체를 생성합니다.
 * @returns {Record<string, any>}
 */
export function resetEvaluationState() {
  return {
    schema_version: 'aleph-t04-evaluation-state-v1',
    daily_readings: [],
    current_reading: null,
    status: null,
    last_delta: null,
    last_comparison: {
      state: 'insufficient',
      direction: null,
      magnitude: null,
      signed_delta: null,
      unit: null,
      previous_date: null,
      current_date: null,
      previous_value: null,
      current_value: null
    },
    last_run: null,
    sequence: 0
  };
}

/**
 * 일별 고유 record_id를 생성합니다.
 * @param {{ signal_id: string, record_date: string }} reading
 * @param {string} [prefix='demo']
 * @returns {string}
 */
export function recordIdFor(reading, prefix = 'demo') {
  return `${prefix}-${reading.signal_id}-${reading.record_date}`;
}

/**
 * 일별 행 배열에서 현재 행 직전 날짜의 행을 찾아 전일 대비 변화값을 계산합니다.
 * @param {Array<Record<string, any>>} rows
 * @param {Record<string, any>} current
 */
export function comparisonFor(rows, current) {
  if (!current) {
    return {
      state: 'insufficient',
      direction: null,
      magnitude: null,
      signed_delta: null,
      unit: null,
      previous_date: null,
      current_date: null,
      previous_value: null,
      current_value: null
    };
  }

  const previous = rows
    .filter((row) => row.signal_id === current.signal_id && row.record_date < current.record_date)
    .sort((left, right) => right.record_date.localeCompare(left.record_date))[0];

  if (!previous) {
    return {
      state: 'insufficient',
      direction: null,
      magnitude: null,
      signed_delta: null,
      unit: null,
      previous_date: null,
      current_date: current.record_date,
      previous_value: null,
      current_value: current.normalized_value
    };
  }

  if (previous.unit !== current.unit) {
    return {
      state: 'unit_mismatch',
      direction: null,
      magnitude: null,
      signed_delta: null,
      unit: null,
      previous_date: previous.record_date,
      current_date: current.record_date,
      previous_value: previous.normalized_value,
      current_value: current.normalized_value
    };
  }

  const signed = roundMetric(current.normalized_value - previous.normalized_value);
  return {
    state: 'comparable',
    direction: signed > 0 ? 'increase' : signed < 0 ? 'decrease' : 'unchanged',
    magnitude: roundMetric(Math.abs(signed)),
    signed_delta: signed,
    unit: current.unit,
    previous_date: previous.record_date,
    current_date: current.record_date,
    previous_value: previous.normalized_value,
    current_value: current.normalized_value
  };
}

/**
 * 성공한 정규화 값을 (signal_id, record_date) 복합키 기준으로 원자적으로 Upsert합니다.
 * @param {Record<string, any>} inputState
 * @param {Record<string, any>} reading
 * @param {Record<string, any>} [runMeta={}]
 * @param {string} [idPrefix='demo']
 * @returns {Record<string, any>}
 */
export function applySuccessfulReading(inputState, reading, runMeta = {}, idPrefix = 'demo') {
  validateNormalizedReading(reading);
  const state = clone(inputState);
  const existingIndex = state.daily_readings.findIndex(
    (row) => row.signal_id === reading.signal_id && row.record_date === reading.record_date
  );
  const existing = existingIndex >= 0 ? state.daily_readings[existingIndex] : null;
  const row = {
    record_id: existing ? existing.record_id : recordIdFor(reading, idPrefix),
    signal_id: reading.signal_id,
    record_date: reading.record_date,
    normalized_value: reading.normalized_value,
    unit: reading.unit,
    first_fetched_at: existing ? existing.first_fetched_at : reading.fetched_at,
    last_fetched_at: reading.fetched_at,
    reading: clone(reading)
  };

  if (runMeta.weather_meta) {
    row.weather_meta = clone(runMeta.weather_meta);
  } else if (existing?.weather_meta) {
    row.weather_meta = clone(existing.weather_meta);
  }

  if (runMeta.raw_response !== undefined) {
    row.raw_response = clone(runMeta.raw_response);
  } else if (existing?.raw_response !== undefined) {
    row.raw_response = clone(existing.raw_response);
  }

  if (existingIndex >= 0) {
    state.daily_readings[existingIndex] = row;
  } else {
    state.daily_readings.push(row);
  }
  state.daily_readings.sort((left, right) => left.record_date.localeCompare(right.record_date));

  state.current_reading = clone(reading);
  state.status = { freshness: 'fresh', error_code: 'none' };
  state.last_comparison = comparisonFor(state.daily_readings, row);
  state.last_delta = state.last_comparison.magnitude;
  state.sequence += 1;
  state.last_run = {
    fixture_id: runMeta.fixture_id || null,
    virtual_now: runMeta.virtual_now || reading.fetched_at,
    outcome: 'success',
    error_code: 'none',
    retry_after_seconds: null
  };
  return state;
}

/**
 * 실패 시 마지막 정상값과 일별 기록을 지우지 않고 stale + error_code 상태만 갱신합니다.
 * @param {Record<string, any>} inputState
 * @param {string} errorCode
 * @param {Record<string, any>} [runMeta={}]
 * @returns {Record<string, any>}
 */
export function applyError(inputState, errorCode, runMeta = {}) {
  if (!ERROR_CODES.includes(errorCode)) {
    throw new TypeError(`unsupported error code: ${errorCode}`);
  }
  const state = clone(inputState);
  state.status = { freshness: 'stale', error_code: errorCode };
  state.sequence += 1;
  state.last_run = {
    fixture_id: runMeta.fixture_id || null,
    virtual_now: runMeta.virtual_now || null,
    outcome: 'error',
    error_code: errorCode,
    retry_after_seconds: runMeta.retry_after_seconds ?? null
  };
  return state;
}

/**
 * 고정 자산 fixture 1건을 상태 전이 엔진으로 실행합니다.
 * @param {Record<string, any>} inputState
 * @param {Record<string, any>} fixture
 * @returns {Record<string, any>}
 */
export function runFixture(inputState, fixture) {
  const headers = fixture?.transport?.headers || {};
  const meta = {
    fixture_id: fixture.fixture_id,
    virtual_now: fixture.virtual_now,
    retry_after_seconds: headers['retry-after'] ? Number(headers['retry-after']) : null
  };

  if (fixture.transport.mode === 'timeout') {
    return applyError(inputState, 'timeout', meta);
  }
  if (fixture.transport.mode === 'offline') {
    return applyError(inputState, 'offline', meta);
  }
  if (fixture.transport.status === 401 || fixture.transport.status === 403) {
    return applyError(inputState, 'auth', meta);
  }
  if (fixture.transport.status === 429) {
    return applyError(inputState, 'rate_limit', meta);
  }
  if (fixture.transport.status >= 200 && fixture.transport.status < 300) {
    try {
      return applySuccessfulReading(inputState, fixture.payload, meta, 'demo');
    } catch {
      return applyError(inputState, 'schema_error', meta);
    }
  }
  return applyError(inputState, 'schema_error', meta);
}

/**
 * 오류 유형 + Retry-After 메타데이터를 합쳐 화면 안내 객체로 반환합니다.
 * @param {string} errorCode
 * @param {number | null} [retryAfterSeconds=null]
 */
export function getErrorGuidance(errorCode, retryAfterSeconds = null) {
  const base = ERROR_GUIDANCE[errorCode];
  if (!base) {
    return ERROR_GUIDANCE.schema_error;
  }
  if (errorCode === 'rate_limit' && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return {
      ...base,
      causeKo: `외부 데이터 원천의 호출 한도를 초과했습니다 (Retry-After: ${retryAfterSeconds}초 수신).`,
      actionKo: `안내된 ${retryAfterSeconds}초 대기 이후 불필요한 연타를 멈추고 [다시 시도]를 누르세요.`
    };
  }
  return base;
}

/**
 * 비교 객체로부터 사람이 읽을 수 있는 전일 대비 변화 문구를 생성합니다.
 * @param {ReturnType<typeof comparisonFor>} comparison
 * @returns {string}
 */
export function formatDeltaText(comparison) {
  if (!comparison || comparison.state !== 'comparable') {
    return '비교 대기 (2일차 필요)';
  }
  const signed = comparison.signed_delta;
  const prefix = signed > 0 ? '+' : '';
  return `${prefix}${signed} ${comparison.unit}`;
}
