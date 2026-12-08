import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  applySuccessfulReading,
  comparisonFor,
  kstDate,
  resetEvaluationState,
  runFixture,
  validateNormalizedReading,
  validateStatus
} from '../src/core/engine.js';
import { normalizeOpenMeteoTime, parseOpenMeteoResponse } from '../src/core/liveAdapter.js';
import { createReplayController } from '../src/core/replayAdapter.js';
import {
  readT02LocalSave,
  T02_ACHIEVEMENTS,
  T02_HEROES,
  T02_RELICS,
  T02_STORAGE_KEY
} from '../src/core/t02Bridge.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'assets', 't04-public-v1');

function loadFixturesSync() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ASSETS_DIR, 'fixture-manifest.json'), 'utf8')
  );
  const byId = {};
  for (const item of manifest.fixtures) {
    byId[item.fixture_id] = JSON.parse(
      fs.readFileSync(path.join(ASSETS_DIR, 'fixtures', item.file), 'utf8')
    );
  }
  return byId;
}

test('고정 자산 17개 파일의 바이트 크기와 SHA-256 해시가 asset-manifest.json과 모두 일치한다', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ASSETS_DIR, 'asset-manifest.json'), 'utf8')
  );
  assert.equal(manifest.files.length, 17);
  for (const entry of manifest.files) {
    const buf = fs.readFileSync(path.join(ASSETS_DIR, entry.path));
    assert.equal(buf.length, entry.bytes, `${entry.path} bytes mismatch`);
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    assert.equal(hash, entry.sha256, `${entry.path} sha256 mismatch`);
  }
});

test('정상 시퀀스 D1-A -> D1-B -> D2가 같은 날짜 갱신과 다음 날짜 추가 및 전일 대비 +15를 충족한다', () => {
  const fixtures = loadFixturesSync();
  const ctrl = createReplayController(fixtures);

  const afterA = ctrl.runById('T04-NORMAL-D1-A').state;
  assert.equal(afterA.daily_readings.length, 1);
  assert.equal(afterA.current_reading.normalized_value, 100);
  assert.equal(afterA.status.freshness, 'fresh');
  assert.equal(afterA.status.error_code, 'none');
  const firstId = afterA.daily_readings[0].record_id;

  const afterB = ctrl.runById('T04-NORMAL-D1-B').state;
  assert.equal(afterB.daily_readings.length, 1);
  assert.equal(afterB.daily_readings[0].record_id, firstId);
  assert.equal(afterB.daily_readings[0].first_fetched_at, '2026-08-24T00:00:00.000Z');
  assert.equal(afterB.daily_readings[0].last_fetched_at, '2026-08-24T09:00:00.000Z');
  assert.equal(afterB.current_reading.normalized_value, 105);
  assert.equal(afterB.current_reading.source_time, null);

  const afterD2 = ctrl.runById('T04-NORMAL-D2').state;
  assert.equal(afterD2.daily_readings.length, 2);
  assert.equal(afterD2.daily_readings[1].record_date, '2026-08-25');
  assert.equal(afterD2.current_reading.normalized_value, 120);
  assert.equal(afterD2.last_delta, 15);
  assert.equal(afterD2.last_comparison.direction, 'increase');
});

test('실패 5종 fixture 각각이 별도 error_code와 stale 상태를 기록하고 마지막 정상값 105를 보존한다', () => {
  const fixtures = loadFixturesSync();
  const failures = [
    ['T04-TIMEOUT', 'timeout'],
    ['T04-AUTH-401', 'auth'],
    ['T04-RATE-429', 'rate_limit'],
    ['T04-OFFLINE', 'offline'],
    ['T04-SCHEMA-BREAK', 'schema_error']
  ];

  for (const [fixtureId, expectedError] of failures) {
    const ctrl = createReplayController(fixtures);
    ctrl.runSequence(['T04-NORMAL-D1-A', 'T04-NORMAL-D1-B']);
    const afterFail = ctrl.runById(fixtureId).state;

    assert.equal(validateStatus(afterFail.status), true);
    assert.equal(afterFail.status.freshness, 'stale');
    assert.equal(afterFail.status.error_code, expectedError);
    assert.equal(afterFail.daily_readings.length, 1);
    assert.equal(afterFail.daily_readings[0].normalized_value, 105);
    assert.equal(afterFail.current_reading.normalized_value, 105);

    if (fixtureId === 'T04-RATE-429') {
      assert.equal(afterFail.last_run.retry_after_seconds, 60);
    }
  }
});

test('T04-SCHEMA-BREAK 문자열 "105"는 Number() 자동 형변환 없이 schema_error로 거부된다', () => {
  const fixtures = loadFixturesSync();
  assert.throws(() => validateNormalizedReading(fixtures['T04-SCHEMA-BREAK'].payload));

  let state = resetEvaluationState();
  state = runFixture(state, fixtures['T04-NORMAL-D1-A']);
  state = runFixture(state, fixtures['T04-SCHEMA-BREAK']);
  assert.equal(state.status.freshness, 'stale');
  assert.equal(state.status.error_code, 'schema_error');
  assert.equal(state.current_reading.normalized_value, 100);
});

test('T04-C19 복구 시퀀스: TIMEOUT 뒤 RECOVER-D2 실행 시 fresh/none 및 2026-08-25 행 1건이 추가된다', () => {
  const fixtures = loadFixturesSync();
  const ctrl = createReplayController(fixtures);
  ctrl.runSequence(['T04-NORMAL-D1-A', 'T04-NORMAL-D1-B', 'T04-TIMEOUT']);

  const beforeRetry = ctrl.getSnapshot().state;
  assert.equal(beforeRetry.status.freshness, 'stale');
  assert.equal(beforeRetry.status.error_code, 'timeout');
  assert.equal(beforeRetry.daily_readings.length, 1);
  assert.equal(beforeRetry.current_reading.normalized_value, 105);

  const afterRetry = ctrl.retryRecovery().state;
  assert.equal(afterRetry.status.freshness, 'fresh');
  assert.equal(afterRetry.status.error_code, 'none');
  assert.equal(afterRetry.daily_readings.length, 2);
  assert.equal(afterRetry.daily_readings[1].record_date, '2026-08-25');
  assert.equal(afterRetry.daily_readings[1].normalized_value, 120);
  assert.equal(afterRetry.last_delta, 15);
});

test('Mock Clock: 같은 KST 날짜 3회 실행은 1건 유지, 다음 KST 날짜 1회 실행은 2건 추가 및 UTC 자정 경계를 정확히 구분한다', () => {
  let state = resetEvaluationState();
  const makeReading = (fetchedAtIso, value) => ({
    signal_id: 'seoul-temperature-2m',
    normalized_value: value,
    unit: '°C',
    source_name: 'Open-Meteo 서울 기상 API',
    source_url: 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978',
    source_time: fetchedAtIso,
    fetched_at: fetchedAtIso,
    record_timezone: 'Asia/Seoul',
    record_date: kstDate(fetchedAtIso)
  });

  // 같은 KST 날짜(2026-12-06) 3회 실행 (KST 00:05, 12:00, 23:59)
  state = applySuccessfulReading(state, makeReading('2026-12-05T15:05:00.000Z', 4.2), {}, 'live');
  state = applySuccessfulReading(state, makeReading('2026-12-06T03:00:00.000Z', 9.8), {}, 'live');
  state = applySuccessfulReading(state, makeReading('2026-12-06T14:59:00.000Z', 6.1), {}, 'live');
  assert.equal(state.daily_readings.length, 1);
  assert.equal(state.daily_readings[0].record_date, '2026-12-06');
  assert.equal(state.daily_readings[0].normalized_value, 6.1);

  // 다음 KST 날짜(2026-12-07 00:01 KST = 2026-12-06T15:01:00.000Z)
  state = applySuccessfulReading(state, makeReading('2026-12-06T15:01:00.000Z', 3.4), {}, 'live');
  assert.equal(state.daily_readings.length, 2);
  assert.equal(state.daily_readings[1].record_date, '2026-12-07');

  const cmp = comparisonFor(state.daily_readings, state.daily_readings[1]);
  assert.equal(cmp.state, 'comparable');
  assert.equal(cmp.signed_delta, -2.7);
  assert.equal(cmp.direction, 'decrease');
});

test('Open-Meteo 파서가 분 단위 시각을 RFC 3339(+09:00)로 정규화하고 잘못된 타입을 거부한다', () => {
  assert.equal(normalizeOpenMeteoTime('2026-12-06T19:15', 32400), '2026-12-06T19:15:00+09:00');

  const parsed = parseOpenMeteoResponse(
    {
      utc_offset_seconds: 32400,
      current_units: { temperature_2m: '°C' },
      current: {
        time: '2026-12-06T19:15',
        interval: 900,
        temperature_2m: 10.4,
        relative_humidity_2m: 84,
        weather_code: 3,
        wind_speed_10m: 11.7
      }
    },
    '2026-12-06T10:26:00.000Z'
  );
  assert.equal(parsed.reading.normalized_value, 10.4);
  assert.equal(parsed.reading.source_time, '2026-12-06T19:15:00+09:00');
  assert.equal(parsed.reading.record_date, '2026-12-06');

  assert.throws(() =>
    parseOpenMeteoResponse(
      {
        utc_offset_seconds: 32400,
        current_units: { temperature_2m: '°C' },
        current: { time: '2026-12-06T19:15', temperature_2m: '10.4' }
      },
      '2026-12-06T10:26:00.000Z'
    )
  );
});

test('T02 연계 브리지는 빈 저장소·유효 세이브·손상 JSON을 읽기 전용으로 안전 처리하고 T02 카탈로그 규격을 유지한다', () => {
  assert.equal(T02_HEROES.length, 5);
  assert.equal(T02_ACHIEVEMENTS.length, 6);
  assert.equal(T02_RELICS.length, 12);

  const emptyRes = readT02LocalSave({ getItem: () => null });
  assert.equal(emptyRes.status, 'empty');
  assert.equal(emptyRes.data.bestScore, 0);

  let writeAttempted = false;
  const validSave = {
    schemaVersion: 3,
    bestScore: 10185,
    totalRuns: 5,
    totalClears: 3,
    lastOutcome: '성공 (VICTORY)',
    selectedHeroId: 'otter',
    clearedHeroes: ['otter', 'cat', 'invalidHero'],
    achievements: ['bossPhase2Clear'],
    runHistory: [
      { outcome: '성공', heroName: '조개기사 수달', score: 10185, stageReached: 5, turns: 31, elapsedSec: 18 }
    ]
  };
  const loadedRes = readT02LocalSave({
    getItem: (k) => (k === T02_STORAGE_KEY ? JSON.stringify(validSave) : null),
    setItem: () => {
      writeAttempted = true;
    }
  });
  assert.equal(writeAttempted, false);
  assert.equal(loadedRes.status, 'loaded');
  assert.equal(loadedRes.data.bestScore, 10185);
  assert.deepEqual(loadedRes.data.clearedHeroes, ['otter', 'cat']);
  assert.equal(loadedRes.data.runHistory.length, 1);

  const corruptRes = readT02LocalSave({ getItem: () => '{{{broken-json' });
  assert.equal(corruptRes.status, 'corrupted');
  assert.equal(corruptRes.data.bestScore, 0);
});
