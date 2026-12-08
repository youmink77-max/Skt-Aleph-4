/**
 * @fileoverview 순수 인라인 SVG(shape-rendering="crispEdges") 기반 도트 스타일 그래픽 컴포넌트 5종.
 * 외부 이미지 파일 요청 없이 오프라인·무서버 환경에서 선명한 픽셀 아트를 렌더링합니다.
 */

function escapeAttr(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * 16x16 / 24x24 문자열 격자 맵을 crispEdges SVG <rect> 요소로 변환합니다.
 * @param {string[]} rows
 * @param {Record<string, string>} palette
 * @param {{ size: number, className?: string, title?: string }} opts
 */
function renderPixelGrid(rows, palette, { size, className = '', title = '' }) {
  const rects = [];
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) {
        w++;
      }
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${palette[ch]}"/>`);
      x += w;
    }
  }
  const titleEl = title ? `<title>${escapeAttr(title)}</title>` : '';
  return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" class="pixel-svg ${escapeAttr(className)}" role="img" aria-label="${escapeAttr(title || '픽셀 그래픽')}">${titleEl}${rects.join('')}</svg>`;
}

/**
 * Open-Meteo WMO weather_code를 7종 날씨 카테고리 및 한국어 라벨로 매핑합니다.
 * @param {number | null | undefined} code
 */
export function classifyWeatherCode(code) {
  if (code === 0) return { key: 'clear', label: '맑음 (WMO 0)' };
  if (code === 1 || code === 2) return { key: 'partly', label: `구름 조금 (WMO ${code})` };
  if (code === 3) return { key: 'cloudy', label: '흐림 (WMO 3)' };
  if (code === 45 || code === 48) return { key: 'fog', label: `안개 (WMO ${code})` };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { key: 'rain', label: `비 (WMO ${code})` };
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return { key: 'snow', label: `눈 (WMO ${code})` };
  }
  if (code >= 95 && code <= 99) return { key: 'storm', label: `뇌우 (WMO ${code})` };
  return { key: 'cloudy', label: code !== null && code !== undefined ? `기상 (WMO ${code})` : '실측 대기' };
}

const WEATHER_PALETTES = {
  b: '#dbeafe',
  s: '#93c5fd',
  y: '#facc15',
  o: '#f59e0b',
  k: '#0f172a',
  w: '#ffffff',
  g: '#cbd5e1',
  d: '#64748b',
  n: '#475569',
  r: '#2563eb',
  i: '#60a5fa'
};

const WEATHER_GRIDS = {
  clear: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbyybbbbbbbbbbb',
    'bbbbbbbbbbbyybbbbbbbbbbb',
    'bbbbbybbbbbbbbbbbbybbbbb',
    'bbbbbbybbbbbbbbbybbbbbbb',
    'bbbbbbbboooooobbbbbbbbbb',
    'bbbbbbboyyyyyyobbbbbbbbb',
    'bbbbbboyyyyyyyyobbbbbbbb',
    'bbbbboyyyyyyyyyyobbbbbbb',
    'bbyyboyyyyyyyyyyobyybbbb',
    'bbbbbboyyyyyyyyobbbbbbbb',
    'bbbbbbboyyyyyyobbbbbbbbb',
    'bbbbbbbboooooobbbbbbbbbb',
    'bbbbbbybbbbbbbbbybbbbbbb',
    'bbbbbybbbbbbbbbbbbybbbbb',
    'bbbbbbbbbbbyybbbbbbbbbbb',
    'bbbbbbbbbbbyybbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ],
  partly: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbyybbbbbbbbbbbbbb',
    'bbbybbbboobbbbybbbbbbbbb',
    'bbbbboyyyyyyobbbbbbbbbbb',
    'bbbboyyyyyyyyobbbbbbbbbb',
    'bbboyyyyyyyyyyobbbbbbbbb',
    'bbboyyyyyyyyyyobbbbbbbbb',
    'bbbbboyyyyyyobbbbbbbbbbb',
    'bbbbbbboooookkkkkbbbbbbb',
    'bbbbbbbbbbkwwwwwwkbbbbbb',
    'bbbbbbbbkwwwwwwwwwwkbbbb',
    'bbbbbbkwwwwwwwwwwwwwwkbb',
    'bbbbbkwwwwwwwwwwwwwwwwkb',
    'bbbbkwwwwwwwwwwwwwwwwwkb',
    'bbbbkwwwwgggggggggwwwwkb',
    'bbbbbkgggggggggggggggkkb',
    'bbbbbbkkkkkkkkkkkkkkkkbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss'
  ],
  cloudy: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbkkkkkbbbbbbbbbbb',
    'bbbbbbkgggggggkbbbbbbbbb',
    'bbbbbkgggggggggkbbbbbbbb',
    'bbbbkgggddddddggkbbbbbbb',
    'bbbbkddddddddddddkbbbbbb',
    'bbbbbkkkkkkkkkkkkkbbbbbb',
    'bbbbbbbbkkkkkkkbbbbbbbbb',
    'bbbbbkkwwwwwwwwwkkbbbbbb',
    'bbbbkwwwwwwwwwwwwwkbbbbb',
    'bbbkwwwwwwwwwwwwwwwkbbbb',
    'bbkwwwwwwwwwwwwwwwwwkbbb',
    'bbkwwwwwwgggggggwwwwkbbb',
    'bbbkgggggggggggggggkbbbb',
    'bbbbkkkkkkkkkkkkkkkbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ],
  fog: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbkkkkkkbbbbbbbbbb',
    'bbbbbbkggggggggkbbbbbbbb',
    'bbbbkggggggggggggkbbbbbb',
    'bbbbkggddddddddggkbbbbbb',
    'bbbbbkkkkkkkkkkkkbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbddddddddddddddddddbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbggggggggggggggggggbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbnnnnnnnnnnnnnnnnnnbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbddddddddddddddddddbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbggggggggggggggggggbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbnnnnnnnnnnnnnnnnnbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ],
  rain: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbkkkkkkbbbbbbbbbb',
    'bbbbbbkddddddddkbbbbbbbb',
    'bbbbkddddddddddddkbbbbbb',
    'bbbkdddnnnnnnnndddkbbbbb',
    'bbkddddnnnnnnnnndddkbbbb',
    'bbkddnnnnnnnnnnnnddkbbbb',
    'bbbkddddddddddddddkbbbbb',
    'bbbbkkkkkkkkkkkkkkbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbrrbbbbbrrbbbbrrbbbb',
    'bbbbrrbbbbbrrbbbbrrbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbrrbbbbbrrbbbbrrbbbbbb',
    'bbrrbbbbbrrbbbbrrbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbrrbbbbbrrbbbbrrbbbb',
    'bbbbrrbbbbbrrbbbbrrbbbbb',
    'ssssssssssssssssssssssss',
    'ssrrssssssrrssssssrrssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ],
  snow: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbkkkkkkbbbbbbbbbb',
    'bbbbbbkggggggggkbbbbbbbb',
    'bbbbkggggggggggggkbbbbbb',
    'bbbkggggddddddddggkbbbbb',
    'bbkgggddddddddddddgkbbbb',
    'bbkddddddddddddddddkbbbb',
    'bbbkddddddddddddddkbbbbb',
    'bbbbkkkkkkkkkkkkkkbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbwbbbbbwbbbbbwbbbbbb',
    'bbbbwwwbbbwwwbbbwwwbbbbb',
    'bbbbbwbbbbbwbbbbbwbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbwbbbbbwbbbbbwbbbbbbbb',
    'bbwwwbbbwwwbbbwwwbbbbbbb',
    'bbbwbbbbbwbbbbbwbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssswwwsssssswwwsssssss',
    'sssswwwwwsssswwwwwssssss',
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ],
  storm: [
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbkkkkkkbbbbbbbbbb',
    'bbbbbbknnnnnnnnkbbbbbbbb',
    'bbbbknnnnnnnnnnnnkbbbbbb',
    'bbbknddddddddddddnkbbbbb',
    'bbknnddddddddddddnkkbbbb',
    'bbknnnnnnnnnnnnnnnnkbbbb',
    'bbbkddddddddddddddkbbbbb',
    'bbbbkkkkkkkkkkkkkkbbbbbb',
    'bbbbbbbbbbbyyybbbbbbbbbb',
    'bbbbbbbbbbyyybbbbbbbbbbb',
    'bbbbbbbbbyyybbbbbbbbbbbb',
    'bbbbbbbbyyyyyybbbbbbbbbb',
    'bbbbbbbbbbyyybbbbbbbbbbb',
    'bbbbbbbbbyyybbbbbbbbbbbb',
    'bbbbbbbbyyybbbbbbbbbbbbb',
    'bbbrrbbbyybbbbrrbbbbbbbb',
    'bbrrbbbbbbbbbrrbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'bbbbbbbbbbbbbbbbbbbbbbbb',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss'
  ]
};

/**
 * 1. 24x24 도트 날씨 씬 SVG를 생성합니다.
 * @param {number | null | undefined} weatherCode
 */
export function renderWeatherSceneSvg(weatherCode) {
  const { key, label } = classifyWeatherCode(weatherCode);
  return renderPixelGrid(WEATHER_GRIDS[key] || WEATHER_GRIDS.cloudy, WEATHER_PALETTES, {
    size: 24,
    className: 'pixel-weather-svg',
    title: `서울 날씨 도트 그래픽: ${label}`
  });
}

const OTTER_PALETTE = {
  k: '#0f172a',
  b: '#92400e',
  m: '#b45309',
  l: '#fde68a',
  w: '#ffffff',
  c: '#1d4ed8',
  g: '#10b981',
  o: '#f59e0b',
  r: '#ef4444',
  s: '#60a5fa'
};

const OTTER_FRESH_GRID = [
  '........................',
  '..................kkkkk.',
  '..................kgggk.',
  '......kkk....kkk..kgggk.',
  '.....kbbbk..kbbbk.kgggk.',
  '....kbbbbkkkkbbbbkkgggg.',
  '....kbbbbbbbbbbbbk.k....',
  '...kbbwwbbbbbbwwbbkk....',
  '...kbbwkbbbbbbwkbbkk....',
  '...kbbllllllllllbbk.....',
  '...kbblllkkkklllbbk.....',
  '....kbbllllllllbbk......',
  '.....kkkkkkkkkkkk.......',
  '....kbbllllllllbbk......',
  '...kbblllsssslllbbkk....',
  '...kbblllsssslllbbbk....',
  '...kbbllllllllllbbbk....',
  '....kbbbbbbbbbbbbk......',
  '....kbbkkkkkkkkbbk......',
  '....kbbk......kbbk......',
  '....kkkk......kkkk......',
  '........................',
  '........................',
  '........................'
];

const OTTER_STALE_GRID = [
  '..................kkkkk.',
  '..................krrrk.',
  '..................krwrk.',
  '......kkk....kkk..krrrk.',
  '.....kbbbk..kbbbk.krrrk.',
  '....kbbbbkkkkbbbbkkrooo.',
  '....kbbbbbbbbbbbbk.k....',
  '...kbbwwbbbbbbwwbbkk....',
  '...kbbwkbbbbbbwkbbkk....',
  '...kbbllllllllllbbk.....',
  '...kbblllkkkklllbbk.....',
  '....kbbllllllllbbk......',
  '.....kkkkkkkkkkkk.......',
  '....kbbllllllllbbk......',
  '...kbblllooooolllbbk....',
  '...kbblllooooolllbbk....',
  '...kbbllllllllllbbk.....',
  '....kbbbbbbbbbbbbk......',
  '....kbbkkkkkkkkbbk......',
  '....kbbk......kbbk......',
  '....kkkk......kkkk......',
  '........................',
  '........................',
  '........................'
];

/**
 * 2. T01·T02 세계관을 계승한 24x24 도트 수달 기상 관측 마스코트 SVG를 생성합니다.
 * @param {'fresh' | 'stale'} freshness
 */
export function renderOtterMascotSvg(freshness = 'fresh') {
  const isStale = freshness === 'stale';
  return renderPixelGrid(isStale ? OTTER_STALE_GRID : OTTER_FRESH_GRID, OTTER_PALETTE, {
    size: 24,
    className: `pixel-otter-svg ${isStale ? 'is-stale' : 'is-fresh'}`,
    title: isStale ? '수달 관측 요원: 오래된 값 경고 중' : '수달 관측 요원: 정상 수신 중'
  });
}

const STATUS_PALETTE = {
  k: '#0f172a',
  g: '#10b981',
  w: '#ffffff',
  a: '#f59e0b',
  y: '#facc15',
  r: '#ef4444',
  b: '#1d4ed8',
  s: '#94a3b8'
};

const STATUS_GRIDS = {
  fresh: [
    '....kkkkkkkk....',
    '..kkggggggggkk..',
    '.kggggggggggggk.',
    '.kggggggggggwgk.',
    'kggggggggggwwggk',
    'kgggggggggwwgggk',
    'kggwgggggwwggggk',
    'kggwwgggwwgggggk',
    'kgggwwgwwggggggk',
    'kggggwwwgggggggk',
    '.kggggwgggggggk.',
    '.kggggggggggggk.',
    '..kkggggggggkk..',
    '....kkkkkkkk....',
    '................',
    '................'
  ],
  timeout: [
    '..kkkkkkkkkkkk..',
    '..kyyyyyyyyyyk..',
    '...kwwwwwwwwk...',
    '....kwwyywwk....',
    '.....kwyywk.....',
    '......kyyk......',
    '......kyyk......',
    '.....kwyywk.....',
    '....kwwyywwk....',
    '...kwwyyyywwk...',
    '..kyyyyyyyyyyk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
    '................'
  ],
  auth: [
    '.....kkkkkk.....',
    '....kssssssk....',
    '...ksskkkkssk...',
    '...ksk....ksk...',
    '..kkkkkkkkkkkk..',
    '..krrrrrrrrrrk..',
    '..krrrrwwrrrrk..',
    '..krrrrwwrrrrk..',
    '..krrrrrrkrrrk..',
    '..krrrrrrrrrrk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
    '................',
    '................'
  ],
  rate_limit: [
    '..kkkkkkkkkkkk..',
    '.kwwwwwwwwwwwwk.',
    '.kwaaaakssssssk.',
    '.kwaaaakssssssk.',
    '.kwwwwwwwwwwwwk.',
    '..kkkkkkkkkkkk..',
    '...krrrrrrrrk...',
    '...krwwrrwwrk...',
    '...krrwrrwrrk...',
    '...krwwrrwwrk...',
    '...krrrrrrrrk...',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
    '................'
  ],
  offline: [
    '.......kk.......',
    '......kssk......',
    '....kkkkkkkk....',
    '...kssssssssk...',
    '...kssssssssk...',
    '....kkkkkkkk....',
    '.....kr..rk.....',
    '......krrk......',
    '......krrk......',
    '.....kr..rk.....',
    '....kkkkkkkk....',
    '...kssssssssk...',
    '....kkkkkkkk....',
    '......kssk......',
    '.......kk.......',
    '................'
  ],
  schema_error: [
    '..kkkkkk........',
    '.kbbbbbbk.......',
    '.kbbwwbbk.kkkk..',
    '.kbbbbbbkkrrrrk.',
    '..kkkkkk.krrrrk.',
    '..........kkkk..',
    '..kkkk..kkkkkk..',
    '.krrrrkkbbbbbbk.',
    '.krrrrkkbbwwbbk.',
    '..kkkk..kbbbbbk.',
    '.........kkkkk..',
    '................',
    '................',
    '................',
    '................',
    '................'
  ]
};

/**
 * 3. 16x16 도트 상태/장애 아이콘 6종 SVG를 생성합니다.
 * @param {'fresh' | 'timeout' | 'auth' | 'rate_limit' | 'offline' | 'schema_error'} code
 */
export function renderStatusIconSvg(code) {
  const grid = STATUS_GRIDS[code] || STATUS_GRIDS.schema_error;
  return renderPixelGrid(grid, STATUS_PALETTE, {
    size: 16,
    className: 'pixel-status-svg',
    title: `상태 아이콘: ${code}`
  });
}

/**
 * 4. 보존된 1~2일 기록을 픽셀 계단형 막대 차트 SVG로 렌더링합니다.
 * @param {Array<{ record_date: string, normalized_value: number, unit: string }>} records
 * @param {number} [selectedIndex=-1]
 */
export function renderComparisonChartSvg(records, selectedIndex = -1) {
  const width = 220;
  const height = 84;

  if (!records || records.length === 0) {
    return `<svg viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" class="pixel-chart-svg" role="img" aria-label="일별 비교 차트 데이터 없음"><rect x="2" y="2" width="${width - 4}" height="${height - 4}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/><text x="110" y="46" text-anchor="middle" font-size="11" fill="#334155">수집된 일별 기록 없음</text></svg>`;
  }

  const values = records.map((r) => r.normalized_value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(maxVal - minVal, 1);

  const slots = [0, 1].map((idx) => {
    const rec = records[idx];
    const xBase = idx === 0 ? 22 : 122;
    const barW = 74;
    if (!rec) {
      return `
        <rect x="${xBase}" y="22" width="${barW}" height="38" fill="#f8fafc" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 4"/>
        <text x="${xBase + barW / 2}" y="44" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">Day 2 대기</text>
        <text x="${xBase + barW / 2}" y="76" text-anchor="middle" font-size="10.5" fill="#334155">2일차 예정</text>
      `;
    }

    const ratio = records.length === 1 ? 0.65 : 0.35 + ((rec.normalized_value - minVal) / span) * 0.6;
    const rawH = Math.round(ratio * 40);
    const barH = Math.max(12, rawH - (rawH % 4));
    const yTop = 60 - barH;
    const fill = idx === 0 ? '#1d4ed8' : '#facc15';
    const isActive = idx === selectedIndex;
    const blocks = [];
    for (let by = yTop; by < 60; by += 4) {
      blocks.push(`<rect x="${xBase}" y="${by}" width="${barW}" height="3" fill="${fill}"/>`);
    }
    const activeHalo = isActive
      ? `<rect x="${xBase - 5}" y="${yTop - 5}" width="${barW + 10}" height="${barH + 8}" fill="none" stroke="#1d4ed8" stroke-width="2"/>`
      : '';
    return `
      <text x="${xBase + barW / 2}" y="${yTop - 7}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${escapeAttr(rec.normalized_value)} ${escapeAttr(rec.unit)}</text>
      ${activeHalo}
      <rect x="${xBase - 2}" y="${yTop - 2}" width="${barW + 4}" height="${barH + 4}" fill="#0f172a"/>
      <rect x="${xBase}" y="${yTop}" width="${barW}" height="${barH}" fill="#ffffff"/>
      ${blocks.join('')}
      <text x="${xBase + barW / 2}" y="76" text-anchor="middle" font-size="10.5" font-weight="${isActive ? '800' : '700'}" fill="${isActive ? '#1d4ed8' : '#0f172a'}">${escapeAttr(rec.record_date)}</text>
    `;
  });

  return `<svg viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" class="pixel-chart-svg" role="img" aria-label="실제 2일 기록 도트 비교 차트"><title>실제 KST 2일 기록 도트 스텝 비교 차트</title><line x1="12" y1="60" x2="208" y2="60" stroke="#0f172a" stroke-width="2"/>${slots.join('')}</svg>`;
}

/**
 * 5. 기온 값(°C)에 따라 수은 높이와 색상이 동적으로 변하는 16x32 도트 온도계 SVG를 생성합니다.
 * @param {number | null | undefined} tempC
 */
export function renderThermometerSvg(tempC) {
  const numeric = typeof tempC === 'number' && Number.isFinite(tempC) ? tempC : null;
  let fillColor = '#0284c7'; // 5~15°C 온화
  if (numeric !== null) {
    if (numeric < 5) fillColor = '#2563eb';
    else if (numeric > 25) fillColor = '#dc2626';
    else if (numeric > 15) fillColor = '#d97706';
  }

  // -10°C ~ 35°C 구간을 튜브 내부(y=4..20) 높이에 매핑
  const clamped = numeric === null ? 10 : Math.max(-10, Math.min(35, numeric));
  const ratio = (clamped + 10) / 45;
  const fillPixels = Math.max(2, Math.round(ratio * 16));
  const fillTop = 21 - fillPixels;

  const rects = [
    // 상단 둥근 캡
    '<rect x="6" y="2" width="4" height="1" fill="#0f172a"/>',
    '<rect x="5" y="3" width="1" height="19" fill="#0f172a"/>',
    '<rect x="10" y="3" width="1" height="19" fill="#0f172a"/>',
    // 유리관 내부 배경
    '<rect x="6" y="3" width="4" height="19" fill="#ffffff"/>',
    // 눈금 표시 (우측 바깥)
    '<rect x="12" y="6" width="2" height="1" fill="#334155"/>',
    '<rect x="12" y="11" width="2" height="1" fill="#334155"/>',
    '<rect x="12" y="16" width="2" height="1" fill="#334155"/>',
    // 하단 구형 벌브 테두리
    '<rect x="4" y="21" width="1" height="2" fill="#0f172a"/>',
    '<rect x="11" y="21" width="1" height="2" fill="#0f172a"/>',
    '<rect x="3" y="23" width="1" height="5" fill="#0f172a"/>',
    '<rect x="12" y="23" width="1" height="5" fill="#0f172a"/>',
    '<rect x="4" y="28" width="1" height="1" fill="#0f172a"/>',
    '<rect x="11" y="28" width="1" height="1" fill="#0f172a"/>',
    '<rect x="5" y="29" width="6" height="1" fill="#0f172a"/>',
    // 수은 기둥 & 벌브 채움
    `<rect x="6" y="${fillTop}" width="4" height="${22 - fillTop}" fill="${fillColor}"/>`,
    `<rect x="5" y="22" width="6" height="6" fill="${fillColor}"/>`,
    `<rect x="4" y="23" width="8" height="4" fill="${fillColor}"/>`,
    // 하이라이트 픽셀
    '<rect x="5" y="23" width="2" height="2" fill="#ffffff" opacity="0.6"/>',
    '<rect x="6" y="4" width="1" height="16" fill="#cbd5e1" opacity="0.5"/>'
  ];

  const label = numeric !== null ? `도트 온도계: ${numeric}°C` : '도트 온도계: 대기 중';
  return `<svg viewBox="0 0 16 32" shape-rendering="crispEdges" class="pixel-thermometer-svg" role="img" aria-label="${escapeAttr(label)}"><title>${escapeAttr(label)}</title>${rects.join('')}</svg>`;
}
