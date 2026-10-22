import { useEffect, useRef } from "react";

const L = 6; // lanes
const bez = (p, t) => {
  const u = 1 - t;
  return [
    u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
  ];
};
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Quiet, monochrome: work flows in from the left, queues up at a narrow gate, a trickle gets through.
// Only the jammed work picks up the accent colour.
export default function FlowCanvas({ onGate }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, raf = 0, last = performance.now(), acc = 0, frame = 0, rel = 0.6;
    let geo = null, pal = null;
    const lanes = Array.from({ length: L }, () => ({ ps: [], timer: Math.random() * 0.6 }));
    const outs = [];
    const mouse = { x: -999, y: -999 };

    const readPal = () => {
      const cs = getComputedStyle(document.documentElement);
      const g = (n, d) => cs.getPropertyValue(n).trim() || d;
      pal = {
        base: g("--text", "#fff"),
        stuck: g("--rose", "#fde2e4"),
        outline: g("--outline", "rgba(0,0,0,.3)"),
        line: g("--border", "rgba(255,255,255,.08)"),
        dark: document.documentElement.getAttribute("data-theme") === "dark",
      };
    };

    const resize = () => {
      const r = cv.parentElement.getBoundingClientRect();
      W = r.width; H = r.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const narrow = W < 760;
      const gx = W * (narrow ? 0.8 : 0.72), gy = H * (narrow ? 0.7 : 0.54);
      geo = {
        gx, gy,
        paths: lanes.map((_, i) => {
          const y0 = H * (0.16 + 0.7 * (i / (L - 1)));
          const off = i - (L - 1) / 2;
          return [[-30, y0], [W * 0.32, y0], [W * 0.54, gy + off * H * 0.05], [gx - 10, gy + off * 5]];
        }),
        out: [[gx + 8, gy], [gx + W * 0.08, gy - H * 0.03], [gx + W * 0.16, gy + H * 0.08], [W + 40, gy + H * 0.03]],
      };
      onGate && onGate({ x: gx / W, y: gy / H });
    };

    const step = (dt) => {
      acc += dt;
      lanes.forEach((ln) => {
        ln.timer -= dt;
        const tail = ln.ps[ln.ps.length - 1];
        if (ln.timer <= 0 && (!tail || tail.t > 0.05) && ln.ps.length < 26) {
          ln.ps.push({ t: 0, r: 1.8 + Math.random() * 1.3, ph: Math.random() * 6.28 });
          ln.timer = 0.32 + Math.random() * 0.45;
        }
        for (let i = 0; i < ln.ps.length; i++) {
          const p = ln.ps[i];
          const slow = 1 - 0.93 * smooth(0.45, 0.97, p.t);
          const lim = i === 0 ? 0.965 : ln.ps[i - 1].t - 0.032;
          p.t = Math.min(p.t + 0.13 * slow * dt * (0.85 + 0.3 * Math.sin(p.ph + acc * 2)), lim);
        }
      });
      rel -= dt;
      if (rel <= 0) {
        rel = 0.8 + Math.random() * 0.7;
        const ready = lanes.filter((l) => l.ps[0] && l.ps[0].t > 0.94);
        if (ready.length) {
          const ln = ready[(Math.random() * ready.length) | 0];
          const p = ln.ps.shift();
          outs.push({ u: 0, r: p.r });
        }
      }
      for (let i = outs.length - 1; i >= 0; i--) {
        outs[i].u += 0.24 * dt;
        if (outs[i].u > 1) outs.splice(i, 1);
      }
    };

    const dot = (x, y, r, color, alpha, ring) => {
      const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 110 && d > 0.1) {
        const k = Math.pow(1 - d / 110, 2) * 24;
        x += (dx / d) * k; y += (dy / d) * k;
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      if (ring) { ctx.globalAlpha = Math.min(1, alpha + 0.15); ctx.strokeStyle = pal.outline; ctx.lineWidth = 1; ctx.stroke(); }
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      ctx.strokeStyle = pal.line;
      const trace = (p) => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]); ctx.stroke(); };
      geo.paths.forEach(trace); trace(geo.out);

      const { gx, gy } = geo;
      ctx.lineCap = "butt";
      const bar = (y1, y2) => { ctx.beginPath(); ctx.moveTo(gx, y1); ctx.lineTo(gx, y2); ctx.stroke(); };
      if (!pal.dark) { ctx.lineWidth = 6; ctx.strokeStyle = pal.outline; ctx.globalAlpha = 1; bar(gy - H * 0.2, gy - 13); bar(gy + 13, gy + H * 0.2); }
      ctx.lineWidth = 4; ctx.strokeStyle = pal.stuck; ctx.globalAlpha = 1;
      bar(gy - H * 0.2, gy - 13); bar(gy + 13, gy + H * 0.2);

      lanes.forEach((ln, li) => ln.ps.forEach((p) => {
        const [x, y] = bez(geo.paths[li], p.t);
        const stuck = smooth(0.6, 0.93, p.t);
        const pulse = 0.5 + 0.5 * Math.sin(acc * 3 + p.ph);
        if (stuck > 0.5) dot(x, y, p.r + 0.7, pal.stuck, 0.8 + 0.2 * pulse, !pal.dark);
        else dot(x, y, p.r, pal.base, 0.32 + 0.3 * smooth(0, 0.3, p.t), false);
      }));
      outs.forEach((p) => {
        const [x, y] = bez(geo.out, p.u);
        dot(x, y, p.r, pal.base, 0.55 * (1 - smooth(0.75, 1, p.u)), false);
      });
      ctx.globalAlpha = 1;
    };

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (frame++ % 60 === 0) readPal();
      step(dt); draw();
      raf = requestAnimationFrame(loop);
    };

    readPal(); resize();
    if (reduce) {
      for (let i = 0; i < 700; i++) step(0.03);
      draw();
    } else {
      raf = requestAnimationFrame(loop);
    }

    const onMove = (e) => {
      const r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv.parentElement);
    window.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
    // eslint-disable-next-line
  }, []);

  return <canvas ref={ref} className="flow-canvas" aria-hidden />;
}
