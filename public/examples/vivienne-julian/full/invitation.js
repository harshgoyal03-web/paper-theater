// Event details and personalised greeting
var EVENT = {
  start: "2027-12-31T19:00:00",
  end: "2028-01-01T03:00:00",
  title: "Vivienne & Julian wedding",
  place: "Belvedere House, 12 Harbor Lane, Gold Coast, Long Island, New York",
  map: "40.8718,-73.5310",
};

(function () {
  var H = document.documentElement,
    q = new URLSearchParams(location.search),
    still = Laser.still;
  if (q.get("v") === "2") H.classList.add("v2");
  function buzz(ms) {
    try {
      navigator.vibrate && navigator.vibrate(ms);
    } catch (e) {}
  }
  var io = "IntersectionObserver" in window;

  var guest = (q.get("g") || "").trim().slice(0, 60);
  if (guest) {
    document.getElementById("dear").textContent = "Dear " + guest;
    document.getElementById("gName").value = guest;
  }

  var fly = Laser.flock(document.getElementById("fly"));

  let opened = false;
  playOpening({
    root: H,
    query: q,
    butterflies: fly,
    reduced: still,
    onOpen: () => {
      opened = true;
    },
  });

  // Scroll reveals

  var rio = io
    ? new IntersectionObserver(
        function (es) {
          es.forEach(function (e) {
            if (e.isIntersecting) {
              e.target.classList.add("is-in");
              rio.unobserve(e.target);
            }
          });
        },
        { rootMargin: "0px 0px -12% 0px" },
      )
    : null;
  document.querySelectorAll(".rv,.win,.stg").forEach(function (el) {
    rio ? rio.observe(el) : el.classList.add("is-in");
  });

  var heads = [].slice.call(document.querySelectorAll(".disp--m"));
  if (!still)
    addEventListener(
      "scroll",
      function () {
        requestAnimationFrame(function () {
          heads.forEach(function (h, k) {
            var r = h.getBoundingClientRect();
            if (r.bottom < 0 || r.top > innerHeight) return;
            var p = (r.top + r.height / 2) / innerHeight - 0.5;
            h.style.setProperty("--sx", (p * (k % 2 ? -18 : 18)).toFixed(1) + "px");
          });
        });
      },
      { passive: true },
    );

  document.querySelectorAll(".head").forEach(function (h) {
    [].forEach.call(h.querySelectorAll(".rv"), function (el, k) {
      el.style.setProperty("--d", k * 0.18 + "s");
    });
  });

  // Vellum

  var inv = document.getElementById("inv"),
    vel = document.getElementById("vellum"),
    vy = 0,
    y0 = 0,
    vdrag = false,
    vOpen = false;
  function vSet(y) {
    vy = y;
    vel.style.setProperty("--vy", y + "px");
    vel.style.setProperty("--vr", ((y / vel.offsetHeight) * -6).toFixed(2) + "deg");
  }
  function vAway() {
    if (vOpen) return;
    vOpen = true;
    buzz([12, 24, 12]);
    vel.classList.remove("is-back", "is-drag");
    vel.classList.add("is-away");
    vSet(-vel.offsetHeight * 1.15);
    inv.classList.add("is-open");
    document.getElementById("invOpen").disabled = true;
    setTimeout(function () {
      vel.style.display = "none";
      fly.land(document.getElementById("perch"));
    }, 1500);
  }
  vel.addEventListener("pointerdown", function (e) {
    if (vOpen) return;
    vdrag = true;
    y0 = e.clientY - vy;
    vel.classList.add("is-drag");
    vel.classList.remove("is-back");
    try {
      vel.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  vel.addEventListener("pointermove", function (e) {
    if (!vdrag) return;
    var d = e.clientY - y0;
    vSet(d > 0 ? d * 0.25 : d);
  });
  function vUp() {
    if (!vdrag) return;
    vdrag = false;
    vel.classList.remove("is-drag");
    if (-vy > vel.offsetHeight * 0.3) vAway();
    else {
      vel.classList.add("is-back");
      vSet(0);
    }
  }
  vel.addEventListener("pointerup", vUp);
  vel.addEventListener("pointercancel", vUp);
  vel.addEventListener("click", function (e) {
    if (e.detail === 0) vAway();
  });
  vel.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      vAway();
    }
  });
  document.getElementById("invOpen").addEventListener("click", vAway);
  if (still) vAway();

  // Date card

  var pull = document.getElementById("pull"),
    pc = document.getElementById("pullCard"),
    py0 = 0,
    pdy = 0,
    pdrag = false,
    pOut = false;
  function pSet(y) {
    pdy = y;
    pc.style.setProperty("--py", y + "px");
  }
  function pDone() {
    if (pOut) return;
    pOut = true;
    pc.classList.remove("is-drag");
    pSet(0);
    pull.classList.add("is-out");
    pc.removeAttribute("tabindex");
    pc.removeAttribute("role");
    document.getElementById("pullOpen").disabled = true;
    buzz([12, 24, 12]);
    setTimeout(function () {
      document.getElementById("after").classList.add("is-on");
    }, 700);
  }
  pc.addEventListener("pointerdown", function (e) {
    if (pOut) return;
    pdrag = true;
    py0 = e.clientY - pdy;
    pc.classList.add("is-drag");
    try {
      pc.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  pc.addEventListener("pointermove", function (e) {
    if (!pdrag || pOut) return;
    var h = pc.offsetHeight,
      d = e.clientY - py0;
    pSet(Math.max(-6, Math.min(h * 0.7, d)));
    if (d > h * 0.55) {
      pdrag = false;
      pDone();
    }
  });
  function pUp() {
    if (!pdrag) return;
    pdrag = false;
    pc.classList.remove("is-drag");
    if (pdy > pc.offsetHeight * 0.32) pDone();
    else pSet(0);
  }
  pc.addEventListener("pointerup", pUp);
  pc.addEventListener("pointercancel", pUp);
  pc.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pDone();
    }
  });
  document.getElementById("pullOpen").addEventListener("click", pDone);
  if (still) pDone();

  // Countdown

  var T0 = new Date(EVENT.start + "-05:00").getTime(),
    cells = {};
  document.querySelectorAll("[data-cd]").forEach(function (b) {
    cells[b.dataset.cd] = b;
  });

  var cdK = still ? 1 : 0,
    cdT0 = 0;
  function tick() {
    var s = Math.max(0, Math.floor((T0 - Date.now()) / 1000)),
      k = cdK < 1 ? 1 - Math.pow(1 - cdK, 3) : 1;
    cells.d.textContent = Math.round(Math.floor(s / 86400) * k);
    cells.h.textContent = Math.round(Math.floor((s % 86400) / 3600) * k);
    cells.m.textContent = Math.round(Math.floor((s % 3600) / 60) * k);
    cells.s.textContent = Math.round((s % 60) * k);
  }
  tick();
  setInterval(tick, 1000);
  if (io && !still)
    new IntersectionObserver(
      function (es, o) {
        if (!es[0].isIntersecting) return;
        o.disconnect();
        cdT0 = performance.now();
        (function run(now) {
          cdK = Math.min(1, (now - cdT0) / 1600);
          tick();
          if (cdK < 1) requestAnimationFrame(run);
        })(cdT0);
      },
      { threshold: 0.5 },
    ).observe(document.getElementById("cd"));
  else cdK = 1;

  // Map and calendar

  var mq = encodeURIComponent(EVENT.map || EVENT.place),
    mapEl = document.getElementById("map");
  mapEl.addEventListener("load", function () {
    if (mapEl.src.indexOf("google") > -1) mapEl.classList.add("is-ready");
  });
  function loadMap() {
    if (mapEl.dataset.on || navigator.onLine === false) return;
    mapEl.dataset.on = 1;
    mapEl.src = "https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s" + mq + "!6i15";
  }
  if (io)
    new IntersectionObserver(
      function (es, o) {
        if (es[0].isIntersecting) {
          loadMap();
          o.disconnect();
        }
      },
      { rootMargin: "1500px 0px" },
    ).observe(mapEl);
  else loadMap();
  document.getElementById("route").href =
    "https://www.google.com/maps/dir/?api=1&destination=" + mq;
  var isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent),
    gd = function (d) {
      return d.replace(/[-:]/g, "").slice(0, 15);
    };
  var gUrl =
    "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
    encodeURIComponent(EVENT.title) +
    "&dates=" +
    gd(EVENT.start) +
    "/" +
    gd(EVENT.end) +
    "&ctz=America%2FNew_York&location=" +
    encodeURIComponent(EVENT.place);
  document.getElementById("calAdd").addEventListener("click", function () {
    if (isApple) location.href = "wedding.ics";
    else window.open(gUrl, "_blank", "noopener");
  });

  // Timeline

  var plan = document.getElementById("plan"),
    rail = plan.querySelector(".plan__rail"),
    pis = [].slice.call(plan.querySelectorAll(".pi")),
    pSm = 0,
    pT = 0,
    pRaf = 0;
  function pDraw() {
    pSm += (pT - pSm) * 0.1;
    if (Math.abs(pT - pSm) < 0.001) pSm = pT;
    rail.style.setProperty("--p", pSm.toFixed(4));
    var rr = rail.getBoundingClientRect(),
      y = rr.top + rr.height * pSm;
    pis.forEach(function (el) {
      el.classList.toggle("is-lit", el.getBoundingClientRect().top + 8 <= y);
    });
    pRaf = pSm !== pT ? requestAnimationFrame(pDraw) : 0;
  }
  function pTick() {
    if (still) {
      pT = 1;
      pSm = 0.999;
    } else {
      var r = rail.getBoundingClientRect();
      pT = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height));
    }
    if (!pRaf) pRaf = requestAnimationFrame(pDraw);
  }
  addEventListener("scroll", pTick, { passive: true });
  pTick();

  // Sequin swatches

  var chips = [].slice.call(document.querySelectorAll(".chip")),
    chipOn = false;
  chips.forEach(function (ch) {
    var c = ch.querySelector("canvas"),
      w = 120,
      hh = 184,
      base = ch.dataset.c.split(",").map(Number),
      S = [],
      R = 6.2;
    c.width = w;
    c.height = hh;
    for (var y = -R, row = 0; y < hh + R; y += R * 1.62, row++)
      for (var x = (row % 2 ? R * 0.94 : 0) - R; x < w + R; x += R * 1.88)
        S.push({
          x: x,
          y: y,
          l: 0.25 + Math.random() * 0.75,
          ph: Math.random() * 6.28,
          f: 0.4 + Math.random() * 1.4,
        });
    ch.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        ch.click();
      }
    });
    ch._S = S;
    ch._g = c.getContext("2d");
    ch._b = base;
    ch._R = R;
    ch.addEventListener("click", function () {
      ch._fl = performance.now();
      buzz(8);
      if (!chipOn) {
        chipOn = true;
        requestAnimationFrame(chipDraw);
        setTimeout(function () {
          chipOn = false;
        }, 1300);
      }
    });
  });
  function chipDraw(now) {
    var t = now / 1000;
    chips.forEach(function (ch) {
      var g = ch._g,
        b = ch._b,
        R = ch._R,
        boost = ch._fl ? Math.max(0, 1 - (now - ch._fl) / 1100) : 0;
      g.fillStyle =
        "rgb(" +
        b.map(function (v) {
          return Math.round(v * 0.25);
        }) +
        ")";
      g.fillRect(0, 0, 120, 184);
      ch._S.forEach(function (s) {
        var l = s.l * (0.75 + 0.25 * Math.sin(t * s.f + s.ph)),
          fl = Math.max(
            Math.pow(Math.max(0, Math.sin(t * s.f * 0.6 + s.ph * 3)), 40),
            boost * Math.pow(Math.random(), 3),
          );
        var k = 0.35 + l * 0.9;
        g.fillStyle =
          "rgb(" +
          b.map(function (v) {
            return Math.min(255, Math.round(v * k + fl * 200));
          }) +
          ")";
        g.beginPath();
        g.arc(s.x, s.y, R * 0.92, 0, 6.29);
        g.fill();
        g.fillStyle = "rgba(255,255,255," + (0.08 + l * 0.22 + fl * 0.7).toFixed(3) + ")";
        g.beginPath();
        g.arc(s.x - R * 0.3, s.y - R * 0.3, R * 0.32, 0, 6.29);
        g.fill();
        g.fillStyle = "rgba(0,0,0,.35)";
        g.beginPath();
        g.arc(s.x, s.y, R * 0.14, 0, 6.29);
        g.fill();
      });
    });
    if (chipOn && !still) requestAnimationFrame(chipDraw);
  }
  chipDraw(performance.now());
  if (io)
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !chipOn) {
        chipOn = true;
        requestAnimationFrame(chipDraw);
      } else if (!v) chipOn = false;
    }).observe(document.getElementById("chips"));

  // Butterfly finale

  var relB = document.getElementById("release");
  function release() {
    var r = relB.getBoundingClientRect();
    fly.burst(r.left + r.width / 2, r.top, 12);
    buzz([10, 20, 10, 20, 10]);
  }
  relB.addEventListener("click", release);

  // Local RSVP preview and ticket

  var rbox = document.getElementById("rsvpBox"),
    form = document.getElementById("form"),
    rT = document.getElementById("rsvpT");
  function field(id, bad) {
    document.getElementById(id + "Err").hidden = !bad;
  }
  form.addEventListener("change", function (e) {
    if (e.target.name === "come") {
      rbox.dataset.come = e.target.value;
      field("come", false);
    }
  });
  form.name.addEventListener("input", function () {
    if (form.name.value.trim()) {
      field("gName", false);
      form.name.setAttribute("aria-invalid", "false");
    }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = form.name.value.trim(),
      come = (form.querySelector("[name=come]:checked") || {}).value;
    form.name.setAttribute("aria-invalid", name ? "false" : "true");
    field("gName", !name);
    field("come", !come);
    if (!name) {
      form.name.focus();
      return;
    }
    if (!come) {
      form.querySelector("[name=come]").focus();
      return;
    }
    var data = { name: name, come: come, at: new Date().toISOString() };
    new FormData(form).forEach(function (v, k) {
      if (k === "name" || k === "come" || !v || (come !== "yes" && !["phone", "msg"].includes(k)))
        return;
      data[k] = data[k] ? [].concat(data[k], v) : v;
    });

    let saved = false;
    try {
      sessionStorage.setItem("starlight-preview", JSON.stringify(data));
      saved = true;
    } catch {}
    rT.innerHTML =
      come === "yes"
        ? "See you<br>there"
        : come === "no"
          ? "We will<br>miss you"
          : "We will<br>wait for you";
    document.getElementById("doneP").textContent = saved
      ? "Preview only. Your reply is saved in this tab."
      : "Preview only. Your reply has not been sent.";
    var tkt = document.getElementById("ticket"),
      tks = document.getElementById("tkSave"),
      yes = come === "yes";
    tkt.hidden = !yes;
    tks.hidden = !yes;
    if (yes) {
      document.getElementById("tkName").textContent = name;
      var extra = data.plus ? "with " + data.plus : "";
      document.getElementById("tkPlus").textContent = extra;
      window.vbTicket = { name: name, plus: extra };
      buzz([20, 40, 20]);
    }
    rbox.classList.add("is-sent");
    dockSync();
    document.getElementById("done").focus();
    rT.scrollIntoView({ block: "start" });
  });

  document.getElementById("tkSave").addEventListener("click", function () {
    var t = window.vbTicket;
    if (!t) return;
    var W = 1080,
      Hh = 1500,
      c = document.createElement("canvas");
    c.width = W;
    c.height = Hh;
    var x = c.getContext("2d");
    x.fillStyle = "#0a0a0b";
    x.fillRect(0, 0, W, Hh);
    x.fillStyle = "#ece6da";
    x.fillRect(150, 150, 780, 1200);
    x.fillStyle = "#7d6a45";
    x.textAlign = "center";
    x.font = '500 26px "DM Sans",sans-serif';
    x.fillText("A D M I T", W / 2, 300);
    x.fillStyle = "#17150f";
    x.font = '400 84px "Poiret One",serif';
    x.fillText(t.name.toUpperCase(), W / 2, 440, 700);
    x.font = '300 34px "DM Sans",sans-serif';
    x.fillStyle = "#5c5446";
    if (t.plus) x.fillText(t.plus, W / 2, 510, 700);
    x.font = '500 22px "DM Sans",sans-serif';
    x.fillStyle = "#7d6a45";
    x.fillText("DATE", W / 2, 700);
    x.fillText("TIME", W / 2, 860);
    x.fillText("PLACE", W / 2, 1020);
    x.fillStyle = "#17150f";
    x.font = '400 58px "Poiret One",serif';
    x.fillText("31.12.2027", W / 2, 770);
    x.fillText("7:00 PM", W / 2, 930);
    x.font = '400 46px "Poiret One",serif';
    x.fillText("BELVEDERE HOUSE", W / 2, 1090, 700);
    x.font = '400 52px "Poiret One",serif';
    x.fillText("VIVIENNE & JULIAN", W / 2, 1260, 700);
    c.toBlob(function (blob) {
      if (!blob) return;
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = "wedding-ticket.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, "image/png");
  });
  document.getElementById("again").addEventListener("click", function () {
    rbox.classList.remove("is-sent");
    rT.innerHTML = "Will you<br>join us?";
    dockSync();
    form.name.focus();
  });

  // Floating reply link

  var dock = document.getElementById("dock"),
    letter = document.getElementById("letter"),
    rsvp = document.getElementById("rsvp"),
    rsvpVis = false;
  function dockSync() {
    var past = letter.getBoundingClientRect().bottom < innerHeight * 0.5;
    dock.classList.toggle(
      "is-on",
      opened && past && !rsvpVis && !rbox.classList.contains("is-sent"),
    );
  }
  addEventListener(
    "scroll",
    function () {
      requestAnimationFrame(dockSync);
    },
    { passive: true },
  );
  if (io)
    new IntersectionObserver(function (es) {
      rsvpVis = es[0].isIntersecting;
      dockSync();
    }).observe(rsvp);
})();
