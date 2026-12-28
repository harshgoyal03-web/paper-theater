// The film is a single continuous shot. Drive reveals from media time, even after buffering.
function playOpening({ root, query, butterflies, reduced, onOpen }) {
  const hero = document.getElementById("hero");
  const film = document.getElementById("film");
  const cover = document.getElementById("cover");
  const replay = document.getElementById("replay");
  const mic = document.getElementById("mic");
  const meter = document.getElementById("meter");
  const NAMES_AT = 8.5,
    DANCE_AT = 11.5;
  const dance = query.has("dance");
  const net = navigator.connection;
  const waitForTap = !dance && (net?.saveData || /2g|3g/.test(net?.effectiveType));
  const skip = query.has("open") || (reduced && !dance);
  let opened = false,
    named = false,
    started = false,
    finished = false;
  let autoTimer,
    retryTimer,
    stream,
    audio,
    decoder,
    blocked = false;

  function stopListening() {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (audio && audio.state !== "closed") audio.close().catch(() => {});
    audio = stream = null;
  }
  function dismiss(immediate = false) {
    if (opened) return;
    opened = true;
    onOpen();
    clearTimeout(autoTimer);
    stopListening();
    cover.classList.add(immediate ? "is-gone" : "is-going");
    cover.inert = true;
    setTimeout(() => cover.classList.add("is-gone"), 700);
    film.defaultPlaybackRate = film.playbackRate = 1;
    if (decoder) decoder.rate = 1;
  }
  function names() {
    if (named) return;
    named = true;
    dismiss();
    root.classList.add("is-names");
    root.classList.remove("is-intro");
    setTimeout(() => butterflies.start(), 4000);
  }
  function showFrame(t) {
    if (finished) return;
    started = true;
    hero.classList.add("is-film");
    if (t >= NAMES_AT - 0.5) dismiss();
    if (t >= NAMES_AT) names();
  }
  function finish() {
    clearTimeout(retryTimer);
    if (decoder) decoder.stop = true;
    finished = true;
    film.pause();
    dismiss(true);
    names();
    hero.classList.add("is-still", "is-film");
    replay.hidden = false;
  }
  function fallback() {
    if (finished || decoder) return;
    if (!opened) {
      blocked = true;
      return;
    }
    film.pause();
    if (location.protocol === "file:" || dance || film.currentTime > 1 || !window.VideoDecoder)
      return finish();
    decoder = decode("cover-v5", {
      rate: 1,
      start: () => hero.classList.add("is-seq"),
      frame: showFrame,
      end: finish,
      fail: finish,
    });
    if (!decoder) finish();
  }
  function play() {
    if (finished || decoder) return;
    film
      .play()
      .then(() => {
        blocked = false;
      })
      .catch(fallback);
  }
  function enter() {
    if (opened) return;
    dismiss();
    if (blocked || film.paused) play();
  }
  function startDance() {
    dismiss(true);
    names();
    replay.hidden = true;
    finished = false;
    hero.classList.add("is-film", "is-still");
    hero.classList.remove("is-seq");
    decoder = null;
    film.currentTime = DANCE_AT;
    film.playbackRate = 1;
    film
      .play()
      .then(() => {
        if (!finished) hero.classList.remove("is-still");
      })
      .catch(finish);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      if (film.paused || film.readyState < 2) finish();
    }, 6000);
  }
  replay.addEventListener("click", startDance);
  cover.addEventListener("click", (e) => {
    if (!e.target.closest("#mic")) enter();
  });
  cover.addEventListener("keydown", (e) => {
    if (e.target === cover && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      enter();
    }
  });
  film.addEventListener("playing", () => showFrame(film.currentTime));
  film.addEventListener("timeupdate", () => {
    if (!film.seeking && film.currentTime > 0) showFrame(film.currentTime);
  });
  film.addEventListener("ended", finish);
  film.addEventListener("error", finish);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopListening();
    else if ((!waitForTap || opened) && !finished && !decoder && film.paused && !blocked) play();
  });
  window.addEventListener("pagehide", stopListening);
  if (skip) {
    finish();
    return;
  }
  film.muted = true;
  film.defaultPlaybackRate = film.playbackRate = dance ? 1 : 0.75;
  if (dance) {
    film.preload = "auto";
    root.classList.add("direct");
    dismiss(true);
    names();
    hero.classList.add("is-still", "is-film");
    if (film.readyState >= 1) startDance();
    else film.addEventListener("loadedmetadata", startDance, { once: true });
  } else if (!waitForTap) {
    autoTimer = setTimeout(enter, 6000);
    play();
  }

  // Prevent a stalled media request from ever trapping a guest above the letter.
  let previous = -1,
    lastProgress = performance.now();
  const watchdog = setInterval(() => {
    if (finished) {
      clearInterval(watchdog);
      return;
    }
    const current = decoder ? decoder.t / 1e6 : film.currentTime;
    if ((waitForTap && !opened) || document.hidden || Math.abs(previous - current) > 0.01) {
      previous = current;
      lastProgress = performance.now();
    } else if (performance.now() - lastProgress > 8500) {
      finish();
      clearInterval(watchdog);
    } else if (opened && !decoder && film.paused && !film.ended && !blocked) play();
  }, 1000);

  // Optional breath control. Microphone samples never leave the analyser.
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!dance && query.has("blow") && AC && navigator.mediaDevices?.getUserMedia) {
    mic.hidden = false;
    document.querySelector(".cover__blow").textContent = "Blow on the stars";
    document.querySelector("#coverOr").textContent = "or touch the screen";
    mic.addEventListener("click", async (e) => {
      e.stopPropagation();
      mic.disabled = true;
      try {
        audio = new AC();
        await audio.resume();
        if (opened || !audio) return;
        const input = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        if (opened || !audio) {
          input.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = input;
        const analyser = audio.createAnalyser();
        analyser.fftSize = 1024;
        audio.createMediaStreamSource(input).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        cover.classList.add("is-mic");
        document.getElementById("coverOr").textContent = "one gentle breath is enough";
        let baseline = 0,
          frames = 0,
          amount = 0,
          prev = performance.now();
        function sense(now) {
          if (!stream || opened) return;
          analyser.getFloatTimeDomainData(samples);
          const level = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
          const elapsed = Math.min(100, now - prev);
          prev = now;
          if (frames++ < 12) baseline += level / 12;
          else {
            amount = Math.max(
              0,
              Math.min(
                1,
                amount + elapsed * (level > Math.max(0.012, baseline * 2.2) ? 1 / 150 : -0.0008),
              ),
            );
            meter.style.setProperty("--blow", amount);
            film.playbackRate = 0.75 + amount * amount * 1.2;
          }
          if (amount >= 1) enter();
          else requestAnimationFrame(sense);
        }
        requestAnimationFrame(sense);
      } catch {
        stopListening();
        mic.hidden = true;
        enter();
      }
    });
  }
  // The hosted player can decode the same movie on low-power mobile browsers.
  const cv = document.getElementById("anim");
  function decode(name, o) {
    if (!window.VideoDecoder || !window.fetch) return null;
    var st = { rate: o.rate || 1, stop: false, t: 0 };

    fetch("media/" + name + ".json")
      .then(function (r) {
        return r.json();
      })
      .then(function (m) {
        var d = atob(m.desc),
          desc = new Uint8Array(d.length);
        for (var i = 0; i < d.length; i++) desc[i] = d.charCodeAt(i);
        var cfg = { codec: m.codec, codedWidth: m.w, codedHeight: m.h, description: desc };
        return VideoDecoder.isConfigSupported(cfg).then(function (r) {
          if (!r.supported) throw 0;
          var F = m.f,
            lastF = F[F.length - 1],
            buf = new Uint8Array(lastF[0] + lastF[1] + 1024),
            have = 0,
            full = false;
          fetch("media/" + name + ".mp4")
            .then(function (res) {
              var rd = res.body && res.body.getReader && res.body.getReader();
              if (!rd)
                return res.arrayBuffer().then(function (ab) {
                  var a = new Uint8Array(ab);
                  if (a.length > buf.length) {
                    var nb = new Uint8Array(a.length);
                    nb.set(buf.subarray(0, have));
                    buf = nb;
                  }
                  buf.set(a);
                  have = a.length;
                  full = true;
                });
              (function pump() {
                rd.read()
                  .then(function (x) {
                    if (x.done) {
                      full = true;
                      return;
                    }
                    var v = x.value;
                    if (have + v.length > buf.length) {
                      var nb = new Uint8Array(((have + v.length) * 1.2) | 0);
                      nb.set(buf.subarray(0, have));
                      buf = nb;
                    }
                    buf.set(v, have);
                    have += v.length;
                    if (!st.stop) pump();
                  })
                  .catch(function () {
                    o.fail && o.fail();
                  });
              })();
            })
            .catch(function () {
              o.fail && o.fail();
            });
          var qu = [],
            k = 0,
            t0 = 0,
            lastNow = 0,
            last = lastF[2],
            done = false;
          var rr = cv.getBoundingClientRect(),
            dpr = Math.min(2, devicePixelRatio || 1),
            W = (cv.width = Math.round(rr.width * dpr)),
            Hc = (cv.height = Math.round(rr.height * dpr)),
            g = cv.getContext("2d");
          var sc = Math.max(W / m.w, Hc / m.h),
            dw = m.w * sc,
            dh = m.h * sc,
            dx = (W - dw) / 2,
            dy = (Hc - dh) / 2;
          var dec = new VideoDecoder({
            output: function (fr) {
              qu.push(fr);
            },
            error: function () {
              if (!done) {
                done = true;
                o.fail && o.fail();
              }
            },
          });
          dec.configure(cfg);
          function feed() {
            while (
              k < F.length &&
              qu.length + dec.decodeQueueSize < 12 &&
              (full || F[k][0] + F[k][1] <= have)
            ) {
              var f = F[k++];
              dec.decode(
                new EncodedVideoChunk({
                  type: f[3] ? "key" : "delta",
                  timestamp: f[2],
                  data: buf.slice(f[0], f[0] + f[1]),
                }),
              );
            }
            if (k === F.length) {
              k++;
              dec.flush().catch(function () {});
            }
          }
          (function step(now) {
            if (done) return;
            if (st.stop) {
              done = true;
              qu.forEach(function (f) {
                f.close();
              });
              try {
                dec.close();
              } catch (e) {}
              return;
            }
            feed();
            if (!t0 && qu.length) {
              t0 = now;
              lastNow = now;
              o.start && o.start();
            }
            if (t0) {
              if (qu.length || k >= F.length) st.t += Math.min(100, now - lastNow) * 1000 * st.rate;
              lastNow = now;
              var fr = null;
              while (qu.length && qu[0].timestamp <= st.t) {
                if (fr) fr.close();
                fr = qu.shift();
              }
              if (fr) {
                var ts = fr.timestamp;
                g.drawImage(fr, dx, dy, dw, dh);
                fr.close();
                o.frame && o.frame(ts / 1e6);
              }
              if (st.t > last + 40000 && k >= F.length && !qu.length) {
                done = true;
                try {
                  dec.close();
                } catch (e) {}
                o.end && o.end();
                return;
              }
            }
            requestAnimationFrame(step);
          })(performance.now());
        });
      })
      .catch(function (e) {
        o.fail && o.fail();
      });
    return st;
  }
}
