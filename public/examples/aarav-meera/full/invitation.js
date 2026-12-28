"use strict";
const one = (selector) => document.querySelector(selector);
const many = (selector) => Array.from(document.querySelectorAll(selector));
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const hero = one("#hero"),
  movie = one("#hero video"),
  music = one("audio");
music.volume = 0.58;
const sound = one("#sound"),
  auto = one("#auto");
const date = new Date("2027-01-31T10:30:00+05:30");
let opened = false,
  starting = false;

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);
movie.muted = true;
const loader = one("#loading");
function ready() {
  if (!loader.isConnected || loader.style.opacity === "0") return;
  loader.style.opacity = "0";
  setTimeout(() => loader.remove(), 420);
}
// The cover is enough to open the invitation. Fetch the film on tap.
one("#cover").decode().catch(() => {}).then(() => {
  requestAnimationFrame(() => requestAnimationFrame(ready));
});
setTimeout(ready, 4000);
movie.oncontextmenu = (event) => event.preventDefault();
function updateSound() {
  sound.classList.toggle("playing", !music.paused);
  sound.setAttribute("aria-label", music.paused ? "Play music" : "Mute music");
}
music.onplay = music.onpause = updateSound;
sound.onclick = () =>
  music.paused ? music.play().catch(updateSound) : music.pause();

function begin() {
  if (starting || opened) return;
  starting = true;
  movie.muted = true;
  movie.playsInline = true;
  const playback = movie.play();
  music.play().catch(updateSound);
  playback
    .then(() => {
      opened = true;
      document.body.classList.add("playing-intro");
      ready();
      document.documentElement.classList.remove("sealed");
      movie.removeAttribute("role");
      movie.removeAttribute("tabindex");
      movie.removeAttribute("aria-label");
      auto.parentElement.hidden = false;
      // Keep the original still in place until the first frame has been painted.
      const dismiss = () => (one("#cover").hidden = true);
      if (movie.requestVideoFrameCallback)
        movie.requestVideoFrameCallback(dismiss);
      else requestAnimationFrame(() => requestAnimationFrame(dismiss));
      setTimeout(startTour, 10000);
      function watch() {
        if (movie.currentTime >= 6 || movie.ended) revealCouple();
        else requestAnimationFrame(watch);
      }
      watch();
    })
    .catch(() => {
      starting = false;
      music.pause();
      notify("Tap to open");
    });
}
movie.onclick = begin;
movie.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    begin();
  }
};
movie.onended = revealCouple;

const appear = new IntersectionObserver((entries) => {
  for (const entry of entries)
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      appear.unobserve(entry.target);
    }
});
many(".appear").forEach((el) => appear.observe(el));

// Automatic tour. The first stop is the welcome message, ten seconds after opening.
let running = false,
  paused = false,
  finished = false,
  holding = false,
  timeout,
  frame,
  interacting = false;
const hint = document.createElement("span");
hint.id = "hint";
hint.textContent = "Tap a field to reply, or pause";
hint.hidden = true;
auto.before(hint);
let nearReply = false;
function updateAuto() {
  auto.classList.toggle("paused", paused);
  auto.setAttribute(
    "aria-label",
    paused ? "Resume auto scroll" : "Pause auto scroll",
  );
  hint.hidden = !(running && nearReply && !paused);
}
new IntersectionObserver(
  ([entry]) => {
    nearReply = entry.isIntersecting;
    updateAuto();
  },
  { threshold: 0.25 },
).observe(one("form"));
function stopTour() {
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
}
function busy() {
  return (
    !running ||
    document.querySelector("dialog[open]") ||
    paused ||
    holding ||
    document.hidden ||
    document.activeElement.matches("input,textarea,select") ||
    !calendarList.hidden
  );
}
function schedule(delay) {
  stopTour();
  if (!busy()) timeout = setTimeout(glide, delay);
}
function startTour() {
  running = true;
  updateAuto();
  schedule(0);
}
function glide() {
  if (busy()) return;
  const h = innerHeight,
    max = document.documentElement.scrollHeight - h,
    from = scrollY;
  const steps = [];
  function stop(top, hold, words = 0) {
    const dest = clamp(Math.round(top), 0, max);
    const last = steps.at(-1);
    if (dest > (last?.dest || 0) + 8) steps.push({ dest, hold, words });
    else if (last) last.hold = Math.max(last.hold, hold);
  }
  for (const item of many(
    "[data-autoscroll-section], [data-autoscroll-flow] > :not([data-autoscroll-flow])",
  )) {
    const box = item.getBoundingClientRect();
    if (box.height < 0.2 * h) continue;
    const top = box.top + from,
      words = item.innerText.trim().split(/\s+/).length;
    if (box.height <= 0.92 * h)
      stop(top - (h - box.height) / 2, clamp(1800 + 240 * words, 3000, 9000));
    else {
      stop(top - 0.06 * h, 1500);
      stop(top + box.height - 0.94 * h, 1800, words);
    }
  }
  stop(max, 0);
  const index = steps.findIndex((s) => s.dest > from + 8);
  if (index < 0) {
    finished = paused = true;
    updateAuto();
    return;
  }
  const { dest, hold, words } = steps[index],
    dy = dest - from;
  const span = dest - (steps[index - 1]?.dest || 0);
  const ms = words
    ? clamp(240 * words, (span * 1000) / 55, span * 50) * Math.min(1, dy / span)
    : clamp(2.4 * dy, 1400, 3400);
  const start = performance.now();
  function tick(now) {
    const t = clamp((now - start) / ms, 0, 1);
    scrollTo(0, from + dy * (words ? t : (1 - Math.cos(Math.PI * t)) / 2));
    if (t < 1) frame = requestAnimationFrame(tick);
    else schedule(hold);
  }
  frame = requestAnimationFrame(tick);
}
auto.onclick = () => {
  paused = !paused;
  if (finished) {
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 8)
      scrollTo(0, 0);
    finished = false;
    paused = false;
  }
  updateAuto();
  schedule(0);
};
addEventListener(
  "pointerdown",
  (e) => {
    if (e.target.closest("[data-autoscroll-control]")) return;
    holding = true;
    interacting = false;
    stopTour();
  },
  true,
);
addEventListener("pointermove", () => {
  if (holding) interacting = true;
});
for (const type of ["pointerup", "pointercancel"])
  addEventListener(
    type,
    () => {
      if (!holding) return;
      holding = false;
      schedule(interacting || type === "pointercancel" ? 2500 : 900);
    },
    true,
  );
for (const type of ["wheel", "touchmove", "focusin", "focusout"])
  addEventListener(type, () => schedule(2500), { passive: true });
addEventListener("keydown", (e) => {
  if (
    ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(
      e.key,
    )
  )
    schedule(2500);
});
document.addEventListener("visibilitychange", () => schedule(1000));


const desk = one('#desk');
const sheets = ['November','December','January'].map((month,i)=>{
 const leaf=document.createElement('span');
 leaf.className='leaf';
 leaf.setAttribute('aria-hidden','true');
 const first=new Date(2026,10+i,1);
 const days=new Date(2026,11+i,0).getDate();
 const gap=(first.getDay()+6)%7;
 const ring='<svg viewBox="0 0 46 36" aria-hidden="true"><path pathLength="1" d="M37 6C17 -3 -3 11 4 25S46 33 43 15Q41 2 18 5"/></svg>';
 leaf.innerHTML='<span class="month">'+month+'</span><span class="year">'+first.getFullYear()+'</span><span class="days">'+
 'Mo Tu We Th Fr Sa Su'.split(' ').map(d=>'<b>'+d+'</b>').join('')+
 '<i></i>'.repeat(gap)+Array.from({length:days},(_,n)=>'<span>'+ (n+1)+(i===2 && n===30?ring:'')+'</span>').join('')+'</span>';
 leaf.style.zIndex=3-i;
 desk.append(leaf);
 return leaf;
});
function flipCalendar(){
 desk.classList.remove('landed');
 sheets.forEach(page=>page.getAnimations().forEach(a=>a.cancel()));
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 sheets.slice(0,2).forEach((page,i)=>page.animate([
 {transform:'rotateX(0)',opacity:1},{transform:'rotateX(86deg)',opacity:1,offset:.66},
 {transform:'rotateX(140deg)',opacity:0}],{duration:850,delay:300+i*570,fill:'both',easing:'ease-in-out'}));
 }
 void desk.offsetWidth;
 desk.classList.add('landed');
}
const bookObserver=new IntersectionObserver(entries=>{
 if(entries.some(e=>e.isIntersecting)){bookObserver.disconnect();flipCalendar()}
},{threshold:.38});
bookObserver.observe(desk);
desk.onclick=flipCalendar;

// Photos and countdown.
const photos = many(".slide"),
  dots = many("#dots span");
let slideIndex = 0,
  swipeX,
  slideTimer;
function showPhoto(i) {
  slideIndex = (i + photos.length) % photos.length;
  photos.forEach((el, j) => {
    const active = j === slideIndex;
    el.classList.toggle("current", active);
    dots[j].className =
      "h-2 rounded-full transition-all " +
      (active ? "bg-primary w-4" : "bg-foreground/30 w-2");
  });
  clearTimeout(slideTimer);
  slideTimer = setTimeout(() => showPhoto(slideIndex + 1), 4000);
}
showPhoto(0);
dots.forEach((dot, i) => (dot.onclick = () => showPhoto(i)));
one("#photos").onpointerdown = (e) => {
  swipeX = e.clientX;
  e.currentTarget.setPointerCapture(e.pointerId);
};
one("#photos").onpointerup = (e) => {
  if (Math.abs(swipeX - e.clientX) > 50)
    showPhoto(slideIndex + (swipeX > e.clientX ? 1 : -1));
};
function count() {
  const remaining = Math.max(0, Math.floor((date - Date.now()) / 1000));
  const values = [
    Math.floor(remaining / 86400),
    Math.floor(remaining / 3600) % 24,
    Math.floor(remaining / 60) % 60,
    remaining % 60,
  ];
  many("#countdown .tabular-nums").forEach((el, i) => {
    const value = String(values[i]).padStart(2, "0");
    if (el.textContent !== value) {
      el.textContent = value;
      el.animate(
        [
          { opacity: 0, transform: "translateY(-10px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 300 },
      );
    }
  });
}
count();
setInterval(count, 1000);

// Save the date. Times follow the invitation's local clock.
const calendar = one("#calendar"),
  calendarList = document.createElement("div");
calendarList.id = "calendar-list";
calendarList.hidden = true;
document.body.append(calendarList);
const title = "Aarav & Meera",
  place = "Gulab Haveli, Amer Road, Jaipur, Rajasthan";
const encode = encodeURIComponent;
const start = "20270131T050000Z",
  end = "20270131T080000Z";
const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Royal Grace//Invitation//EN",
  "BEGIN:VEVENT",
  "UID:20270131-aarav-meera@royal-grace",
  "DTSTAMP:" +
    new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
  "DTSTART:" + start,
  "DTEND:" + end,
  "SUMMARY:" + title,
  "LOCATION:" + place.replaceAll(",", "\\,"),
  "END:VEVENT",
  "END:VCALENDAR",
  "",
].join("\r\n");
const file = URL.createObjectURL(
  new Blob([ics], { type: "text/calendar;charset=utf-8" }),
);
const choices = [
  [
    "Google Calendar",
    "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
      encode(title) +
      "&dates=" +
      start +
      "/" +
      end +
      "&location=" +
      encode(place),
  ],
  [
    "Office 365 / Outlook",
    "https://outlook.office.com/calendar/0/deeplink/compose?subject=" +
      encode(title) +
      "&startdt=2027-01-31T05:00:00Z&enddt=2027-01-31T08:00:00Z&location=" +
      encode(place),
  ],
  [
    "Yahoo Calendar",
    "https://calendar.yahoo.com/?v=60&title=" +
      encode(title) +
      "&st=" +
      start +
      "&et=" +
      end +
      "&in_loc=" +
      encode(place),
  ],
  ["Apple Calendar", file],
  ["Other (.ics file)", file],
];
for (const [label, url] of choices) {
  const a = document.createElement("a");
  a.textContent = label;
  a.href = url;
  if (url === file) a.download = "Aarav and Meera.ics";
  else {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  a.onclick = () => toggleCalendar(false);
  calendarList.append(a);
}
calendarList.insertAdjacentHTML(
  "beforeend",
  "<small>Add this event to your calendar</small>",
);
function positionCalendar() {
  if (calendarList.hidden) return;
  const rect = calendar.getBoundingClientRect(),
    h = calendarList.offsetHeight;
  calendarList.style.top =
    (rect.bottom + h + 20 <= innerHeight
      ? rect.bottom + 12
      : Math.max(8, rect.top - h - 12)) + "px";
}
function toggleCalendar(show) {
  calendarList.hidden = !show;
  calendar.setAttribute("aria-expanded", show);
  positionCalendar();
  schedule(2500);
}
calendar.onclick = () => toggleCalendar(calendarList.hidden);
addEventListener("pointerdown", (e) => {
  if (
    !calendarList.hidden &&
    !calendarList.contains(e.target) &&
    !calendar.contains(e.target)
  )
    toggleCalendar(false);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleCalendar(false);
});
addEventListener("resize", positionCalendar);
addEventListener("scroll", positionCalendar);

let noticeTimer;
function notify(text) {
  const el = one("#notice");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (el.hidden = true), 3500);
}
one("#attendance").onchange = () => {
  one("#guests").hidden = one("#attendance").value !== "yes";
  one("#guest-count").disabled = one("#guests").hidden;
};
one("#rsvp form").onsubmit = (e) => {
  e.preventDefault();
  if (!one("#guest-name").value.trim())
    return notify("Please enter your name.");
  replyOnWhatsApp();
};

// Names live only in the URL fragment and are rendered as plain text.
const invitedName = (value) =>
  Array.from(
    (value || "")
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
      .trim()
      .replace(/\s+/g, " "),
  )
    .slice(0, 48)
    .join("");
const shareBox = one("#share-box"),
  menu = one("#menu");
const home = new URL(one('meta[property="og:url"]').content);
const getName = () =>
  invitedName(
    new URLSearchParams(location.hash.slice(1)).get("to") ||
      new URLSearchParams(location.search).get("to"),
  );
const waLink = (message) =>
  "https://wa.me/?text=" + encodeURIComponent(message);
function setGuest() {
  const guest = getName();
  one("#guest-card").hidden = !guest;
  one("#guest-card strong").textContent = guest;
  one("#dear").hidden = !guest;
  one("#dear").textContent = "Dear " + guest + ",";
  one("#recipient").value = guest;
  if (guest && !one("#guest-name").value) one("#guest-name").value = guest;
  refreshLink();
}
function refreshLink() {
  const guest = invitedName(one("#recipient").value);
  const url = new URL(home);
  if (guest) url.hash = "to=" + encodeURIComponent(guest);
  const greeting = guest ? "Dear " + guest + "," : "Dear friends and family,";
  one("#personal-link").value = url.href;
  one("#salutation").textContent =
    greeting + " join us in Jaipur for our wedding!";
  one("#wa").href = waLink(
    greeting +
      " 🌸\n\nWe’d love to celebrate our wedding with you in Jaipur on Sunday, 31 January 2027. Tap the doors to open your invitation.\n\nWith love,\nAarav & Meera\n\n" +
      url.href,
  );
  one("#copy").textContent = "Copy link";
}
one("#recipient").oninput = refreshLink;
one("#personal-link").onclick = (e) => e.target.select();
one("#copy").onclick = async () => {
  const field = one("#personal-link");
  try {
    await navigator.clipboard.writeText(field.value);
    one("#copy").textContent = "Copied!";
  } catch {
    field.select();
    one("#copy").textContent = document.execCommand("copy")
      ? "Copied!"
      : "Select & copy";
  }
};
function replyOnWhatsApp() {
  const attending = one("#attendance").value === "yes";
  const name = one("#guest-name").value.trim();
  const wishes = one("#wishes").value.trim();
  const message =
    "Dear Aarav & Meera,\n" +
    (attending
      ? "I’ll be there for your wedding in Jaipur!\nGuests attending: " +
        (one("#guest-count").value || 1)
      : "I’m sorry I won’t be able to attend.") +
    (wishes ? "\n" + wishes : "") +
    "\nWith love, " +
    name;
  window.open(waLink(message), "_blank", "noopener,noreferrer");
}
function openPanel(panel) {
  stopTour();
  panel.showModal();
  panel.querySelector(".dismiss").focus({ preventScroll: true });
}
for (const panel of [shareBox, menu]) {
  panel.querySelector(".dismiss").onclick = () => panel.close();
  panel.addEventListener("click", (e) => {
    if (e.target !== panel) return;
    const b = panel.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      panel.close();
  });
  panel.onclose = () => schedule(3500);
}
one("#invite").onclick = () => openPanel(shareBox);
one("#guide").onclick = () => openPanel(menu);
one("#replay").onclick = () => location.reload();
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
for (const btn of many("[data-jump]"))
  btn.onclick = () => {
    menu.close();
    paused = true;
    stopTour();
    updateAuto();
    document
      .getElementById(btn.dataset.jump)
      .scrollIntoView({
        behavior: reduce.matches ? "instant" : "smooth",
        block: "center",
      });
  };
function shower(amount) {
  if (reduce.matches) return;
  const stage = one("#petals");
  for (let i = 0; i < amount; i++) {
    const petal = document.createElement("i");
    petal.style.left = Math.random() * 100 + "%";
    petal.style.background = [
      "#dc9b58",
      "#fce4ad",
      "#ca6460",
      "#ebb0a7",
      "#fbebcd",
    ][i % 5];
    stage.append(petal);
    const drift = Math.random() * 140 - 70;
    const anim = petal.animate(
      [
        { transform: "translate3d(0,-5vh,0) rotate(0deg)", opacity: 0 },
        {
          transform:
            "translate3d(" +
            drift +
            "px,26vh,0) rotateX(140deg) rotateZ(170deg)",
          opacity: 0.87,
          offset: 0.28,
        },
        {
          transform:
            "translate3d(" +
            -drift * 0.5 +
            "px,66vh,0) rotateX(340deg) rotateZ(350deg)",
          opacity: 0.68,
          offset: 0.65,
        },
        {
          transform:
            "translate3d(" +
            drift +
            "px,105vh,0) rotateX(480deg) rotateZ(620deg)",
          opacity: 0,
        },
      ],
      {
        duration: 3200 + Math.random() * 2300,
        delay: Math.random() * 1500,
        easing: "ease-in",
      },
    );
    anim.onfinish = () => petal.remove();
  }
}
function revealCouple() {
  if (hero.classList.contains("revealed")) return;
  hero.classList.add("revealed");
  one("#guide").hidden = false;
  shower(28);
}
one("#scroll-cue").onclick = () => {
  one("#welcome").scrollIntoView({ behavior: "smooth", block: "center" });
  schedule(5000);
};
one("#scroll-cue").setAttribute("role", "button");
one("#scroll-cue").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") one("#scroll-cue").click();
};
movie.addEventListener("ended", () => (one("#scroll-cue").tabIndex = 0));
one("#album").tabIndex = 0;
one("#album").setAttribute(
  "aria-label",
  "Photo album. Use left and right arrow keys to change photos.",
);
one("#album").onkeydown = (e) => {
  if (e.key === "ArrowLeft") showPhoto(slideIndex - 1);
  if (e.key === "ArrowRight") showPhoto(slideIndex + 1);
};
one("#slideshow").insertAdjacentHTML(
  "afterbegin",
  '<h2 class="album-title">Our moments</h2>',
);
setGuest();
window.addEventListener("hashchange", setGuest);

if (window.self !== window.top && new URLSearchParams(location.search).has('preview')) {
 opened = true;
 ready();
 document.documentElement.classList.remove('sealed');
 document.body.classList.add('playing-intro');
 movie.onclick=null;
 movie.onkeydown=null;
 movie.removeAttribute('tabindex');
 movie.removeAttribute('role');
 if (!navigator.connection?.saveData && !/2g|3g/.test(navigator.connection?.effectiveType)) {
   movie.addEventListener('seeked', () => { one('#cover').hidden = true; }, {once:true});
   movie.currentTime=8;
 }
 revealCouple();
}
