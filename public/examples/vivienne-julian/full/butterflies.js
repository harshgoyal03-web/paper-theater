(function () {
  var TAU = Math.PI * 2,
    still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  var DPR = Math.min(1.5, window.devicePixelRatio || 1);

  function bez(p0, p1, p2, p3, n, out) {
    for (var i = 0; i <= n; i++) {
      var t = i / n,
        u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
    return out;
  }
  function chain(segs, n) {
    var o = [];
    segs.forEach(function (s, k) {
      var pts = bez(s[0], s[1], s[2], s[3], n, []);
      if (k) pts.shift();
      o = o.concat(pts);
    });
    return o;
  }

  var FORE = [
    [
      [0.03, -0.06],
      [0.18, -0.42],
      [0.55, -0.86],
      [0.92, -0.84],
    ],
    [
      [0.92, -0.84],
      [1.06, -0.83],
      [1.02, -0.62],
      [0.9, -0.42],
    ],
    [
      [0.9, -0.42],
      [0.78, -0.2],
      [0.42, -0.05],
      [0.05, -0.01],
    ],
  ];
  var HIND = [
    [
      [0.05, 0.02],
      [0.36, 0],
      [0.7, 0.08],
      [0.74, 0.32],
    ],
    [
      [0.74, 0.32],
      [0.78, 0.56],
      [0.56, 0.7],
      [0.4, 0.68],
    ],
    [
      [0.4, 0.68],
      [0.3, 0.82],
      [0.2, 0.8],
      [0.18, 0.66],
    ],
    [
      [0.18, 0.66],
      [0.1, 0.48],
      [0.08, 0.26],
      [0.04, 0.08],
    ],
  ];
  function resample(pts, step) {
    var o = [pts[0]],
      acc = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1],
        b = pts[i],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      acc += d;
      while (acc >= step) {
        acc -= step;
        var t = 1 - acc / d;
        o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return o;
  }
  var foreO = chain(FORE, 40),
    hindO = chain(HIND, 30);
  var SHAPE = [
    [foreO, 1, 1],
    [hindO, 1, 1],
  ];
  var cache = {};
  function shapeAt(step) {
    var k = step.toFixed(3);
    if (cache[k]) return cache[k];
    var tot = 0;
    var L = SHAPE.map(function (sh) {
      var p = resample(sh[0], step);
      tot += p.length * (sh[2] ? 2 : 1);
      return [p, sh[1], sh[2]];
    });
    return (cache[k] = { L: L, tot: tot });
  }

  var sprites = {};
  function sprite(rgb) {
    var k = rgb.join();
    if (sprites[k]) return sprites[k];
    var c = document.createElement("canvas"),
      s = 32;
    c.width = c.height = s;
    var g = c.getContext("2d"),
      r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.12, "rgba(255,255,255,.9)");
    r.addColorStop(0.22, "rgba(" + rgb + ",.55)");
    r.addColorStop(0.42, "rgba(" + rgb + ",.08)");
    r.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    return (sprites[k] = c);
  }

  var BLUE = [118, 146, 255];
  function drawButterfly(g, o) {
    var size = o.size,
      cs = Math.cos(o.rot || 0),
      sn = Math.sin(o.rot || 0),
      open = 0.2 + 0.8 * Math.abs(Math.cos(o.flap * Math.PI)),
      lift = Math.sin(o.flap * TAU) * 0.05;
    var rgb = o.rgb || BLUE,
      spr = sprite(rgb),
      dot = Math.max(2.6, size * 0.06),
      S = shapeAt(Math.max(0.04, 7.5 / size));
    var lim = (o.prog == null ? 1 : o.prog) * S.tot,
      n = 0,
      head = null;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "rgb(" + rgb + ")";
    g.lineWidth = 1;
    for (var li = 0; li < S.L.length; li++) {
      var pts = S.L[li][0],
        br = S.L[li][1],
        sides = S.L[li][2] ? [1, -1] : [0];
      for (var si = 0; si < sides.length; si++) {
        var side = sides[si],
          first = null;
        g.globalAlpha = 0.15 * br * o.a;
        g.beginPath();
        for (var i = 0; i < pts.length; i++) {
          if (n++ > lim) break;
          var px = side ? side * pts[i][0] * open : pts[i][0],
            py = pts[i][1] + (side ? lift * pts[i][0] : 0);
          var X = o.x + (px * cs - py * sn) * size,
            Y = o.y + (px * sn + py * cs) * size;
          head = [X, Y];
          if (first) g.lineTo(X, Y);
          else {
            g.moveTo(X, Y);
            first = 1;
          }
        }
        g.stroke();
      }
    }

    n = 0;
    for (li = 0; li < S.L.length; li++) {
      pts = S.L[li][0];
      br = S.L[li][1];
      sides = S.L[li][2] ? [1, -1] : [0];
      for (si = 0; si < sides.length; si++) {
        side = sides[si];
        for (i = 0; i < pts.length; i++) {
          if (n++ > lim) break;
          if (Math.random() < 0.04) continue;
          px = side ? side * pts[i][0] * open : pts[i][0];
          py = pts[i][1] + (side ? lift * pts[i][0] : 0);
          X = o.x + (px * cs - py * sn) * size;
          Y = o.y + (px * sn + py * cs) * size;
          g.globalAlpha = Math.min(1, br * o.a * (0.72 + Math.random() * 0.28));
          var d = dot * (0.8 + br * 0.3);
          g.drawImage(spr, X - d, Y - d, d * 2, d * 2);
        }
      }
    }
    g.restore();
    return head;
  }

  function full(c) {
    var g = c.getContext("2d"),
      W = 0,
      H = 0;
    function size() {
      W = innerWidth;
      H = innerHeight;
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    size();
    addEventListener("resize", size);
    return {
      g: g,
      W: function () {
        return W;
      },
      H: function () {
        return H;
      },
    };
  }

  function flock(c) {
    var F = full(c),
      g = F.g,
      list = [],
      spots = [],
      t0 = performance.now(),
      opened = false,
      last = 0,
      cov = null,
      covSrc = null;
    function rnd(a, b) {
      return a + Math.random() * (b - a);
    }
    function spawn() {
      var W = F.W(),
        H = F.H(),
        fromL = Math.random() < 0.5;
      var p0 = [fromL ? -60 : W + 60, rnd(H * 0.15, H * 0.85)],
        p3 = [fromL ? W + 60 : -60, rnd(H * 0.05, H * 0.7)];
      var p1 = [rnd(W * 0.15, W * 0.5), rnd(0, H)],
        p2 = [rnd(W * 0.5, W * 0.85), rnd(0, H)];
      list.push({
        kind: "fly",
        P: [p0, p1, p2, p3],
        t: 0,
        dur: rnd(12, 18),
        size: rnd(18, 26),
        ph: Math.random(),
        fs: rnd(1.4, 2),
        rgb: [118, 146, 255],
      });
    }

    function land(el) {
      if (still) return;
      var W = F.W(),
        H = F.H();
      spots.push({
        el: el,
        x: -80,
        y: H * 0.3,
        size: +(el.dataset.size || 30),
        ph: 0,
        fs: 2.2,
        landed: 0,
        rgb: [118, 146, 255],
        dx: +(el.dataset.dx || 0),
        dy: +(el.dataset.dy || 0),
      });
    }
    function bpos(P, t) {
      var u = 1 - t;
      return [
        u * u * u * P[0][0] +
          3 * u * u * t * P[1][0] +
          3 * u * t * t * P[2][0] +
          t * t * t * P[3][0],
        u * u * u * P[0][1] +
          3 * u * u * t * P[1][1] +
          3 * u * t * t * P[2][1] +
          t * t * t * P[3][1],
      ];
    }
    var dirty = true;
    function f(now) {
      var t = (now - t0) / 1000,
        dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      var W = F.W(),
        H = F.H();

      if (!list.length && !spots.length && !cov && !(opened && !still)) {
        if (dirty) {
          g.clearRect(0, 0, W, H);
          dirty = false;
        }
        requestAnimationFrame(f);
        return;
      }
      if (!list.length && !spots.length && !cov && Math.random() >= dt / 14) {
        if (dirty) {
          g.clearRect(0, 0, W, H);
          dirty = false;
        }
        requestAnimationFrame(f);
        return;
      }
      dirty = true;
      g.clearRect(0, 0, W, H);
      if (opened && !still && list.length < 1 && Math.random() < dt / 14) spawn();
      for (var i = list.length - 1; i >= 0; i--) {
        var b = list[i];
        b.t += dt / b.dur;
        if (b.t >= 1) {
          list.splice(i, 1);
          continue;
        }
        var p = bpos(b.P, b.t),
          q = bpos(b.P, Math.min(1, b.t + 0.01)),
          rot = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2;

        b.ph += dt * b.fs * (1 + 0.6 * Math.sin(t * 1.3 + i));
        drawButterfly(g, {
          x: p[0],
          y: p[1] + Math.sin(t * 2 + i) * 6,
          size: b.size,
          rot: rot * 0.35,
          flap: b.ph % 1,
          a: 0.75,
          rgb: b.rgb,
        });
      }
      for (i = 0; i < spots.length; i++) {
        var s = spots[i],
          r = s.el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > H + 100) {
          continue;
        }
        var tx = r.left + r.width / 2 + s.dx,
          ty = r.top + r.height / 2 + s.dy,
          dx = tx - s.x,
          dy = ty - s.y,
          d = Math.hypot(dx, dy);
        if (!s.landed) {
          var sp = Math.min(d, dt * Math.max(140, d * 1.6));
          s.x += (dx / d) * sp || 0;
          s.y += (dy / d) * sp || 0;
          s.ph += dt * 2.6;
          if (d < 2) {
            s.landed = 1;
          }
        } else {
          s.x = tx;
          s.y = ty;
          s.ph += dt * (0.35 + 0.25 * Math.sin(t * 0.7));
        }
        drawButterfly(g, {
          x: s.x,
          y: s.y,
          size: s.size,
          rot: s.landed ? -0.35 : Math.atan2(dy, dx) * 0.3,
          flap: s.landed ? 0.08 + 0.3 * (0.5 + 0.5 * Math.sin(s.ph * 3)) : s.ph % 1,
          a: 0.95,
          rgb: s.rgb,
        });
      }

      if (cov) {
        var hd = drawButterfly(g, cov);
        if (covSrc && hd) {
          g.save();
          g.globalCompositeOperation = "lighter";
          var gr = g.createLinearGradient(covSrc[0], covSrc[1], hd[0], hd[1]);
          gr.addColorStop(0, "rgba(150,170,255,.9)");
          gr.addColorStop(1, "rgba(150,170,255,.35)");
          g.strokeStyle = gr;
          g.lineWidth = 4;
          g.globalAlpha = 0.35;
          g.beginPath();
          g.moveTo(covSrc[0], covSrc[1]);
          g.lineTo(hd[0], hd[1]);
          g.stroke();
          g.lineWidth = 1;
          g.globalAlpha = 0.9;
          g.stroke();
          var sp = sprite([150, 170, 255]);
          g.globalAlpha = 1;
          g.drawImage(sp, hd[0] - 9, hd[1] - 9, 18, 18);
          g.drawImage(sp, covSrc[0] - 8, covSrc[1] - 8, 16, 16);
          g.restore();
        }
      }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);

    function burst(x, y, n) {
      if (still) return;
      var W = F.W(),
        H = F.H(),
        D = Math.max(W, H);
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6,
          r1 = rnd(60, 160),
          r2 = D * rnd(0.35, 0.6);
        list.push({
          kind: "fly",
          P: [
            [x + rnd(-20, 20), y + rnd(-20, 20)],
            [x + Math.cos(a) * r1 + rnd(-40, 40), y + Math.sin(a) * r1],
            [x + Math.cos(a) * r2, y + Math.sin(a) * r2 + rnd(-80, 80)],
            [x + Math.cos(a) * D * 1.1, y + Math.sin(a) * D * 1.1],
          ],
          t: 0,
          dur: rnd(5, 8.5),
          size: rnd(16, 30),
          ph: Math.random(),
          fs: rnd(2.2, 3),
          rgb: [118, 146, 255],
        });
      }
    }
    return {
      start: function () {
        opened = true;
        if (!still) spawn();
      },
      land: land,
      burst: burst,
      cover: function (b, src) {
        cov = b;
        covSrc = src || null;
      },
      g: g,
    };
  }

  window.Laser = { flock, still };
})();
