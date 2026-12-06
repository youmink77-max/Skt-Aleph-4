/**
 * @fileoverview 실제 Open-Meteo 공개 데이터 원천을 호출해 data/live-daily-records.json에
 * Asia/Seoul 날짜 기준으로 원자적 Upsert하는 CLI 스크립트 (Day 1 & Day 2 수집용).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applySuccessfulReading,
  comparisonFor,
  resetEvaluationState
} from '../src/core/engine.js';
import { fetchLiveOpenMeteo } from '../src/core/liveAdapter.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_PATH = path.join(ROOT, 'data', 'live-daily-records.json');

async function main() {
  const result = await fetchLiveOpenMeteo({ timeoutMs: 10000 });
  if (!result.ok) {
    console.error(`실시간 Open-Meteo 조회 실패: [${result.error_code}] ${result.detail}`);
    process.exitCode = 1;
    return;
  }

  let state = resetEvaluationState();
  if (fs.existsSync(DATA_PATH)) {
    const existing = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    if (Array.isArray(existing.daily_readings)) {
      state.daily_readings = existing.daily_readings;
    }
  }

  state = applySuccessfulReading(
    state,
    result.reading,
    {
      virtual_now: result.fetched_at,
      weather_meta: result.weather_meta,
      raw_response: result.raw_response
    },
    'live'
  );

  const output = {
    schema_version: 't04-live-daily-records-v1',
    signal_id: result.reading.signal_id,
    record_timezone: 'Asia/Seoul',
    updated_at: result.fetched_at,
    daily_readings: state.daily_readings,
    comparison: comparisonFor(
      state.daily_readings,
      state.daily_readings[state.daily_readings.length - 1]
    )
  };

  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
  fs.writeFileSync(DATA_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  console.log('=== Open-Meteo 실제 기록 수집 완료 ===');
  console.log(`저장 파일: ${DATA_PATH}`);
  console.log(`보존 일수: ${output.daily_readings.length}건`);
  for (const row of output.daily_readings) {
    console.log(
      `- [${row.record_date}] value=${row.normalized_value} ${row.unit} | source_time=${row.reading.source_time} | fetched_at=${row.reading.fetched_at} | source_url=${row.reading.source_url}`
    );
  }
  if (output.comparison.state === 'comparable') {
    console.log(
      `전일 대비 변화: ${output.comparison.signed_delta > 0 ? '+' : ''}${output.comparison.signed_delta} ${output.comparison.unit} (${output.comparison.direction})`
    );
  }
}

main();
