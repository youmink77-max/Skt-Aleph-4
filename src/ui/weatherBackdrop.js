/**
 * @fileoverview 날씨 상태(clear, partly, cloudy, fog, rain, snow, storm)에 맞춰
 * 화면 전체 배경에 도트(픽셀) 스타일 하늘·구름·비·햇빛·눈·번개를 그리는 캔버스 엔진.
 */

const PIXEL_SCALE = 4;
const FRAME_INTERVAL_MS = 55; // ~18fps 레트로 도트 감성

const THEME_SKIES = {
  clear: ['#bae6fd', '#dbeafe', '#eff6ff', '#fef9c3'],
  partly: ['#bfdbfe', '#dbeafe', '#eff6ff', '#f8fafc'],
  cloudy: ['#cbd5e1', '#dce4ef', '#e2e8f0', '#f1f5f9'],
  fog: ['#cbd5e1', '#e2e8f0', '#eef2f6', '#f8fafc'],
  rain: ['#94a3b8', '#b8c7da', '#d6e2f0', '#e8eff7'],
  snow: ['#bfdbfe', '#dbeafe', '#eff6ff', '#f8fafc'],
  storm: ['#64748b', '#7c8ea6', '#94a3b8', '#cbd5e1']
};

function seededNoise(i, salt) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 4x4 픽셀 단위 구름을 캔버스에 그립니다.
 */
function drawPixelCloud(ctx, x, y, scale, lightColor, shadeColor) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const s = scale;
  // 그림자 하단부
  ctx.fillStyle = shadeColor;
  ctx.fillRect(ix + 1 * s, iy + 3 * s, 14 * s, 2 * s);
  ctx.fillRect(ix, iy + 4 * s, 16 * s, 1 * s);
  // 밝은 구름 몸통
  ctx.fillStyle = lightColor;
  ctx.fillRect(ix + 3 * s, iy, 4 * s, 1 * s);
  ctx.fillRect(ix + 8 * s, iy + 1 * s, 4 * s, 1 * s);
  ctx.fillRect(ix + 2 * s, iy + 1 * s, 11 * s, 2 * s);
  ctx.fillRect(ix + 1 * s, iy + 2 * s, 13 * s, 2 * s);
}

/**
 * 저해상도 픽셀 격자 배경 캔버스 컨트롤러를 생성합니다.
 * @param {HTMLCanvasElement | null} canvas
 */
export function createWeatherBackdrop(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    return {
      setWeather() {},
      setReduceMotion() {},
      resize() {},
      destroy() {}
    };
  }

  const ctx = canvas.getContext('2d', { alpha: false });
  let width = 320;
  let height = 180;
  let weatherKey = 'cloudy';
  let reduceMotion = false;
  let rafId = 0;
  let lastDraw = 0;
  let tick = 12; // 정적 첫 프레임에서도 입자가 자연스럽게 분포하도록 초기값 부여

  // 재사용 파티클 풀
  const particles = Array.from({ length: 110 }, (_, idx) => ({
    rx: seededNoise(idx, 1),
    ry: seededNoise(idx, 2),
    speed: 0.75 + seededNoise(idx, 3) * 0.95,
    size: seededNoise(idx, 4) > 0.68 ? 2 : 1,
    phase: seededNoise(idx, 5) * Math.PI * 2
  }));

  const clouds = Array.from({ length: 8 }, (_, idx) => ({
    rx: (idx / 8) + seededNoise(idx, 7) * 0.08,
    y: 4 + (idx % 3) * 11,
    scale: idx % 2 === 0 ? 2 : 1,
    speed: 0.04 + seededNoise(idx, 9) * 0.05
  }));

  function resize() {
    const w = Math.max(160, Math.ceil(window.innerWidth / PIXEL_SCALE));
    const h = Math.max(120, Math.ceil(window.innerHeight / PIXEL_SCALE));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    width = w;
    height = h;
    drawFrame();
  }

  function drawSkyBands(palette) {
    const bandCount = palette.length;
    const bandH = Math.ceil(height / bandCount);
    for (let i = 0; i < bandCount; i++) {
      ctx.fillStyle = palette[i];
      ctx.fillRect(0, i * bandH, width, bandH + 1);
      // 경계 디더링 도트(체커보드 픽셀)
      if (i < bandCount - 1) {
        ctx.fillStyle = palette[i + 1];
        const edgeY = (i + 1) * bandH - 1;
        for (let x = 0; x < width; x += 4) {
          ctx.fillRect(x, edgeY, 2, 1);
          ctx.fillRect(x + 2, edgeY - 1, 1, 1);
        }
      }
    }
    // 은은한 도트 그리드 유지
    ctx.fillStyle = 'rgba(15, 23, 42, 0.07)';
    for (let y = 2; y < height; y += 8) {
      for (let x = 2; x < width; x += 8) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function drawSun(cx, cy, showRays) {
    // 외곽 광채
    ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.fillRect(cx - 10, cy - 8, 20, 16);
    ctx.fillRect(cx - 8, cy - 10, 16, 20);
    // 본체
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    if (showRays) {
      const pulse = reduceMotion ? 0 : Math.floor(tick / 6) % 2;
      ctx.fillStyle = '#f59e0b';
      const rayLen = 4 + pulse * 2;
      ctx.fillRect(cx - 1, cy - 12 - rayLen, 2, rayLen);
      ctx.fillRect(cx - 1, cy + 12, 2, rayLen);
      ctx.fillRect(cx - 12 - rayLen, cy - 1, rayLen, 2);
      ctx.fillRect(cx + 12, cy - 1, rayLen, 2);
      // 대각선 픽셀 광선
      const d = 9 + pulse;
      ctx.fillRect(cx - d - 2, cy - d - 2, 2, 2);
      ctx.fillRect(cx + d, cy - d - 2, 2, 2);
      ctx.fillRect(cx - d - 2, cy + d, 2, 2);
      ctx.fillRect(cx + d, cy + d, 2, 2);
    }
  }

  function drawFrame() {
    if (!ctx) return;
    const palette = THEME_SKIES[weatherKey] || THEME_SKIES.cloudy;
    drawSkyBands(palette);

    if (weatherKey === 'clear') {
      drawSun(width - 20, 18, true);
      // 떠다니는 햇빛 도트 입자
      for (let i = 0; i < 54; i++) {
        const p = particles[i];
        const px = Math.floor(((p.rx * width + tick * 0.15 * p.speed) % width + width) % width);
        const py = Math.floor(((p.ry * height + Math.sin(tick * 0.08 + p.phase) * 3) % height + height) % height);
        ctx.fillStyle = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#fde047' : '#ffffff';
        ctx.fillRect(px, py, p.size, p.size);
      }
      return;
    }

    if (weatherKey === 'partly') {
      drawSun(width - 22, 18, true);
      for (const c of clouds) {
        const cx = ((c.rx * (width + 40) + tick * c.speed) % (width + 40)) - 20;
        drawPixelCloud(ctx, cx, c.y + 4, c.scale, '#ffffff', '#cbd5e1');
      }
      return;
    }

    if (weatherKey === 'cloudy') {
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const cx = ((c.rx * (width + 48) + tick * c.speed * 0.8) % (width + 48)) - 24;
        drawPixelCloud(
          ctx,
          cx,
          c.y,
          c.scale,
          i % 2 === 0 ? '#f1f5f9' : '#e2e8f0',
          '#94a3b8'
        );
      }
      // 옅은 구름 아래 안개 도트 줄
      ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
      for (let i = 0; i < 6; i++) {
        const y = Math.floor(height * 0.45) + i * 16;
        const x = Math.floor(((i * 53 + tick * 0.25) % (width + 40)) - 20);
        ctx.fillRect(x, y, 28, 2);
      }
      return;
    }

    if (weatherKey === 'fog') {
      for (let i = 0; i < 14; i++) {
        const y = 10 + i * Math.max(8, Math.floor(height / 15));
        const offset = (i % 2 === 0 ? 1 : -1) * tick * 0.22;
        const x = Math.floor(((i * 37 + offset) % (width + 60) + (width + 60)) % (width + 60)) - 40;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(x, y, 56 + (i % 3) * 16, 3);
        ctx.fillRect(x + 8, y + 3, 32, 1);
      }
      return;
    }

    if (weatherKey === 'rain' || weatherKey === 'storm') {
      const isStorm = weatherKey === 'storm';
      // 상단 비구름
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const cx = ((c.rx * (width + 48) + tick * c.speed * (isStorm ? 1.5 : 1)) % (width + 48)) - 24;
        drawPixelCloud(
          ctx,
          cx,
          c.y - 2,
          c.scale,
          isStorm ? '#64748b' : '#cbd5e1',
          isStorm ? '#334155' : '#64748b'
        );
      }

      // 번개 (storm 전용, 모션 줄이기 꺼짐 시 간헐적 발동)
      if (isStorm && !reduceMotion && tick % 72 >= 0 && tick % 72 <= 2) {
        const lx = Math.floor(width * 0.16);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(lx, 18, 3, 10);
        ctx.fillRect(lx - 3, 28, 5, 3);
        ctx.fillRect(lx - 1, 31, 3, 12);
      }

      // 대각선 도트 빗방울
      const dropCount = isStorm ? 105 : 85;
      for (let i = 0; i < dropCount; i++) {
        const p = particles[i];
        const fall = tick * (isStorm ? 3.2 : 2.3) * p.speed;
        const drift = tick * (isStorm ? -0.9 : -0.45) * p.speed;
        const px = Math.floor(((p.rx * width + drift) % width + width) % width);
        const py = Math.floor(((p.ry * height + fall) % height + height) % height);
        ctx.fillStyle = i % 3 === 0 ? '#1d4ed8' : i % 3 === 1 ? '#3b82f6' : '#60a5fa';
        // 계단식 빗줄기 도트
        ctx.fillRect(px, py, 1, 2);
        ctx.fillRect(px - 1, py + 2, 1, 2);
        if (py > height - 6) {
          // 바닥 물방울 튐 픽셀
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(px - 2, height - 2, 1, 1);
          ctx.fillRect(px + 1, height - 2, 1, 1);
        }
      }
      return;
    }

    if (weatherKey === 'snow') {
      for (const c of clouds) {
        const cx = ((c.rx * (width + 44) + tick * c.speed * 0.5) % (width + 44)) - 22;
        drawPixelCloud(ctx, cx, c.y, c.scale, '#ffffff', '#cbd5e1');
      }
      for (let i = 0; i < 64; i++) {
        const p = particles[i];
        const fall = tick * 0.65 * p.speed;
        const sway = Math.round(Math.sin(tick * 0.12 + p.phase) * 2);
        const px = Math.floor(((p.rx * width + sway) % width + width) % width);
        const py = Math.floor(((p.ry * height + fall) % height + height) % height);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#93c5fd';
        if (i % 5 === 0) {
          // 3x3 십자 도트 눈송이
          ctx.fillRect(px - 1, py, 3, 1);
          ctx.fillRect(px, py - 1, 1, 3);
        } else {
          ctx.fillRect(px, py, p.size, p.size);
        }
      }
    }
  }

  function loop(now) {
    if (reduceMotion) return;
    if (now - lastDraw >= FRAME_INTERVAL_MS) {
      tick += 1;
      lastDraw = now;
      drawFrame();
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function syncAnimation() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    drawFrame();
    if (!reduceMotion) {
      rafId = window.requestAnimationFrame(loop);
    }
  }

  window.addEventListener('resize', resize);
  resize();
  syncAnimation();

  return {
    setWeather(nextKey) {
      const normalized = THEME_SKIES[nextKey] ? nextKey : 'cloudy';
      if (weatherKey !== normalized) {
        weatherKey = normalized;
        drawFrame();
      }
    },
    setReduceMotion(nextFlag) {
      const flag = Boolean(nextFlag);
      if (reduceMotion !== flag) {
        reduceMotion = flag;
        syncAnimation();
      }
    },
    resize,
    destroy() {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    }
  };
}
