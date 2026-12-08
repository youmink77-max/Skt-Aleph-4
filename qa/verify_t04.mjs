/**
 * @fileoverview T04 헤드리스 Chromium 전수 QA 스크립트.
 * 1366x768 & 1920x1080 레이아웃, 명도 대비, 접근성, Live 조회 3자 일치,
 * 고정 자산 17/17 SHA-256, 9종 fixture 재생 및 T04-C19 복구, Reset 격리, 보안 스캔을 검증합니다.
 */

import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'qa', 'out');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8'
};

function startStaticServer(port = 4184) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const safeRel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const filePath = path.resolve(ROOT, safeRel);
    if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    const base =
      process.env.PLAYWRIGHT_CORE_DIR ||
      'C:/project/Skt_Aleph/과제/t03-tools/node_modules/playwright-core';
    return import(pathToFileURL(path.join(base, 'index.mjs')).href);
  }
}

function checkPublicAssetHashes() {
  const assetsDir = path.join(ROOT, 'assets', 't04-public-v1');
  const manifest = JSON.parse(fs.readFileSync(path.join(assetsDir, 'asset-manifest.json'), 'utf8'));
  let matched = 0;
  for (const entry of manifest.files) {
    const buf = fs.readFileSync(path.join(assetsDir, entry.path));
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    if (buf.length === entry.bytes && hash === entry.sha256) {
      matched += 1;
    }
  }
  return { total: manifest.files.length, matched, pass: matched === manifest.files.length };
}

function scanSecretsAndPii() {
  const hits = [];
  const skipDirs = new Set(['.git', 'node_modules', 'qa']);
  const exts = new Set(['.html', '.css', '.js', '.mjs', '.json', '.md', '.txt']);
  const patterns = [
    { name: 'openai_sk', re: /\bsk-[A-Za-z0-9]{20,}\b/g },
    { name: 'github_pat', re: /\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}\b/g },
    { name: 'aws_key', re: /\bAKIA[0-9A-Z]{16}\b/g },
    { name: 'private_key', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
    { name: 'kr_rrn', re: /\b\d{6}-[1-4]\d{6}\b/g },
    { name: 'kr_phone', re: /\b01[016789]-\d{3,4}-\d{4}\b/g }
  ];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (exts.has(path.extname(entry.name).toLowerCase())) {
        const text = fs.readFileSync(full, 'utf8');
        for (const p of patterns) {
          const m = text.match(p.re);
          if (m) {
            hits.push({ file: path.relative(ROOT, full), pattern: p.name, count: m.length });
          }
        }
      }
    }
  }
  walk(ROOT);

  let gitHistoryScanned = false;
  try {
    const gitDiff = execSync('git log -p --all', { cwd: ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    gitHistoryScanned = true;
    for (const p of patterns) {
      const m = gitDiff.match(p.re);
      if (m) {
        hits.push({ file: 'git-history', pattern: p.name, count: m.length });
      }
    }
  } catch {
    // ignore if git is unavailable
  }

  return { hitCount: hits.length, hits, gitHistoryScanned, pass: hits.length === 0 };
}

async function measureContrastAndA11y(page) {
  return page.evaluate(() => {
    const parseColor = (str) => {
      const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
    };
    const blend = (fg, bg) => {
      const a = fg.a ?? 1;
      return {
        r: Math.round(fg.r * a + bg.r * (1 - a)),
        g: Math.round(fg.g * a + bg.g * (1 - a)),
        b: Math.round(fg.b * a + bg.b * (1 - a)),
        a: 1
      };
    };
    const luminance = (c) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (c1, c2) => {
      const l1 = luminance(c1);
      const l2 = luminance(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const effectiveBg = (el) => {
      const chain = [];
      let cur = el;
      while (cur) {
        chain.unshift(cur);
        cur = cur.parentElement;
      }
      let bg = { r: 244, g: 247, b: 251, a: 1 };
      for (const node of chain) {
        const c = parseColor(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0) bg = blend(c, bg);
      }
      return bg;
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    let checked = 0;
    let minRatio = 99;
    let lowestItem = null;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const el = node.parentElement;
      if (!el) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (el.classList.contains('sr-only') || el.classList.contains('skip-link')) continue;
      const fg = parseColor(style.color);
      if (!fg) continue;
      const bg = effectiveBg(el);
      const r = ratio(blend(fg, bg), bg);
      checked += 1;
      if (r < minRatio) {
        minRatio = r;
        lowestItem = { text: node.nodeValue.trim().slice(0, 40), ratio: Number(r.toFixed(2)), fg: style.color };
      }
    }

    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
    let skippedHeadings = 0;
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] - headings[i - 1] > 1) skippedHeadings += 1;
    }

    const focusables = [...document.querySelectorAll('a[href], button:not([disabled])')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).length;

    return {
      checkedTextNodes: checked,
      minRatio: Number(minRatio.toFixed(2)),
      lowestItem,
      skippedHeadings,
      focusableCount: focusables
    };
  });
}

async function main() {
  const assetCheck = checkPublicAssetHashes();
  const securityCheck = scanSecretsAndPii();

  const pw = await loadPlaywright();
  const chromium = pw.chromium || pw.default?.chromium;
  const server = await startStaticServer(4184);
  const exe =
    process.env.CHROMIUM_PATH ||
    `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`;
  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(exe) ? exe : undefined
  });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  try {
    // 1. 1366x768 새 시크릿 컨텍스트(저장소 비어 있음) 점검
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('requestfailed', (r) => failedRequests.push(`${r.url()} (${r.failure()?.errorText})`));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('open-meteo')) {
        failedRequests.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });

    await page.goto('http://127.0.0.1:4184/');
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');

    await page.goto('http://127.0.0.1:4184/');
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');

    // 날짜 클릭에 따른 도트 날씨 배경 전환 검증 (Day 2 rain -> Day 1 cloudy -> clear 미리보기 -> Day 2 rain 복원)
    const weatherSwitchCheck = await (async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const initial = await page.evaluate(() => {
        const canvas = document.getElementById('weather-bg-canvas');
        return {
          theme: document.body.dataset.weather,
          canvasWidth: canvas?.width || 0,
          canvasHeight: canvas?.height || 0,
          liveVal: document.querySelector('[data-testid="live-value"]')?.textContent
        };
      });

      await page.click('[data-select-day="0"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(80);
      const afterDay1 = await page.evaluate(() => ({
        theme: document.body.dataset.weather,
        liveVal: document.querySelector('[data-testid="live-value"]')?.textContent
      }));
      await page.screenshot({ path: path.join(OUT_DIR, 'weather-cloudy-day1-1366x768.png') });

      await page.click('[data-weather-preview="clear"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(80);
      const afterClearPreview = await page.evaluate(() => ({
        theme: document.body.dataset.weather
      }));
      await page.screenshot({ path: path.join(OUT_DIR, 'weather-clear-1366x768.png') });

      await page.click('[data-select-day="1"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(80);
      const afterDay2Restore = await page.evaluate(() => ({
        theme: document.body.dataset.weather,
        liveVal: document.querySelector('[data-testid="live-value"]')?.textContent
      }));

      return { initial, afterDay1, afterClearPreview, afterDay2Restore };
    })();

    // 실제 2일 기록 보존 및 전일 대비 재계산 검증 (T04-C22, C23, C24)
    const liveTwoDayCheck = await (async () => {
      const snap = await page.evaluate(() => window.__T04_APP__.getLiveSnapshot());
      const rows = snap.preserved.daily_readings || [];
      const tabResults = [];
      for (let i = 0; i < rows.length; i++) {
        await page.click(`[data-triplet-tab="day-${i}"]`);
        const tabCheck = await page.evaluate((idx) => {
          const statusText = document.querySelector('.triplet-status-bar')?.textContent || '';
          const rawJson = JSON.parse(document.querySelector('[data-testid="triplet-raw"]')?.textContent || '{}');
          const storedJson = JSON.parse(document.querySelector('[data-testid="triplet-stored"]')?.textContent || '{}');
          const displayText = document.querySelector('[data-testid="triplet-displayed"]')?.textContent || '';
          return {
            idx,
            statusPass: statusText.includes('3자 일치 검증 PASS'),
            rawValue: rawJson.current?.temperature_2m,
            storedValue: storedJson.normalized_value,
            storedUnit: storedJson.unit,
            storedSourceUrl: storedJson.source_url,
            storedSourceTime: storedJson.source_time,
            storedDate: storedJson.record_date,
            displayContainsValue: displayText.includes(`${storedJson.normalized_value} ${storedJson.unit}`),
            displayContainsUrl: displayText.includes(storedJson.source_url)
          };
        }, i);
        tabResults.push(tabCheck);
      }
      const deltaBarText = await page.textContent('[data-testid="live-delta-text"]');
      const expectedSigned =
        rows.length === 2
          ? Math.round((rows[1].normalized_value - rows[0].normalized_value) * 1000) / 1000
          : null;
      const expectedDeltaStr =
        expectedSigned !== null ? `${expectedSigned > 0 ? '+' : ''}${expectedSigned} ${rows[1].unit}` : null;
      return {
        rowCount: rows.length,
        distinctDates: rows.length === 2 && rows[0].record_date !== rows[1].record_date,
        dates: rows.map((r) => r.record_date),
        values: rows.map((r) => r.normalized_value),
        expectedSigned,
        expectedDeltaStr,
        deltaBarText,
        deltaMatched: expectedDeltaStr !== null && deltaBarText.includes(expectedDeltaStr),
        tabResults
      };
    })();

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(60);

    const layout1366 = await page.evaluate(() => {
      const pubEl = document.querySelector('[data-testid="public-io-url"]');
      const pubRect = pubEl ? pubEl.getBoundingClientRect() : null;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        liveValue: document.querySelector('[data-testid="live-value"]')?.textContent,
        liveUnit: document.querySelector('[data-testid="live-unit"]')?.textContent,
        liveTimezone: document.querySelector('[data-testid="live-timezone"]')?.textContent,
        preservedCount: document.querySelector('[data-testid="preserved-count"]')?.textContent,
        publicIoUrlVisible: Boolean(pubRect && pubRect.width > 0 && pubRect.height > 0),
        publicIoUrlText: pubEl?.textContent?.trim() || '',
        publicIoUrlHref: pubEl?.getAttribute('href') || ''
      };
    });
    await page.screenshot({ path: path.join(SHOT_DIR, 'viewport-1366x768.png') });

    const a11y1366 = await measureContrastAndA11y(page);

    // 모션 줄이기 토글 확인
    const beforeMotion = await page.getAttribute('#btn-toggle-motion', 'aria-pressed');
    await page.click('#btn-toggle-motion');
    const afterMotion = await page.getAttribute('#btn-toggle-motion', 'aria-pressed');
    await page.click('#btn-toggle-motion');

    // 도트 온도계, 마스코트 클릭 상호작용, 3자 대조 JSON 줄바꿈 확인
    const hasThermometer = await page.evaluate(() => Boolean(document.querySelector('#live-board-root .pixel-thermometer-svg')));
    const mascotBefore = await page.textContent('#header-mascot-bubble');
    await page.click('#btn-mascot-action');
    const mascotAfter = await page.textContent('#header-mascot-bubble');
    const jsonNoClip = await page.evaluate(() => {
      const pres = [...document.querySelectorAll('.json-pre')];
      return pres.length > 0 && pres.every((el) => el.scrollWidth <= el.clientWidth + 1);
    });

    // 브라우저 Web Crypto API 17개 파일 SHA-256 실시간 검증
    await page.click('#btn-verify-hashes');
    await page.waitForSelector('[data-testid="hash-verify-badge"]');
    const hashPanelCheck = await page.evaluate(() => {
      const badge = document.querySelector('[data-testid="hash-verify-badge"]')?.textContent || '';
      const rowCount = document.querySelectorAll('[data-testid="asset-hash-table"] tbody tr').length;
      const passRows = [...document.querySelectorAll('[data-testid="asset-hash-table"] tbody tr td:last-child')]
        .filter((td) => td.textContent.trim() === 'PASS').length;
      return { badge, rowCount, passRows, allMatch: rowCount === 17 && passRows === 17 };
    });
    await page.click('#btn-verify-hashes');

    // Tab 키 이동 확인
    await page.keyboard.press('Tab');
    const firstFocusedTag = await page.evaluate(() => document.activeElement?.className || document.activeElement?.tagName);

    // 2. 실시간 Open-Meteo 조회 및 3자 일치 확인
    await page.click('#btn-live-fetch');
    await page.waitForFunction(
      () => window.__T04_APP__?.getLiveSnapshot().source_mode === 'live',
      { timeout: 15000 }
    );
    const liveCheck = await page.evaluate(() => {
      const snap = window.__T04_APP__.getLiveSnapshot();
      const rawVal = snap.latest_raw_response?.current?.temperature_2m;
      const storedVal = snap.state.current_reading?.normalized_value;
      const displayedVal = Number(document.querySelector('[data-testid="live-value"]')?.textContent);
      return {
        rawVal,
        storedVal,
        displayedVal,
        unit: snap.state.current_reading?.unit,
        preservedCountAfterLiveFetch: snap.preserved.daily_readings.length,
        tripletMatch: rawVal === storedVal && storedVal === displayedVal
      };
    });

    // 3. Replay 정상 시퀀스 (D1-A -> D1-B -> D2)
    await page.click('[data-seq="success"]');
    const replaySuccess = await page.evaluate(() => {
      const snap = window.__T04_APP__.getReplaySnapshot();
      return {
        rowCount: snap.state.daily_readings.length,
        freshness: snap.state.status.freshness,
        errorCode: snap.state.status.error_code,
        storedValue: snap.state.current_reading.normalized_value,
        delta: snap.state.last_delta
      };
    });

    // D1-B null 출처 시각 명시 확인
    await page.click('[data-seq="failure_baseline"]');
    const d1bText = await page.textContent('[data-testid="replay-rows"]');
    const hasNullLabel = d1bText.includes('출처 시각 미제공 (null)');

    // 4. 실패 5종 재생 및 T04-TIMEOUT 스크린샷 + T04-C19 복구
    const failureExpectations = [
      ['T04-AUTH-401', 'auth'],
      ['T04-RATE-429', 'rate_limit'],
      ['T04-OFFLINE', 'offline'],
      ['T04-SCHEMA-BREAK', 'schema_error'],
      ['T04-TIMEOUT', 'timeout']
    ];
    const failureResults = [];
    for (const [fixId, expectedErr] of failureExpectations) {
      await page.click('[data-seq="failure_baseline"]');
      await page.click(`[data-fixture="${fixId}"]`);
      const res = await page.evaluate(() => {
        const snap = window.__T04_APP__.getReplaySnapshot();
        return {
          freshness: snap.state.status.freshness,
          errorCode: snap.state.status.error_code,
          lastGood: snap.state.current_reading.normalized_value,
          rowCount: snap.state.daily_readings.length,
          hasRetryBtn: Boolean(document.getElementById('btn-replay-retry')),
          guideText: document.querySelector('[data-testid="replay-guidance"]')?.textContent || ''
        };
      });
      failureResults.push({ fixture: fixId, expectedErr, ...res });
    }
    // 마지막으로 실행한 T04-TIMEOUT 상태에서 스크린샷 저장
    await page.screenshot({ path: path.join(SHOT_DIR, 'failure-stale-1366x768.png') });

    // [다시 시도 (T04-RECOVER-D2)] 버튼 클릭 -> C19 검증
    await page.click('#btn-replay-retry');
    const recoveryC19 = await page.evaluate(() => {
      const snap = window.__T04_APP__.getReplaySnapshot();
      return {
        freshness: snap.state.status.freshness,
        errorCode: snap.state.status.error_code,
        rowCount: snap.state.daily_readings.length,
        secondDate: snap.state.daily_readings[1]?.record_date,
        storedValue: snap.state.current_reading.normalized_value,
        delta: snap.state.last_delta
      };
    });
    await page.screenshot({ path: path.join(SHOT_DIR, 'recovered-d2-1366x768.png') });

    // 5. Reset 격리 확인 (Replay만 0건으로, Live 보존 기록은 그대로)
    await page.click('#btn-replay-reset');
    const isolationCheck = await page.evaluate(() => ({
      replayRows: window.__T04_APP__.getReplaySnapshot().state.daily_readings.length,
      preservedRows: window.__T04_APP__.getLiveSnapshot().preserved.daily_readings.length
    }));

    // 6. 2번 과제 연계 탭 전환 및 읽기 전용 세이브·손상 복구·격리 검증 (1366x768)
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const t02BridgeCheck = await (async () => {
      const initialView = await page.evaluate(() => window.__T04_APP__.getActiveView());
      await page.click('#tab-view-t02');
      await page.waitForTimeout(80);

      const emptyState = await page.evaluate(() => ({
        activeView: window.__T04_APP__.getActiveView(),
        t04Hidden: document.getElementById('view-t04-main')?.hidden,
        t02Hidden: document.getElementById('view-t02-bridge')?.hidden,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        saveStatus: document.querySelector('[data-testid="t02-save-status"]')?.textContent?.trim(),
        heroRows: document.querySelectorAll('[data-testid="t02-heroes-table"] tbody tr').length,
        achCards: document.querySelectorAll('[data-testid="t02-achievements-grid"] .t02-ach-card').length,
        relicChips: document.querySelectorAll('[data-testid="t02-relics-list"] .meta-chip').length
      }));
      const t02A11y = await measureContrastAndA11y(page);
      await page.screenshot({ path: path.join(OUT_DIR, 't02-bridge-1366x768.png') });

      // 브라우저 동일 도메인 세이브 연동 & 손상 복구(읽기 전용) 검증
      await page.evaluate(() => {
        localStorage.setItem(
          'pixelChronicle_soloArena_v1',
          JSON.stringify({
            schemaVersion: 3,
            bestScore: 10185,
            totalRuns: 4,
            totalClears: 2,
            lastOutcome: '성공 (VICTORY)',
            selectedHeroId: 'otter',
            clearedHeroes: ['otter', 'cat'],
            achievements: ['bossPhase2Clear'],
            runHistory: [
              { outcome: '성공', heroName: '조개기사 수달', score: 10185, stageReached: 5, turns: 31, elapsedSec: 18 }
            ]
          })
        );
      });
      await page.click('#btn-t02-refresh');
      const syncedState = await page.evaluate(() => ({
        saveStatus: document.querySelector('[data-testid="t02-save-status"]')?.textContent?.trim(),
        bestScore: document.querySelector('[data-testid="t02-best-score"]')?.textContent?.trim(),
        clearedCount: document.querySelector('[data-testid="t02-cleared-count"]')?.textContent?.trim()
      }));

      await page.evaluate(() => {
        localStorage.setItem('pixelChronicle_soloArena_v1', '{{{corrupted-json');
      });
      await page.click('#btn-t02-refresh');
      const corruptedState = await page.evaluate(() => ({
        saveStatus: document.querySelector('[data-testid="t02-save-status"]')?.textContent?.trim(),
        bestScore: document.querySelector('[data-testid="t02-best-score"]')?.textContent?.trim()
      }));

      await page.evaluate(() => localStorage.removeItem('pixelChronicle_soloArena_v1'));
      await page.click('#btn-t02-refresh');

      // 다시 T04 메인 탭으로 복귀 후 T04 상태 무손상 확인
      await page.click('#tab-view-t04');
      await page.waitForTimeout(80);
      const afterReturnToT04 = await page.evaluate(() => ({
        activeView: window.__T04_APP__.getActiveView(),
        preservedRows: window.__T04_APP__.getLiveSnapshot().preserved.daily_readings.length,
        weatherTheme: window.__T04_APP__.getWeatherTheme()
      }));

      return { initialView, emptyState, t02A11y, syncedState, corruptedState, afterReturnToT04 };
    })();

    // 7. 1920x1080 뷰포트 점검 (상단 스크롤 복귀 상태에서 촬영)
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    const layout1920 = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth
    }));
    await page.screenshot({ path: path.join(SHOT_DIR, 'viewport-1920x1080.png') });

    // 단언 검사
    assert.equal(assetCheck.pass, true, '고정 자산 17개 SHA-256 일치 필수');
    assert.equal(securityCheck.pass, true, '비밀키/PII 0건 필수');
    assert.equal(securityCheck.gitHistoryScanned, true, 'Git 커밋 히스토리 스캔 필수');
    assert.equal(liveTwoDayCheck.rowCount, 2, 'T04-C22: 서로 다른 KST 날짜 2건 보존 필수');
    assert.equal(liveTwoDayCheck.distinctDates, true, 'T04-C22: 두 기록 날짜 상이 필수');
    assert.equal(liveTwoDayCheck.deltaMatched, true, 'T04-C24: 전일 대비 재계산 일치 필수');
    for (const t of liveTwoDayCheck.tabResults) {
      assert.equal(t.statusPass, true);
      assert.equal(t.rawValue, t.storedValue);
      assert.equal(t.displayContainsValue, true);
      assert.equal(t.displayContainsUrl, true);
    }
    assert.equal(liveCheck.preservedCountAfterLiveFetch, 2, '실시간 조회 후에도 보존 기록 2건 고정 유지 필수');
    assert.equal(layout1366.horizontalOverflow, false, '1366x768 가로 오버플로 0건');
    assert.equal(layout1366.publicIoUrlVisible, true, '공개 .io URL 화면 노출 필수');
    assert.equal(layout1366.publicIoUrlText, 'https://youmink77-max.github.io/Skt-Aleph-4/');
    assert.equal(layout1366.publicIoUrlHref, 'https://youmink77-max.github.io/Skt-Aleph-4/');
    assert.equal(weatherSwitchCheck.initial.theme, 'rain', 'Day 2(WMO 51) 초기 배경은 도트 비(rain)여야 함');
    assert.ok(weatherSwitchCheck.initial.canvasWidth > 0 && weatherSwitchCheck.initial.canvasHeight > 0);
    assert.equal(weatherSwitchCheck.afterDay1.theme, 'cloudy', 'Day 1(WMO 3) 클릭 시 흐림(cloudy) 배경 전환 필수');
    assert.equal(weatherSwitchCheck.afterDay1.liveVal, '10.5');
    assert.equal(weatherSwitchCheck.afterClearPreview.theme, 'clear', '맑음(clear) 도트 배경 미리보기 전환 필수');
    assert.equal(weatherSwitchCheck.afterDay2Restore.theme, 'rain', 'Day 2 클릭 시 다시 비(rain) 배경으로 복원 필수');
    assert.equal(weatherSwitchCheck.afterDay2Restore.liveVal, '9.6');
    assert.equal(layout1920.horizontalOverflow, false, '1920x1080 가로 오버플로 0건');
    assert.equal(a11y1366.skippedHeadings, 0, '건너뛴 헤딩 0건');
    assert.ok(a11y1366.minRatio >= 4.5, `명도 대비 4.5:1 이상 필수 (실측 ${a11y1366.minRatio})`);
    assert.equal(beforeMotion, 'false');
    assert.equal(afterMotion, 'true');
    assert.equal(hasThermometer, true, '도트 온도계 SVG 렌더링 필수');
    assert.notEqual(mascotBefore, mascotAfter, '도트 수달 클릭 시 대사 전환 필수');
    assert.equal(jsonNoClip, true, '3자 대조 JSON 가로 잘림 0건 필수');
    assert.equal(hashPanelCheck.allMatch, true, '브라우저 Web Crypto SHA-256 17/17 일치 필수');
    assert.equal(liveCheck.tripletMatch, true, '실시간 원자료=저장값=화면값 일치');
    assert.equal(replaySuccess.rowCount, 2);
    assert.equal(replaySuccess.delta, 15);
    assert.equal(hasNullLabel, true);
    for (const f of failureResults) {
      assert.equal(f.freshness, 'stale');
      assert.equal(f.errorCode, f.expectedErr);
      assert.equal(f.lastGood, 105);
      assert.equal(f.rowCount, 1);
      assert.equal(f.hasRetryBtn, true);
    }
    assert.equal(recoveryC19.freshness, 'fresh');
    assert.equal(recoveryC19.errorCode, 'none');
    assert.equal(recoveryC19.rowCount, 2);
    assert.equal(recoveryC19.secondDate, '2026-08-25');
    assert.equal(recoveryC19.storedValue, 120);
    assert.equal(recoveryC19.delta, 15);
    assert.equal(isolationCheck.replayRows, 0);
    assert.ok(isolationCheck.preservedRows >= 1);
    assert.equal(t02BridgeCheck.initialView, 't04-main');
    assert.equal(t02BridgeCheck.emptyState.activeView, 't02-bridge');
    assert.equal(t02BridgeCheck.emptyState.t04Hidden, true);
    assert.equal(t02BridgeCheck.emptyState.t02Hidden, false);
    assert.equal(t02BridgeCheck.emptyState.overflow, false);
    assert.equal(t02BridgeCheck.emptyState.saveStatus, '기록 없음 (초기 상태)');
    assert.equal(t02BridgeCheck.emptyState.heroRows, 5);
    assert.equal(t02BridgeCheck.emptyState.achCards, 6);
    assert.equal(t02BridgeCheck.emptyState.relicChips, 12);
    assert.equal(t02BridgeCheck.t02A11y.skippedHeadings, 0);
    assert.ok(t02BridgeCheck.t02A11y.minRatio >= 4.5, `T02 뷰 명도 대비 4.5:1 이상 필수 (${t02BridgeCheck.t02A11y.minRatio})`);
    assert.equal(t02BridgeCheck.syncedState.bestScore, '10185점');
    assert.equal(t02BridgeCheck.syncedState.clearedCount, '2 / 5종');
    assert.ok(t02BridgeCheck.corruptedState.saveStatus.includes('손상 감지'));
    assert.equal(t02BridgeCheck.afterReturnToT04.activeView, 't04-main');
    assert.equal(t02BridgeCheck.afterReturnToT04.preservedRows, 2);
    assert.equal(consoleErrors.length, 0, `콘솔 오류 0건 필수: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `페이지 예외 0건 필수: ${pageErrors.join('; ')}`);
    assert.equal(failedRequests.length, 0, `네트워크 오류 0건 필수: ${failedRequests.join('; ')}`);

    const report = {
      timestamp: new Date().toISOString(),
      assetCheck,
      securityCheck,
      liveTwoDayCheck,
      layout1366,
      weatherSwitchCheck,
      layout1920,
      a11y1366,
      firstFocusedTag,
      hasThermometer,
      mascotBefore,
      mascotAfter,
      jsonNoClip,
      hashPanelCheck,
      liveCheck,
      replaySuccess,
      hasNullLabel,
      failureResults: failureResults.map(({ guideText, ...rest }) => ({
        ...rest,
        hasRetryAfter60: rest.fixture === 'T04-RATE-429' ? guideText.includes('60') : undefined
      })),
      recoveryC19,
      isolationCheck,
      t02BridgeCheck,
      consoleErrors,
      pageErrors,
      failedRequests
    };

    fs.writeFileSync(path.join(OUT_DIR, 'qa-report.json'), JSON.stringify(report, null, 2), 'utf8');
    console.log(JSON.stringify(report, null, 2));
    console.log('\nALL T04 FULL 2-DAY HEADLESS CHROMIUM QA CHECKS PASSED!');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error('QA FAILED:', err);
  process.exit(1);
});
