import { useEffect, useRef } from 'react';
import { geoOrthographic, geoEquirectangular, geoPath, geoGraticule10, geoInterpolate, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import landTopo from 'world-atlas/land-110m.json';
import { t } from '../i18n.js';

/* Sample land into a lat/lng dot grid once (render to an offscreen equirectangular canvas, read pixels). */
let LAND_DOTS = null;
function landDots() {
  if (LAND_DOTS) return LAND_DOTS;
  const W = 720, H = 360;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const proj = geoEquirectangular().fitSize([W, H], { type: 'Sphere' });
  ctx.fillStyle = '#000';
  ctx.beginPath();
  geoPath(proj, ctx)(feature(landTopo, landTopo.objects.land));
  ctx.fill();
  const data = ctx.getImageData(0, 0, W, H).data;
  const dots = [];
  const step = 1.6;
  for (let lat = -58; lat <= 80; lat += step) {
    // keep roughly even spacing on the sphere
    const lngStep = step / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    for (let lng = -180; lng < 180; lng += lngStep) {
      const [x, y] = proj([lng, lat]);
      const i = (Math.floor(y) * W + Math.floor(x)) * 4 + 3;
      if (data[i] > 128) dots.push([lng, lat]);
    }
  }
  LAND_DOTS = dots;
  return dots;
}

const GRATICULE = geoGraticule10();

/**
 * points: [{ key, label, coords: [lng, lat] }]
 * hq: { label, coords }
 * focus: key of the point to rotate to (or null for auto-spin)
 */
export default function Globe({ points, hq, focus, onSelect, className = '' }) {
  const canvasRef = useRef(null);
  const state = useRef({ rot: [70, -18], target: null, drag: null, hover: null, t0: performance.now(), w: 0, h: 0, dpr: 1, idleUntil: 0 });
  const propsRef = useRef({ points, hq, focus, onSelect });
  propsRef.current = { points, hq, focus, onSelect };

  // rotate toward the focused point
  useEffect(() => {
    const p = points.find((x) => x.key === focus);
    state.current.target = p ? [-p.coords[0], -p.coords[1] * 0.7] : null;
    if (!p) state.current.idleUntil = performance.now() + 1500;
  }, [focus, points]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const s = state.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dots = landDots();
    const proj = geoOrthographic().clipAngle(90).precision(0.6);
    const path = geoPath(proj, ctx);
    let raf = 0;
    let visible = true;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      s.dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.w = r.width; s.h = r.height;
      canvas.width = Math.round(r.width * s.dpr);
      canvas.height = Math.round(r.height * s.dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); });
    io.observe(canvas);

    const arcCache = new Map();
    const arc = (a, b) => {
      const k = a.join() + b.join();
      if (!arcCache.has(k)) {
        const ip = geoInterpolate(a, b);
        const n = 64;
        arcCache.set(k, Array.from({ length: n + 1 }, (_, i) => ip(i / n)));
      }
      return arcCache.get(k);
    };

    function draw(now) {
      const { points, hq, focus } = propsRef.current;
      const { w, h, dpr } = s;
      const R = Math.min(w, h) / 2 - 6;
      const cx = w / 2, cy = h / 2;
      proj.translate([cx, cy]).scale(R).rotate([s.rot[0], s.rot[1], 0]);
      const center = [-s.rot[0], -s.rot[1]];
      const vis = (p) => geoDistance(p, center) < Math.PI / 2 - 0.02;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // atmosphere glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.12);
      glow.addColorStop(0, 'rgba(201,162,74,0.18)');
      glow.addColorStop(1, 'rgba(201,162,74,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();

      // sphere
      const sph = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      sph.addColorStop(0, '#1d3a6b');
      sph.addColorStop(1, '#0a1730');
      ctx.fillStyle = sph;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(232,214,168,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // graticule
      ctx.beginPath(); path(GRATICULE);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // land dots, brighter toward the viewer
      const ds = Math.max(1.1, R / 170);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const dist = geoDistance(d, center);
        if (dist > Math.PI / 2) continue;
        const p = proj(d);
        const a = 0.18 + 0.62 * Math.cos(dist);
        ctx.fillStyle = `rgba(190,210,240,${a.toFixed(3)})`;
        ctx.fillRect(p[0] - ds / 2, p[1] - ds / 2, ds, ds);
      }

      // arcs from HQ
      // requestAnimationFrame's timestamp can be slightly earlier than t0 on the first frame; never let t go negative
      // (a negative t gave line[-1] below, which threw and froze the globe).
      const t = Math.max(0, (now - s.t0) / 1000);
      points.forEach((pt, idx) => {
        if (!hq) return;
        const line = arc(hq.coords, pt.coords);
        const hot = focus === pt.key;
        ctx.lineWidth = hot ? 2 : 1.1;
        ctx.strokeStyle = hot ? 'rgba(240,206,120,0.95)' : 'rgba(201,162,74,0.55)';
        ctx.beginPath();
        let pen = false;
        for (let k = 0; k < line.length; k++) {
          const c = line[k];
          if (!vis(c)) { pen = false; continue; }
          const p = proj(c);
          // lift the arc off the surface a little (fake altitude)
          const lift = 1 + 0.08 * Math.sin((k / (line.length - 1)) * Math.PI);
          const x = cx + (p[0] - cx) * lift, y = cy + (p[1] - cy) * lift;
          pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          pen = true;
        }
        ctx.stroke();
        // travelling spark
        if (!reduced) {
          const f = ((t * 0.35 + idx * 0.13) % 1);
          const i = Math.floor(f * (line.length - 1));
          const c = line[i];
          if (c && vis(c)) {
            const p = proj(c);
            const lift = 1 + 0.08 * Math.sin(f * Math.PI);
            ctx.fillStyle = '#fff3d1';
            ctx.beginPath(); ctx.arc(cx + (p[0] - cx) * lift, cy + (p[1] - cy) * lift, hot ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill();
          }
        }
      });

      // pins
      s.screenPins = [];
      const all = hq ? [{ ...hq, key: '__hq', isHq: true }, ...points] : points;
      all.forEach((pt, i) => {
        if (!vis(pt.coords)) return;
        const [x, y] = proj(pt.coords);
        const hot = focus === pt.key || s.hover === pt.key;
        const pulse = reduced ? 0.5 : (t * 0.8 + i * 0.21) % 1;
        ctx.strokeStyle = `rgba(240,206,120,${(1 - pulse) * 0.8})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 4 + pulse * (pt.isHq ? 16 : 11), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = pt.isHq ? '#ffffff' : '#e9c26a';
        ctx.beginPath(); ctx.arc(x, y, pt.isHq ? 4.6 : hot ? 4.4 : 3.2, 0, Math.PI * 2); ctx.fill();
        s.screenPins.push({ key: pt.key, x, y });
        if (hot || pt.isHq) {
          ctx.font = `600 ${pt.isHq ? 12 : 12.5}px Manrope, system-ui, sans-serif`;
          const label = pt.label;
          const tw = ctx.measureText(label).width;
          const lx = Math.min(Math.max(x + 10, 4), w - tw - 18), ly = y - 14;
          ctx.fillStyle = 'rgba(8,18,38,0.85)';
          roundRect(ctx, lx - 6, ly - 13, tw + 12, 20, 5); ctx.fill();
          ctx.fillStyle = pt.isHq ? '#fff' : '#f2d48a';
          ctx.fillText(label, lx, ly + 1);
        }
      });
    }

    let last = performance.now();
    function loop(now = performance.now()) {
      cancelAnimationFrame(raf);
      if (!visible) return;
      const dt = Math.min(64, now - last);
      last = now;
      if (s.target && !s.drag) {
        // ease toward target, taking the short way around
        let dl = ((s.target[0] - s.rot[0] + 540) % 360) - 180;
        s.rot[0] += dl * 0.08;
        s.rot[1] += (s.target[1] - s.rot[1]) * 0.08;
      } else if (!s.drag && !reduced && now > s.idleUntil) {
        s.rot[0] += dt * 0.006;
        s.rot[1] += (-18 - s.rot[1]) * 0.01;
      }
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    loop();

    // pointer interaction
    const pick = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      return (s.screenPins || []).find((p) => p.key !== '__hq' && Math.hypot(p.x - x, p.y - y) < 14);
    };
    const down = (e) => {
      s.drag = { x: e.clientX, y: e.clientY, rot: [...s.rot], moved: false };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (s.drag) {
        const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) { s.drag.moved = true; s.target = null; }
        s.rot[0] = s.drag.rot[0] + dx * 0.35;
        s.rot[1] = Math.max(-60, Math.min(60, s.drag.rot[1] - dy * 0.35));
      } else {
        const p = pick(e);
        s.hover = p ? p.key : null;
        canvas.style.cursor = p ? 'pointer' : 'grab';
      }
    };
    const up = (e) => {
      const d = s.drag;
      s.drag = null;
      s.idleUntil = performance.now() + 2500;
      if (d && !d.moved) {
        const p = pick(e);
        if (p && propsRef.current.onSelect) propsRef.current.onSelect(p.key);
      }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`globe ${className}`}
      role="img"
      aria-label={t('Globe showing our network: ', '展示我们合作网络的地球仪：') + points.map((p) => p.label).join(t(', ', '、'))}
    />
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
