/**
 * @fileoverview 2번 과제(픽셀 크로니클: 5×12 2D 전술 아레나) 공개 데이터·동일 도메인 세이브 읽기 전용 브리지.
 * T04 정본 기준(비개인 공개 원천·무개인정보·3계층 격리)을 침해하지 않도록
 * 클라이언트 브라우저 localStorage(pixelChronicle_soloArena_v1)만 읽기 전용으로 조회하며,
 * 외부 네트워크 점검은 사용자 버튼 클릭 시에만 수행합니다.
 */

export const T02_PUBLIC_URL = 'https://youmink77-max.github.io/Skt-Aleph-2/';
export const T02_STORAGE_KEY = 'pixelChronicle_soloArena_v1';

export const T02_BASE_HERO_IDS = Object.freeze(['otter', 'cat', 'slime', 'dragonKnight']);

export const T02_GAME_SPEC = Object.freeze({
  title: '픽셀 크로니클: 5×12 2D 턴제 아레나',
  board: '5행 × 12열 (60칸)',
  stages: 5,
  enemyAtkMultiplier: 1.35,
  tuningBenchmark: {
    before: { multiplier: '1.00x', record: '10승 0패', medianScore: 10618 },
    after: { multiplier: '1.35x', record: '5승 5패', medianScore: 8852 }
  },
  specialTiles: [
    { name: '🔺 가시 함정', effect: '적 넉백 시 +15 피해 · 아군 밟으면 -8 HP' },
    { name: '💚 치유의 샘', effect: '타일 위 턴 종료 시 +6 HP 회복' },
    { name: '⚡ 마력 증폭', effect: '타일 위 공격·스킬 발동 시 피해 +25%' }
  ]
});

export const T02_HEROES = Object.freeze([
  {
    id: 'otter',
    hidden: false,
    name: '조개기사 수달',
    originTag: '동물',
    category: '수호·반격형',
    maxHp: 148,
    attackDmg: 19,
    skillName: '조개 부메랑',
    skillDmg: 25,
    ultName: '해일 쓰나미',
    ultDmg: 42,
    traitText: '해류 방패 축적 · 인접 파도 연쇄 · 귀환 부메랑'
  },
  {
    id: 'cat',
    hidden: false,
    name: '그림자 고양이',
    originTag: '동물',
    category: '속공·파쇄형',
    maxHp: 130,
    attackDmg: 22,
    skillName: '뇌전 돌진',
    skillDmg: 27,
    ultName: '뇌전 참격',
    ultDmg: 46,
    traitText: '2칸 도약 2연타 · 표식 폭발 · 처치 MP+1'
  },
  {
    id: 'slime',
    hidden: false,
    name: '젤리 슬라임',
    originTag: '판타지',
    category: '재생·마법형',
    maxHp: 142,
    attackDmg: 18,
    skillName: '산성 탄환',
    skillDmg: 23,
    ultName: '프리즘 노바',
    ultDmg: 43,
    traitText: '원거리 도탄 · 산성/치유 타일 실시간 연성'
  },
  {
    id: 'dragonKnight',
    hidden: false,
    name: '용기사 드레이크',
    originTag: '판타지',
    category: '화염·돌파형',
    maxHp: 136,
    attackDmg: 21,
    skillName: '화염 용창',
    skillDmg: 29,
    ultName: '용의 메테오',
    ultDmg: 49,
    traitText: '체력 반비례 역린 증폭 · 2칸 직선 동시 관통'
  },
  {
    id: 'celestialFox',
    hidden: true,
    name: '성각 여우 루미나',
    originTag: '신화',
    category: '시공·비전형',
    maxHp: 144,
    attackDmg: 22,
    skillName: '성운 연쇄탄',
    skillDmg: 30,
    ultName: '시공 성운파',
    ultDmg: 52,
    traitText: '3수마다 전체 성뢰 · 2체 연쇄 · 타일 워프'
  }
]);

export const T02_ACHIEVEMENTS = Object.freeze([
  { id: 'wallOrCollideKill', label: '충돌 제압가', desc: '벽 또는 적끼리 충돌로 적 처치' },
  { id: 'dodgeFive', label: '곡예 회피왕', desc: '한 판에 위험 타일 5회 회피' },
  { id: 'ultFinisher', label: '오의 종결자', desc: '컷인 필살기로 적 마무리 처치' },
  { id: 'bossPhase2Clear', label: '용왕 토벌자', desc: '2페이즈 암흑룡 격파' },
  { id: 'allHeroesCleared', label: '4영웅 마스터', desc: '기본 4종 영웅 모두 스테이지 완주' },
  { id: 'hiddenHeroUnlocked', label: '히든 성각 해금', desc: '5번째 히든 영웅 성각 여우 루미나 개방' }
]);

export const T02_RELICS = Object.freeze([
  { id: 'flameBlade', name: '화염 검기', badge: '공격 +6' },
  { id: 'galeBoots', name: '질풍 부츠', badge: '회피 치유' },
  { id: 'shatterRune', name: '파쇄 룬', badge: '충돌 2배' },
  { id: 'manaCrystal', name: '마력 수정', badge: '마나 보너스' },
  { id: 'vitalHeart', name: '생명의 핵', badge: '최대 HP+24' },
  { id: 'shadowCloak', name: '그림자 망토', badge: '급습 2배' },
  { id: 'ironAegis', name: '강철 아이기스', badge: '방어 반격' },
  { id: 'stormCore', name: '폭풍 코어', badge: '스킬 강화' },
  { id: 'thunderSigil', name: '번개 각인', badge: '파쇄 강화' },
  { id: 'vampireFang', name: '흡혈 송곳니', badge: '처치 흡혈' },
  { id: 'spikeGreaves', name: '강철 각반', badge: '함정 면역' },
  { id: 'arcaneCrown', name: '비전 왕관', badge: '개막 마나' }
]);

const VALID_HERO_IDS = new Set(T02_HEROES.map((h) => h.id));
const VALID_ACH_IDS = new Set(T02_ACHIEVEMENTS.map((a) => a.id));

export function createEmptyT02Data() {
  return {
    schemaVersion: 3,
    bestScore: 0,
    totalRuns: 0,
    totalClears: 0,
    lastOutcome: '기록 없음',
    selectedHeroId: 'otter',
    clearedHeroes: [],
    achievements: [],
    runHistory: []
  };
}

/**
 * T02 localStorage 세이브를 읽기 전용으로 안전하게 파싱·검증합니다.
 * 절대로 T02 저장 키에 쓰기/덮어쓰기를 수행하지 않습니다.
 * @param {{ getItem: (k: string) => string | null } | null} [storage]
 */
export function readT02LocalSave(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const empty = createEmptyT02Data();
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      status: 'empty',
      statusLabel: '기록 없음 (초기 상태)',
      data: empty
    };
  }

  let raw = null;
  try {
    raw = storage.getItem(T02_STORAGE_KEY);
  } catch {
    return {
      status: 'empty',
      statusLabel: '기록 없음 (초기 상태)',
      data: empty
    };
  }

  if (!raw) {
    return {
      status: 'empty',
      statusLabel: '기록 없음 (초기 상태)',
      data: empty
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid T02 save root');
    }

    const bestScore =
      typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0
        ? Math.floor(parsed.bestScore)
        : 0;
    const totalRuns =
      typeof parsed.totalRuns === 'number' && Number.isInteger(parsed.totalRuns) && parsed.totalRuns >= 0
        ? parsed.totalRuns
        : 0;
    const totalClears =
      typeof parsed.totalClears === 'number' && Number.isInteger(parsed.totalClears) && parsed.totalClears >= 0
        ? parsed.totalClears
        : 0;
    const lastOutcome =
      typeof parsed.lastOutcome === 'string' && parsed.lastOutcome.trim() !== ''
        ? parsed.lastOutcome.slice(0, 40)
        : '기록 없음';

    const clearedHeroes = Array.isArray(parsed.clearedHeroes)
      ? [...new Set(parsed.clearedHeroes.filter((id) => typeof id === 'string' && VALID_HERO_IDS.has(id)))]
      : [];
    const achievements = Array.isArray(parsed.achievements)
      ? [...new Set(parsed.achievements.filter((id) => typeof id === 'string' && VALID_ACH_IDS.has(id)))]
      : [];
    const selectedHeroId =
      typeof parsed.selectedHeroId === 'string' && VALID_HERO_IDS.has(parsed.selectedHeroId)
        ? parsed.selectedHeroId
        : 'otter';

    const runHistory = Array.isArray(parsed.runHistory)
      ? parsed.runHistory
          .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
          .slice(0, 10)
          .map((item) => ({
            outcome: item.outcome === '성공' || item.outcome === '실패' ? item.outcome : '기타',
            heroName: typeof item.heroName === 'string' ? item.heroName.slice(0, 24) : '-',
            score: Number.isFinite(Number(item.score)) ? Math.floor(Number(item.score)) : 0,
            stageReached: Number.isInteger(Number(item.stageReached)) ? Number(item.stageReached) : 1,
            turns: Number.isInteger(Number(item.turns)) ? Number(item.turns) : 0,
            elapsedSec: Number.isFinite(Number(item.elapsedSec)) ? Number(item.elapsedSec) : 0
          }))
      : [];

    const hasCorruptField =
      typeof parsed.schemaVersion !== 'number' ||
      typeof parsed.bestScore !== 'number' ||
      !Array.isArray(parsed.clearedHeroes);

    return {
      status: hasCorruptField ? 'corrupted' : 'loaded',
      statusLabel: hasCorruptField
        ? '손상 감지 · 안전 기본값 보정됨'
        : '동일 도메인 세이브 연동됨 (읽기 전용)',
      data: {
        schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 3,
        bestScore,
        totalRuns,
        totalClears,
        lastOutcome,
        selectedHeroId,
        clearedHeroes,
        achievements,
        runHistory
      }
    };
  } catch {
    return {
      status: 'corrupted',
      statusLabel: '손상 감지 · 안전 기본값 표시',
      data: empty
    };
  }
}

/**
 * 사용자가 버튼을 클릭했을 때만 T02 공개 GitHub Pages URL 응답 상태를 점검합니다.
 * @param {{ url?: string, timeoutMs?: number, fetchImpl?: typeof fetch }} [opts={}]
 */
export async function probeT02PublicStatus({
  url = T02_PUBLIC_URL,
  timeoutMs = 6000,
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      errorCode: 'offline',
      statusCode: null,
      latencyMs: 0,
      checkedAt: new Date().toISOString(),
      message: '브라우저 오프라인 상태 — 연결 복구 후 다시 점검하세요.'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();

  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    });
    const latencyMs = Date.now() - started;
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        errorCode: 'auth',
        statusCode: res.status,
        latencyMs,
        checkedAt: new Date().toISOString(),
        message: `외부 원천 접근 거절 (HTTP ${res.status})`
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        errorCode: 'rate_limit',
        statusCode: res.status,
        latencyMs,
        checkedAt: new Date().toISOString(),
        message: '호출 제한 (HTTP 429) — 잠시 후 재시도하세요.'
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        errorCode: 'schema_error',
        statusCode: res.status,
        latencyMs,
        checkedAt: new Date().toISOString(),
        message: `비정상 응답 (HTTP ${res.status})`
      };
    }
    return {
      ok: true,
      errorCode: 'none',
      statusCode: res.status,
      latencyMs,
      checkedAt: new Date().toISOString(),
      message: `정상 응답 (HTTP ${res.status} · ${latencyMs}ms)`
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    if (err && err.name === 'AbortError') {
      return {
        ok: false,
        errorCode: 'timeout',
        statusCode: null,
        latencyMs,
        checkedAt: new Date().toISOString(),
        message: `응답 지연 (${timeoutMs}ms 초과)`
      };
    }
    return {
      ok: false,
      errorCode: 'offline',
      statusCode: null,
      latencyMs,
      checkedAt: new Date().toISOString(),
      message: '네트워크 오류 또는 동일 출처/CORS 제한으로 직접 점검이 차단되었습니다.'
    };
  } finally {
    clearTimeout(timer);
  }
}
