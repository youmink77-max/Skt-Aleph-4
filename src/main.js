/**
 * @fileoverview T04 서울 도트 기상판 앱 엔트리 포인트.
 */

import { fetchLiveOpenMeteo } from './core/liveAdapter.js';
import {
  createReplayController,
  loadPublicAssets,
  REPLAY_SEQUENCES,
  verifyAssetHashesInBrowser
} from './core/replayAdapter.js';
import {
  createLiveSessionStore,
  loadPreservedDailyStore,
  loadUiPreferences,
  saveUiPreferences
} from './core/storage.js';
import { renderLiveBoard, renderTripletComparison } from './ui/liveBoard.js';
import { classifyWeatherCode, renderOtterMascotSvg } from './ui/pixelArt.js';
import { renderAssetHashPanel, renderReplayPanel } from './ui/replayPanel.js';
import { createWeatherBackdrop } from './ui/weatherBackdrop.js';

async function boot() {
  const liveContainer = document.getElementById('live-board-root');
  const replayContainer = document.getElementById('replay-panel-root');
  const tripletContainer = document.getElementById('triplet-comparison-root');
  const assetHashContainer = document.getElementById('asset-hash-section');
  const mascotBtn = document.getElementById('btn-mascot-action');
  const mascotSlot = document.getElementById('header-mascot-slot');
  const mascotBubble = document.getElementById('header-mascot-bubble');
  const liveRegion = document.getElementById('a11y-live-region');
  const motionBtn = document.getElementById('btn-toggle-motion');
  const backdrop = createWeatherBackdrop(document.getElementById('weather-bg-canvas'));

  // 접근성 모션 설정 적용
  let prefs = loadUiPreferences();
  const applyMotionPref = (reduceMotion) => {
    document.body.classList.toggle('reduce-motion', reduceMotion);
    backdrop.setReduceMotion(reduceMotion);
    if (motionBtn) {
      motionBtn.setAttribute('aria-pressed', String(reduceMotion));
      motionBtn.textContent = reduceMotion ? '모션 줄이기: 켜짐' : '모션 줄이기: 꺼짐';
    }
  };
  applyMotionPref(prefs.reduceMotion);

  motionBtn?.addEventListener('click', () => {
    prefs = { ...prefs, reduceMotion: !prefs.reduceMotion };
    applyMotionPref(prefs.reduceMotion);
    saveUiPreferences(prefs);
  });

  // 계층 A(정본 2일 JSON) + 계층 C(고정 자산 9종 fixture) 병렬 로드
  const [preservedStore, assets] = await Promise.all([
    loadPreservedDailyStore('./data/live-daily-records.json'),
    loadPublicAssets('./assets/t04-public-v1')
  ]);

  const liveStore = createLiveSessionStore(preservedStore);
  const replayCtrl = createReplayController(assets.fixturesById);
  const assetMeta = {
    packageId: assets.publicContract.package_id,
    fileCount: assets.assetManifest.files.length
  };

  let isFetching = false;
  let activeTripletTab = 'day-0';
  const rows = preservedStore.daily_readings || [];
  if (rows.length >= 2) activeTripletTab = 'day-1';
  let selectedViewKey = rows.length > 0 ? activeTripletTab : 'live-now';
  let weatherOverrideKey = null;

  let mascotMsgIdx = 0;
  let hashPanelState = {
    expanded: false,
    loading: false,
    result: null,
    packageId: assetMeta.packageId,
    fileCount: assetMeta.fileCount
  };

  const announce = (msg) => {
    if (liveRegion) liveRegion.textContent = msg;
  };

  const buildMascotMessage = (liveSnap, replaySnap) => {
    const anyStale =
      liveSnap.state.status?.freshness === 'stale' ||
      replaySnap.state.status?.freshness === 'stale';
    if (anyStale && mascotMsgIdx === 0) {
      return '오래된 값 유지 중 · 재시도 필요';
    }
    const reading = liveSnap.state.current_reading;
    const msgs = [
      anyStale
        ? '장애 감지! 마지막 정상값은 안전하게 지켰어요.'
        : reading
          ? `서울 현재 ${reading.normalized_value}${reading.unit} · 무키 HTTPS 관측!`
          : '실시간 관측 정상 수신!',
      `보존된 실제 KST 일별 기록: ${liveSnap.preserved.daily_readings.length} / 2건`,
      `고정 자산 ${assetMeta.fileCount}종 SHA-256 무결성 검증 지원 중!`
    ];
    return msgs[mascotMsgIdx % msgs.length];
  };

  const resolveActiveWeatherKey = (liveSnap) => {
    if (weatherOverrideKey) return weatherOverrideKey;
    const preservedRows = liveSnap.preserved.daily_readings || [];
    if (selectedViewKey && selectedViewKey.startsWith('day-')) {
      const idx = Number(selectedViewKey.slice(4));
      if (Number.isInteger(idx) && preservedRows[idx]) {
        return classifyWeatherCode(preservedRows[idx].weather_meta?.weather_code).key;
      }
    }
    return classifyWeatherCode(liveSnap.latest_meta?.weather_code).key;
  };

  const renderAll = () => {
    const liveSnap = liveStore.getSnapshot();
    const replaySnap = replayCtrl.getSnapshot();
    const activeWeatherKey = resolveActiveWeatherKey(liveSnap);

    document.body.dataset.weather = activeWeatherKey;
    backdrop.setWeather(activeWeatherKey);

    renderLiveBoard(liveContainer, liveSnap, {
      isFetching,
      selectedViewKey,
      activeWeatherKey,
      weatherOverrideKey
    });
    renderReplayPanel(replayContainer, replaySnap, assetMeta);
    renderTripletComparison(tripletContainer, liveSnap, activeTripletTab);
    if (assetHashContainer) {
      renderAssetHashPanel(assetHashContainer, hashPanelState);
    }

    const anyStale =
      liveSnap.state.status?.freshness === 'stale' ||
      replaySnap.state.status?.freshness === 'stale';
    if (mascotSlot) {
      mascotSlot.innerHTML = renderOtterMascotSvg(anyStale ? 'stale' : 'fresh');
    }
    if (mascotBubble) {
      mascotBubble.textContent = buildMascotMessage(liveSnap, replaySnap);
    }
  };

  mascotBtn?.addEventListener('click', () => {
    mascotMsgIdx += 1;
    if (!prefs.reduceMotion) {
      mascotBtn.classList.remove('is-acting');
      void mascotBtn.offsetWidth;
      mascotBtn.classList.add('is-acting');
    }
    const text = buildMascotMessage(liveStore.getSnapshot(), replayCtrl.getSnapshot());
    if (mascotBubble) mascotBubble.textContent = text;
    announce(text);
  });

  assetHashContainer?.addEventListener('click', async (event) => {
    const btn = event.target.closest('#btn-verify-hashes');
    if (!btn) return;
    if (hashPanelState.expanded) {
      hashPanelState = { ...hashPanelState, expanded: false };
      renderAssetHashPanel(assetHashContainer, hashPanelState);
      return;
    }
    hashPanelState = { ...hashPanelState, expanded: true, loading: !hashPanelState.result };
    renderAssetHashPanel(assetHashContainer, hashPanelState);
    if (!hashPanelState.result) {
      const result = await verifyAssetHashesInBrowser(assets.assetManifest, './assets/t04-public-v1');
      hashPanelState = { ...hashPanelState, loading: false, result };
      renderAssetHashPanel(assetHashContainer, hashPanelState);
      announce(`고정 자산 ${result.matched} / ${result.total}개 SHA-256 해시 일치 확인`);
    }
  });

  // 이벤트 위임 (Live 보드: 조회, 날짜 선택, 날씨 배경 미리보기)
  liveContainer?.addEventListener('click', async (event) => {
    const dayBtn = event.target.closest('[data-select-day]');
    if (dayBtn) {
      const idx = Number(dayBtn.dataset.selectDay);
      selectedViewKey = `day-${idx}`;
      activeTripletTab = `day-${idx}`;
      weatherOverrideKey = null;
      renderAll();
      const row = liveStore.getSnapshot().preserved.daily_readings[idx];
      if (row) {
        const w = classifyWeatherCode(row.weather_meta?.weather_code);
        announce(`${row.record_date} 기록(${row.normalized_value}${row.unit}, ${w.label}) 및 배경으로 전환했습니다.`);
      }
      return;
    }

    const previewBtn = event.target.closest('[data-weather-preview]');
    if (previewBtn) {
      const next = previewBtn.dataset.weatherPreview || 'auto';
      weatherOverrideKey = next === 'auto' ? null : next;
      renderAll();
      announce(
        weatherOverrideKey
          ? `도트 배경 테마(${weatherOverrideKey})를 미리보기 중입니다.`
          : '선택한 기록의 실제 날씨 배경으로 복원했습니다.'
      );
      return;
    }

    const target = event.target.closest('#btn-live-fetch');
    if (!target || isFetching) return;

    isFetching = true;
    renderAll();
    announce('Open-Meteo 서울 실시간 기온을 조회 중입니다.');

    const result = await fetchLiveOpenMeteo({ timeoutMs: 8000 });
    liveStore.applyLiveResult(result);
    isFetching = false;
    if (result.ok) {
      selectedViewKey = 'live-now';
      activeTripletTab = 'live-now';
      weatherOverrideKey = null;
      announce(`실시간 기온 ${result.reading.normalized_value} ${result.reading.unit} 조회 완료.`);
    } else {
      selectedViewKey = 'live-now';
      announce(`실시간 조회 오류(${result.error_code}): 마지막 정상값을 유지합니다.`);
    }
    renderAll();
  });

  // 이벤트 위임 (3자 대조 탭 클릭 시 상단 날짜/배경도 동기화)
  tripletContainer?.addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-triplet-tab]');
    if (!tabBtn) return;
    const tabId = tabBtn.dataset.tripletTab || 'day-0';
    activeTripletTab = tabId;
    if (tabId.startsWith('day-') || tabId === 'live-now') {
      selectedViewKey = tabId;
      weatherOverrideKey = null;
      renderAll();
    } else {
      renderTripletComparison(tripletContainer, liveStore.getSnapshot(), activeTripletTab);
    }
  });

  // 이벤트 위임 (Replay 콘솔)
  replayContainer?.addEventListener('click', (event) => {
    const resetBtn = event.target.closest('#btn-replay-reset');
    if (resetBtn) {
      replayCtrl.reset();
      renderAll();
      announce('합성 평가 상태를 초기화했습니다. 실제 기록은 유지됩니다.');
      return;
    }

    const retryBtn = event.target.closest('#btn-replay-retry');
    if (retryBtn) {
      replayCtrl.retryRecovery();
      renderAll();
      announce('T04-RECOVER-D2 재시도로 fresh / none 상태 복구를 완료했습니다.');
      return;
    }

    const seqBtn = event.target.closest('[data-seq]');
    if (seqBtn) {
      const seqKey = seqBtn.dataset.seq;
      const ids = REPLAY_SEQUENCES[seqKey];
      if (ids) {
        replayCtrl.runSequence(ids);
        renderAll();
        announce(`시퀀스(${seqKey}) 실행이 완료되었습니다.`);
      }
      return;
    }

    const fixBtn = event.target.closest('[data-fixture]');
    if (fixBtn) {
      const id = fixBtn.dataset.fixture;
      if (id) {
        replayCtrl.runById(id);
        renderAll();
        announce(`${id} fixture 실행이 완료되었습니다.`);
      }
    }
  });

  renderAll();
  document.documentElement.dataset.ready = '1';

  // QA 자동 검증용 읽기 전용/제어 훅
  window.__T04_APP__ = {
    getLiveSnapshot: () => liveStore.getSnapshot(),
    getReplaySnapshot: () => replayCtrl.getSnapshot(),
    getWeatherTheme: () => document.body.dataset.weather,
    getSelectedViewKey: () => selectedViewKey,
    runReplaySequence: (key) => {
      const ids = REPLAY_SEQUENCES[key];
      if (!ids) throw new Error(`Unknown sequence: ${key}`);
      const snap = replayCtrl.runSequence(ids);
      renderAll();
      return snap;
    },
    runReplayFixture: (id) => {
      const snap = replayCtrl.runById(id);
      renderAll();
      return snap;
    },
    resetReplay: () => {
      const snap = replayCtrl.reset();
      renderAll();
      return snap;
    }
  };
}

boot().catch((err) => {
  console.error('T04 앱 초기화 오류:', err);
  document.documentElement.dataset.ready = 'error';
});
