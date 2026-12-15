// The page that plays a YouTube lesson with our own player look. The website shows it in an iframe (srcDoc) and
// the mobile app in a WebView; mobile/src/lib/youtubePlayerPage.js is a copy of this file (a test keeps the two the
// same). It is styled like the player of uploaded videos (Bunny): the controls lie over the bottom of the picture on
// a soft dark fade (thin progress line, play, elapsed time, volume, settings, full screen) and a round purple play
// button shows in the middle while paused. They fade away while the video plays.
//
// YouTube's own controls are switched off (controls=0). The frame is made much taller than the box, so only the
// picture shows, and a see-through layer over it takes the clicks, so none of YouTube's title, logo or share icons
// show. Before the video starts, and again when it has ended, a picture of the video is shown instead of YouTube's
// player; YouTube's player is only loaded when the student presses play.
//
// It tells whoever shows it when the video ended: a message { type: "ap-youtube", event: "ended" } to the parent
// page, and the text "ended" to a React Native WebView.

// Nothing sits under the picture any more: the page is exactly 16:9. (Kept so the hosts need no other change.)
export const BAR_HEIGHT = 0;
const ACCENT = "#5354fe";
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const STYLE = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;background:#000;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none}
#app{height:100%}
#stage{position:relative;height:100%;background:#000;overflow:hidden}
#app.idle #stage{cursor:none}
/* YouTube swaps the #player div for the frame itself. The frame is ten times taller than the box and centred, so only the middle (the picture) shows; YouTube's title, logo and share icons fall outside. */
#player{position:absolute;left:0;top:-450%;width:100%;height:1000%;border:0}
#blocker{position:absolute;inset:0;cursor:pointer}
#poster{position:absolute;inset:0;background:#000;cursor:pointer}
#poster img{width:100%;height:100%;object-fit:cover;display:block}
#big{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:${ACCENT};display:none;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.4)}
#big svg{width:30px;height:30px;fill:#fff}
#error{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:24px;text-align:center;font-size:14px;line-height:1.5;color:#cbd5e1}
#bar{position:absolute;left:0;right:0;bottom:0;padding:40px 20px 8px;background:linear-gradient(to top,rgba(0,0,0,.7),rgba(0,0,0,0));pointer-events:none;transition:opacity .25s}
#app.idle #bar{opacity:0}
#seek{position:relative;height:16px;display:flex;align-items:center;cursor:pointer;touch-action:none;pointer-events:auto}
#track{position:relative;width:100%;height:3px;border-radius:2px;background:rgba(255,255,255,.35)}
#buf,#done{position:absolute;left:0;top:0;height:100%;border-radius:2px;width:0}
#buf{background:rgba(255,255,255,.35)}
#done{background:${ACCENT}}
#dot{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:${ACCENT};left:0;opacity:0;transition:opacity .12s}
#seek:hover #dot,#seek.drag #dot,#seek:focus-visible #dot{opacity:1}
#seek:hover #track,#seek.drag #track{height:5px}
#row{display:flex;align-items:center;gap:2px;height:38px}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 6px;border-radius:8px;cursor:pointer;color:#fff;pointer-events:auto}
button:hover,button:focus-visible{background:rgba(255,255,255,.18)}
button.on{background:${ACCENT}}
button svg{width:22px;height:22px;fill:currentColor}
#time{font-size:13px;font-weight:700;padding:0 10px;white-space:nowrap;font-variant-numeric:tabular-nums;pointer-events:auto}
.sp{flex:1}
#vol{display:flex;align-items:center;pointer-events:auto}
#volr{-webkit-appearance:none;appearance:none;width:84px;height:4px;border-radius:2px;margin:0 6px 0 2px;outline:none;cursor:pointer;background:linear-gradient(to right,${ACCENT} var(--v,100%),rgba(255,255,255,.3) var(--v,100%))}
#volr::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:#fff;border:0}
#volr::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:0}
#menu{position:absolute;right:56px;bottom:52px;min-width:160px;padding:6px;border-radius:10px;background:#fff;color:#334155;box-shadow:0 6px 24px rgba(0,0,0,.35);display:none;font-size:13px;font-weight:600;pointer-events:auto}
#menu.open{display:block}
#menu h4{margin:0;padding:8px 10px 6px;font-size:12px;font-weight:700;color:#868d96;text-transform:uppercase;letter-spacing:.04em}
#menu .item{all:unset;display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;box-sizing:border-box;height:34px;padding:0 10px;border-radius:8px;cursor:pointer;color:#334155;font-size:13px;font-weight:600}
#menu .item:hover,#menu .item:focus-visible{background:#f1f5f9}
#menu .item.sel{color:${ACCENT}}
#menu .item svg{width:16px;height:16px;fill:${ACCENT}}
@media (max-width:520px){#volr{display:none}#bar{padding:32px 10px 4px}#big{width:52px;height:52px;margin:-26px 0 0 -26px}}
`;

const BODY = `
<div id="app">
  <div id="stage">
    <div id="player"></div><div id="blocker"></div><div id="poster"><img id="thumb" alt=""></div><div id="error"></div>
    <div id="big"></div>
    <div id="bar">
      <div id="seek" role="slider" aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"><div id="track"><div id="buf"></div><div id="done"></div><div id="dot"></div></div></div>
      <div id="row">
        <button id="play" aria-label="Play"></button>
        <span class="sp"></span>
        <span id="time">00:00</span>
        <span id="vol"><button id="mute" aria-label="Mute"></button><input id="volr" type="range" min="0" max="100" value="100" aria-label="Volume"></span>
        <button id="gear" aria-label="Settings" aria-haspopup="true"></button>
        <button id="full" aria-label="Full screen"></button>
      </div>
      <div id="menu" role="menu"></div>
    </div>
  </div>
</div>`;

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M12 5V2L7 6.5 12 11V8a5 5 0 1 1-5 5H5a7 7 0 1 0 7-8z"/></svg>',
  volume: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.9 7.9 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.9 7.9 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .2.3.4.5.4h4c.2 0 .5-.2.5-.4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
  muted: '<svg viewBox="0 0 24 24"><path d="M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.4 2.4c.1-.2.1-.4.1-.6zM19 12a6.9 6.9 0 0 1-.9 3.4l1.5 1.5A9 9 0 0 0 21 12a9 9 0 0 0-7-8.8v2.1A7 7 0 0 1 19 12zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.2 4.2c-.7.5-1.4.9-2.2 1.1v2.1a9 9 0 0 0 3.6-1.8l2.1 2.1 1.3-1.3L12 8.3zM12 4 9.9 6.1 12 8.2z"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7zM5 10h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z"/></svg>',
  exit: '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5zM8 8H5v2h5V5H8zm6 11h2v-3h3v-2h-5zm2-11V5h-2v5h5V8z"/></svg>',
};

// Runs inside the page. VIDEO and ORIGIN are put in front of it by buildYouTubePlayerPage.
const SCRIPT = `
var ICON = ${JSON.stringify(ICON)};
var $ = function (id) { return document.getElementById(id); };
var player = null, started = false, ready = false, finished = false, state = -1, duration = 0, dragging = false, RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
function tell(event) {
  try { if (window.parent !== window) window.parent.postMessage({ type: "ap-youtube", event: event }, "*"); } catch (e) {}
  if (event === "ended" && window.ReactNativeWebView) window.ReactNativeWebView.postMessage("ended");
}
function fmt(s) {
  s = Math.max(0, Math.floor(s || 0));
  var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ":" : "") + (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x;
}
// The round play button in the middle: while the picture waits to be played, and while paused.
function bigUpdate() {
  var waiting = $("poster").style.display !== "none";
  var paused = ready && !(state === 1 || state === 3);
  $("big").style.display = (waiting || paused) && $("error").style.display !== "flex" ? "flex" : "none";
}
// The controls fade away while the video plays and the pointer is still.
var idleTimer = null;
function wake() {
  $("app").classList.remove("idle");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(function () {
    if (ready && (state === 1 || state === 3) && !$("menu").classList.contains("open") && !dragging) $("app").classList.add("idle");
  }, 2500);
}
function fail(text) { hidePoster(); $("error").textContent = text; $("error").style.display = "flex"; $("player").style.visibility = "hidden"; }
function paint() {
  bigUpdate();
  if (!ready) return;
  var t = player.getCurrentTime() || 0;
  duration = player.getDuration() || duration;
  var pct = duration ? Math.min(100, (t / duration) * 100) : 0;
  if (!dragging) {
    $("done").style.width = pct + "%";
    $("dot").style.left = pct + "%";
    $("time").textContent = fmt(t);
    $("seek").setAttribute("aria-valuenow", String(Math.round(pct)));
  }
  $("buf").style.width = Math.min(100, (player.getVideoLoadedFraction() || 0) * 100) + "%";
  var playing = state === 1 || state === 3;
  $("play").innerHTML = finished ? ICON.replay : playing ? ICON.pause : ICON.play;
  $("play").setAttribute("aria-label", finished ? "Replay" : playing ? "Pause" : "Play");
}
function showPoster() { $("poster").style.display = "block"; bigUpdate(); }
function hidePoster() { $("poster").style.display = "none"; bigUpdate(); }
// Loads YouTube's player the first time, and starts the video from the beginning when it is already loaded.
function begin() {
  // The poster stays until the video really plays (see onStateChange): a phone may refuse to autoplay, and then
  // YouTube's own red play button would show. The next tap on the poster is a direct press, which is allowed to play.
  if (!started) {
    started = true;
    if (window.YT && YT.Player) window.onYouTubeIframeAPIReady();
    else {
      var s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = function () { showPoster(); started = false; fail("The video could not be loaded. Check your connection and try again."); };
      document.head.appendChild(s);
    }
  } else if (ready) {
    if (finished) { finished = false; player.seekTo(0, true); }
    player.playVideo();
  }
}
function toggle() {
  if (!started || ($("poster").style.display !== "none" && finished)) { begin(); return; }
  if (!ready) return;
  if (state === 1 || state === 3) player.pauseVideo(); else player.playVideo();
}
function skip(by) { if (ready) player.seekTo(Math.max(0, Math.min(duration || 1e9, player.getCurrentTime() + by)), true); }
function seekTo(clientX) {
  var box = $("track").getBoundingClientRect();
  var f = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
  $("done").style.width = f * 100 + "%";
  $("dot").style.left = f * 100 + "%";
  $("time").textContent = fmt(f * duration);
  return f * duration;
}
var fsOn = function () { return document.fullscreenElement || document.webkitFullscreenElement; };
function fullscreen() {
  var el = document.documentElement;
  if (fsOn()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  else { (el.requestFullscreen || el.webkitRequestFullscreen).call(el); }
}
function volFill() { $("volr").style.setProperty("--v", $("volr").value + "%"); }
function closeMenu() { $("menu").classList.remove("open"); $("gear").classList.remove("on"); }
function openMenu() {
  var now = ready ? player.getPlaybackRate() : 1;
  var rows = RATES.map(function (r) {
    return '<button class="item' + (r === now ? " sel" : "") + '" data-rate="' + r + '"><span>' + (r === 1 ? "Normal" : r + "x") + "</span>" + (r === now ? ICON.check : "") + "</button>";
  }).join("");
  $("menu").innerHTML = "<h4>Speed</h4>" + rows;
  $("menu").classList.add("open");
  $("gear").classList.add("on");
  Array.prototype.forEach.call($("menu").querySelectorAll("[data-rate]"), function (b) {
    b.onclick = function () { if (ready) player.setPlaybackRate(Number(b.getAttribute("data-rate"))); closeMenu(); };
  });
}
function setMute() {
  var m = ready && (player.isMuted() || player.getVolume() === 0);
  $("mute").innerHTML = m ? ICON.muted : ICON.volume;
  $("mute").setAttribute("aria-label", m ? "Unmute" : "Mute");
}
function boot() {
  $("play").innerHTML = ICON.play;
  $("full").innerHTML = ICON.full;
  setMute();
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) $("full").style.display = "none";
  $("play").onclick = toggle;
  $("big").innerHTML = ICON.play;
  ["pointermove", "pointerdown", "keydown"].forEach(function (n) { document.addEventListener(n, wake); });
  document.addEventListener("pointerleave", function () { if (ready && (state === 1 || state === 3)) $("app").classList.add("idle"); });
  $("poster").onclick = begin;
  $("blocker").onclick = toggle;
  var thumb = $("thumb"), tried = 0;
  // The large picture does not exist for every video (YouTube then sends a small grey one, or an error): use the smaller one.
  function smaller() { if (!tried++) thumb.src = "https://i.ytimg.com/vi/" + VIDEO + "/hqdefault.jpg"; }
  thumb.onerror = smaller;
  thumb.onload = function () { if (thumb.naturalWidth <= 120) smaller(); };
  thumb.src = "https://i.ytimg.com/vi/" + VIDEO + "/maxresdefault.jpg";
  $("full").onclick = fullscreen;
  $("gear").innerHTML = ICON.gear;
  $("gear").onclick = function (e) { e.stopPropagation(); if ($("menu").classList.contains("open")) closeMenu(); else openMenu(); };
  document.addEventListener("click", function (e) { if (!$("menu").contains(e.target)) closeMenu(); });
  volFill();
  $("mute").onclick = function () {
    if (!ready) return;
    if (player.isMuted() || player.getVolume() === 0) { player.unMute(); if (player.getVolume() === 0) player.setVolume(60); } else player.mute();
    $("volr").value = player.isMuted() ? 0 : player.getVolume();
    volFill();
    setMute();
  };
  $("volr").oninput = function () {
    if (!ready) return;
    var v = Number($("volr").value);
    player.setVolume(v);
    if (v > 0) player.unMute();
    volFill();
    setMute();
  };
  var seek = $("seek");
  seek.onpointerdown = function (e) {
    if (!ready) return;
    dragging = true; seek.classList.add("drag"); seek.setPointerCapture(e.pointerId); seekTo(e.clientX);
  };
  seek.onpointermove = function (e) { if (dragging) seekTo(e.clientX); };
  seek.onpointerup = function (e) {
    if (!dragging) return;
    dragging = false; seek.classList.remove("drag");
    player.seekTo(seekTo(e.clientX), true);
    paint();
  };
  seek.onkeydown = function (e) { if (e.key === "ArrowLeft") { skip(-5); e.preventDefault(); } if (e.key === "ArrowRight") { skip(5); e.preventDefault(); } };
  document.addEventListener("keydown", function (e) {
    if (e.target && e.target.tagName === "INPUT") return;
    var k = e.key;
    if (k === " " || k === "k") { toggle(); e.preventDefault(); }
    else if (k === "ArrowLeft") skip(-5);
    else if (k === "ArrowRight") skip(5);
    else if (k === "j") skip(-10);
    else if (k === "l") skip(10);
    else if (k === "Escape") closeMenu();
    else if (k === "m") $("mute").onclick();
    else if (k === "f") fullscreen();
  });
  document.addEventListener("fullscreenchange", function () { $("full").innerHTML = fsOn() ? ICON.exit : ICON.full; });
  document.addEventListener("webkitfullscreenchange", function () { $("full").innerHTML = fsOn() ? ICON.exit : ICON.full; });
  setInterval(paint, 250);
}
var MESSAGES = { 2: "This video link is not valid.", 5: "This video cannot be played here.", 100: "This video is no longer available.", 101: "The owner of this video does not allow it to be played here.", 150: "The owner of this video does not allow it to be played here." };
window.onYouTubeIframeAPIReady = function () {
  var vars = { autoplay: 1, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, fs: 0, disablekb: 1 };
  if (ORIGIN) vars.origin = ORIGIN;
  player = new YT.Player("player", {
    host: "https://www.youtube-nocookie.com", videoId: VIDEO, width: "100%", height: "100%", playerVars: vars,
    events: {
      onReady: function () { ready = true; duration = player.getDuration(); $("volr").value = player.isMuted() ? 0 : player.getVolume(); volFill(); setMute(); paint(); },
      onStateChange: function (e) {
        state = e.data;
        // (After the end the video is rewound; that briefly reports "playing", which must not take the poster away.)
        if (state === 1 && !finished) hidePoster();
        if (state === 0) {
          // Go back to the start and wait there, so YouTube's end screen (its logo and suggested videos) never shows.
          finished = true;
          showPoster();
          tell("ended");
          setTimeout(function () { player.seekTo(0, true); player.pauseVideo(); }, 0);
        }
        wake();
        paint();
      },
      onError: function (e) { fail(MESSAGES[e.data] || "This video cannot be played."); }
    }
  });
};
boot();
`;

const json = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

// The full page as text, or null when videoId is not a YouTube video id. `origin` is the address of the site
// showing the video (YouTube plays only for pages it can tell the address of).
export function buildYouTubePlayerPage({ videoId, origin = "" }) {
  if (!VIDEO_ID.test(String(videoId ?? ""))) return null;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${STYLE}</style></head><body>${BODY}<script>var VIDEO=${json(videoId)},ORIGIN=${json(String(origin))};${SCRIPT}</script></body></html>`;
}
