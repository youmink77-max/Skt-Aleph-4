/**
 * @fileoverview T04 서울 도트 기상판 앱 엔트리 포인트.
 */

import { fetchLiveOpenMeteo } from './core/liveAdapter.js';
import {
  createReplayController,
  loadPublicAssets,
  REPLAY_SEQUENCES
} from './core/replayAdapter.js';
import {
  createLiveSessionStore,
  loadPreservedDailyStore,
  loadUiPreferences,
  saveUiPreferences
} from './core/storage.js';
import { renderLiveBoard, renderTripletComparison } from './ui/liveBoard.js';
import { renderOtterMascotSvg } from './ui/pixelArt.js';
import { renderReplayPanel } from './ui/replayPanel.js';

async function boot() {
  const liveContainer = document.getElementById('live-board-root');
  const replayContainer = document.getElementById('replay-panel-root');
  const tripletContainer = document.getElementById('triplet-comparison-root');
  const mascotSlot = document.getElementById('header-mascot-slot');
  const mascotBubble = document.getElementById('header-mascot-bubble');
  const liveRegion = document.getElementById('a11y-live-region');
  const motionBtn = document.getElementById('btn-toggle-motion');

  // 접근성 모션 설정 적용
  let prefs = loadUiPreferences();
  const applyMotionPref = (reduceMotion) => {
    document.body.classList.toggle('reduce-motion', reduceMotion);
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

  const announce = (msg) => {
    if (liveRegion) liveRegion.textContent = msg;
  };

  const renderAll = () => {
    const liveSnap = liveStore.getSnapshot();
    const replaySnap = replayCtrl.getSnapshot();

    renderLiveBoard(liveContainer, liveSnap, { isFetching });
    renderReplayPanel(replayContainer, replaySnap, assetMeta);
    renderTripletComparison(tripletContainer, liveSnap, activeTripletTab);

    const anyStale =
      liveSnap.state.status?.freshness === 'stale' ||
      replaySnap.state.status?.freshness === 'stale';
    if (mascotSlot) {
      mascotSlot.innerHTML = renderOtterMascotSvg(anyStale ? 'stale' : 'fresh');
    }
    if (mascotBubble) {
      mascotBubble.textContent = anyStale
        ? '오래된 값 유지 중 · 재시도 필요'
        : '실시간 관측 정상 수신!';
    }
  };

  // 이벤트 위임 (Live 보드)
  liveContainer?.addEventListener('click', async (event) => {
    const target = event.target.closest('#btn-live-fetch');
    if (!target || isFetching) return;

    isFetching = true;
    renderAll();
    announce('Open-Meteo 서울 실시간 기온을 조회 중입니다.');

    const result = await fetchLiveOpenMeteo({ timeoutMs: 8000 });
    liveStore.applyLiveResult(result);
    isFetching = false;
    if (result.ok) {
      activeTripletTab = 'live-now';
      announce(`실시간 기온 ${result.reading.normalized_value} ${result.reading.unit} 조회 완료.`);
    } else {
      announce(`실시간 조회 오류(${result.error_code}): 마지막 정상값을 유지합니다.`);
    }
    renderAll();
  });

  // 이벤트 위임 (3자 대조 탭)
  tripletContainer?.addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-triplet-tab]');
    if (!tabBtn) return;
    activeTripletTab = tabBtn.dataset.tripletTab || 'day-0';
    renderTripletComparison(tripletContainer, liveStore.getSnapshot(), activeTripletTab);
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
