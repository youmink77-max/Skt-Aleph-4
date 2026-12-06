/**
 * @fileoverview Open-Meteo 서울 실시간 기온 공개 API 어댑터.
 * API 키 없이 HTTPS GET 호출을 수행하며, 응답 시각을 RFC 3339 형식으로 보정한 뒤
 * 공통 engine.js의 엄격 스키마 검증기(형변환 금지)를 통과시킵니다.
 */

import { validateNormalizedReading, kstDate } from './engine.js';

export const OPEN_METEO_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul';

export const LIVE_SIGNAL_ID = 'seoul-temperature-2m';
export const LIVE_SOURCE_NAME = 'Open-Meteo 서울 기상 API';

/**
 * Open-Meteo `current.time` ("YYYY-MM-DDTHH:MM")과 `utc_offset_seconds`를
 * JSON Schema date-time(RFC 3339) 규격("YYYY-MM-DDTHH:MM:00+09:00")으로 정규화합니다.
 * @param {unknown} timeStr
 * @param {number} [utcOffsetSeconds=32400]
 * @returns {string | null}
 */
export function normalizeOpenMeteoTime(timeStr, utcOffsetSeconds = 32400) {
  if (timeStr === null || timeStr === undefined) {
    return null;
  }
  if (typeof timeStr !== 'string' || timeStr.trim() === '') {
    throw new TypeError('current.time must be a non-empty string or null');
  }

  const trimmed = timeStr.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const sign = utcOffsetSeconds >= 0 ? '+' : '-';
    const abs = Math.abs(Math.trunc(utcOffsetSeconds));
    const hours = String(Math.floor(abs / 3600)).padStart(2, '0');
    const mins = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
    return `${trimmed}:00${sign}${hours}:${mins}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    const sign = utcOffsetSeconds >= 0 ? '+' : '-';
    const abs = Math.abs(Math.trunc(utcOffsetSeconds));
    const hours = String(Math.floor(abs / 3600)).padStart(2, '0');
    const mins = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
    return `${trimmed}${sign}${hours}:${mins}`;
  }

  if (Number.isNaN(new Date(trimmed).getTime())) {
    throw new TypeError(`invalid Open-Meteo time string: ${trimmed}`);
  }
  return trimmed;
}

/**
 * Open-Meteo JSON 원문 응답을 9개 키 정규화 레코드 + 기상 보조 메타로 변환합니다.
 * @param {any} raw
 * @param {string} fetchedAtIso
 * @param {string} [sourceUrl=OPEN_METEO_URL]
 */
export function parseOpenMeteoResponse(raw, fetchedAtIso, sourceUrl = OPEN_METEO_URL) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('Open-Meteo response must be an object');
  }
  if (!raw.current || typeof raw.current !== 'object') {
    throw new TypeError('Open-Meteo response missing current object');
  }
  if (!raw.current_units || typeof raw.current_units !== 'object') {
    throw new TypeError('Open-Meteo response missing current_units object');
  }

  const offsetSeconds =
    typeof raw.utc_offset_seconds === 'number' && Number.isFinite(raw.utc_offset_seconds)
      ? raw.utc_offset_seconds
      : 32400;

  const sourceTime = normalizeOpenMeteoTime(raw.current.time ?? null, offsetSeconds);
  const reading = {
    signal_id: LIVE_SIGNAL_ID,
    normalized_value: raw.current.temperature_2m,
    unit: raw.current_units.temperature_2m,
    source_name: LIVE_SOURCE_NAME,
    source_url: sourceUrl,
    source_time: sourceTime,
    fetched_at: fetchedAtIso,
    record_timezone: 'Asia/Seoul',
    record_date: kstDate(fetchedAtIso)
  };

  validateNormalizedReading(reading);

  const weather_meta = {
    weather_code:
      typeof raw.current.weather_code === 'number' && Number.isFinite(raw.current.weather_code)
        ? raw.current.weather_code
        : null,
    relative_humidity_2m:
      typeof raw.current.relative_humidity_2m === 'number' &&
      Number.isFinite(raw.current.relative_humidity_2m)
        ? raw.current.relative_humidity_2m
        : null,
    wind_speed_10m:
      typeof raw.current.wind_speed_10m === 'number' && Number.isFinite(raw.current.wind_speed_10m)
        ? raw.current.wind_speed_10m
        : null,
    interval:
      typeof raw.current.interval === 'number' && Number.isFinite(raw.current.interval)
        ? raw.current.interval
        : null
  };

  return {
    reading,
    weather_meta,
    raw_response: raw
  };
}

/**
 * 실시간 Open-Meteo API를 호출해 성공/오류 결과를 반환합니다.
 * @param {{
 *   url?: string,
 *   timeoutMs?: number,
 *   fetchImpl?: typeof fetch,
 *   now?: () => string
 * }} [options={}]
 */
export async function fetchLiveOpenMeteo({
  url = OPEN_METEO_URL,
  timeoutMs = 8000,
  fetchImpl = globalThis.fetch,
  now = () => new Date().toISOString()
} = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error_code: 'offline',
      retry_after_seconds: null,
      detail: 'Browser reported navigator.onLine === false'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal
    });

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        error_code: 'auth',
        retry_after_seconds: null,
        detail: `HTTP ${response.status}`
      };
    }

    if (response.status === 429) {
      const retryHeader = response.headers?.get?.('retry-after');
      const retrySeconds = retryHeader ? Number(retryHeader) : null;
      return {
        ok: false,
        error_code: 'rate_limit',
        retry_after_seconds: Number.isFinite(retrySeconds) ? retrySeconds : null,
        detail: 'HTTP 429 Too Many Requests'
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        error_code: 'schema_error',
        retry_after_seconds: null,
        detail: `Unexpected HTTP ${response.status}`
      };
    }

    const raw = await response.json();
    const fetchedAtIso = now();
    const parsed = parseOpenMeteoResponse(raw, fetchedAtIso, url);

    return {
      ok: true,
      fetched_at: fetchedAtIso,
      ...parsed
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return {
        ok: false,
        error_code: 'timeout',
        retry_after_seconds: null,
        detail: `Timeout after ${timeoutMs}ms`
      };
    }
    if (err instanceof TypeError && !String(err.message || '').includes('must')) {
      return {
        ok: false,
        error_code: 'offline',
        retry_after_seconds: null,
        detail: err.message
      };
    }
    return {
      ok: false,
      error_code: 'schema_error',
      retry_after_seconds: null,
      detail: err?.message || 'Unknown parse error'
    };
  } finally {
    clearTimeout(timer);
  }
}
