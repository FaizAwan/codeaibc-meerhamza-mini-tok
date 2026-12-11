/* Vertical short-video player: real <video> elements, next/prev swipe, fullscreen, volume,
   playback speed (0.5x / 1x / 1.5x / 2x) and a loop toggle. Preferences are kept in localStorage. */
(function () {
  const SPEEDS = [0.5, 1, 1.5, 2];
  const PREF_KEY = "minitok_player_prefs";

  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch (e) { return {}; }
  }
  function savePrefs(p) {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) { /* storage full or blocked */ }
  }

  function openPlayer(videoList, startId, onClose) {
    const root = document.getElementById("modal-root");
    let index = Math.max(0, videoList.findIndex(v => v.id === startId));
    if (!videoList.length) return;

    const prefs = Object.assign({ speed: 1, loop: false, muted: false, volume: 1 }, loadPrefs());
    let speedIdx = Math.max(0, SPEEDS.indexOf(prefs.speed));

    root.innerHTML = `
      <div class="modal-backdrop" style="background:rgba(29,26,46,.75)">
        <div style="width:100%;max-width:420px">
          <div class="player-wrap" id="pw">
            <video id="pv" playsinline preload="metadata"></video>
            <div class="player-loader show" id="pl"><div class="spinner"></div></div>
            <div class="player-overlay">
              <div class="player-info">
                <span class="badge" id="pa"></span>
                <h3 id="pt"></h3>
                <div id="pc" style="font-size:13px;opacity:.85"></div>
              </div>
              <div class="player-controls">
                <button class="ctrl-btn" id="pprev" aria-label="Previous video">⏮</button>
                <button class="ctrl-btn play" id="pplay" aria-label="Play or pause">▶</button>
                <button class="ctrl-btn" id="pnext" aria-label="Next video">⏭</button>
              </div>
              <div class="player-controls" style="gap:8px">
                <button class="ctrl-btn" id="pmute" aria-label="Mute" style="width:40px;height:40px;font-size:16px">🔊</button>
                <input type="range" id="pvol" min="0" max="1" step="0.05" value="${prefs.volume}" aria-label="Volume" style="width:100px">
                <button class="ctrl-btn speed" id="pspeed" aria-label="Playback speed">1x</button>
                <button class="ctrl-btn" id="ploop" aria-label="Loop this video" title="Loop" style="width:40px;height:40px;font-size:16px">🔁</button>
                <button class="ctrl-btn" id="pfs" aria-label="Fullscreen" style="width:40px;height:40px;font-size:16px">⛶</button>
                <button class="ctrl-btn" id="pclose" aria-label="Close" style="width:40px;height:40px;font-size:16px">✕</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const video = document.getElementById("pv");
    const loader = document.getElementById("pl");
    const playBtn = document.getElementById("pplay");
    const speedBtn = document.getElementById("pspeed");
    const loopBtn = document.getElementById("ploop");
    const muteBtn = document.getElementById("pmute");
    const volInput = document.getElementById("pvol");
    let startY = null;

    function sourceFor(v) {
      return v.url || v.file || "";
    }

    function applySpeed() {
      const s = SPEEDS[speedIdx];
      video.playbackRate = s;
      speedBtn.textContent = s + "x";
      speedBtn.classList.toggle("on", s !== 1);
      prefs.speed = s;
      savePrefs(prefs);
    }

    function applyLoop() {
      video.loop = !!prefs.loop;
      loopBtn.classList.toggle("on", !!prefs.loop);
      prefs.loop = !!prefs.loop;
      savePrefs(prefs);
    }

    function applyMute() {
      video.muted = !!prefs.muted;
      muteBtn.textContent = video.muted ? "🔇" : "🔊";
      prefs.muted = video.muted;
      savePrefs(prefs);
    }

    function load() {
      const v = videoList[index];
      document.getElementById("pt").textContent = v.title;
      document.getElementById("pc").textContent = MiniDB.catName(v.category) + " · " + (v.desc || "");
      document.getElementById("pa").textContent = "Ages " + v.age + "+";
      const src = sourceFor(v);
      if (src) {
        video.src = src;
        video.load();
        loader.classList.add("show");
        video.playbackRate = SPEEDS[speedIdx];
        video.play().catch(() => {});
      } else {
        video.removeAttribute("src");
        video.load();
        loader.classList.remove("show");
        document.getElementById("pc").textContent = "This lesson has no video file yet. Try another one!";
      }
      const user = MiniAuth.currentUser();
      if (user) {
        MiniDB.get().history = MiniDB.get().history.filter(h => h.videoId !== v.id || h.userId !== user.id);
        MiniDB.get().history.unshift({ userId: user.id, videoId: v.id, at: Date.now() });
        MiniDB.get().history = MiniDB.get().history.slice(0, 200);
      }
      v.views = (v.views || 0) + 1;
      MiniDB.save();
      playBtn.textContent = "▶";
    }

    function next() { if (prefs.loop && !video.ended) return; index = (index + 1) % videoList.length; load(); }
    function prev() { index = (index - 1 + videoList.length) % videoList.length; load(); }

    video.addEventListener("waiting", () => loader.classList.add("show"));
    video.addEventListener("playing", () => loader.classList.remove("show"));
    video.addEventListener("canplay", () => loader.classList.remove("show"));
    video.addEventListener("ended", () => { if (!prefs.loop) next(); });
    video.addEventListener("play", () => playBtn.textContent = "❚❚");
    video.addEventListener("pause", () => playBtn.textContent = "▶");
    video.addEventListener("error", () => loader.classList.remove("show"));

    playBtn.onclick = () => video.paused ? video.play().catch(() => {}) : video.pause();
    document.getElementById("pnext").onclick = next;
    document.getElementById("pprev").onclick = prev;

    volInput.oninput = e => {
      video.volume = +e.target.value;
      prefs.volume = video.volume;
      if (video.volume > 0 && video.muted) { prefs.muted = false; applyMute(); }
      if (video.volume === 0) { prefs.muted = true; applyMute(); }
      savePrefs(prefs);
    };
    video.volume = prefs.volume;
    muteBtn.onclick = () => { prefs.muted = !prefs.muted; applyMute(); };

    speedBtn.onclick = () => { speedIdx = (speedIdx + 1) % SPEEDS.length; applySpeed(); MiniUI.toast("Speed " + SPEEDS[speedIdx] + "x"); };
    loopBtn.onclick = () => { prefs.loop = !prefs.loop; applyLoop(); MiniUI.toast(prefs.loop ? "Looping this video 🔁" : "Loop off"); };

    document.getElementById("pfs").onclick = () => {
      const wrap = document.getElementById("pw");
      if (document.fullscreenElement) document.exitFullscreen();
      else (wrap.requestFullscreen || wrap.webkitRequestFullscreen || (() => {})).call(wrap);
    };
    const close = () => { video.pause(); root.innerHTML = ""; if (onClose) onClose(); };
    document.getElementById("pclose").onclick = close;

    // Swipe-style navigation (touch)
    const pw = document.getElementById("pw");
    pw.addEventListener("touchstart", e => { startY = e.touches[0].clientY; }, { passive: true });
    pw.addEventListener("touchend", e => {
      if (startY === null) return;
      const dy = e.changedTouches[0].clientY - startY;
      if (dy < -60) next();
      else if (dy > 60) prev();
      startY = null;
    });

    // Keyboard support: arrows, space, L (loop), S (speed), M (mute), Esc (close)
    const key = e => {
      if (!document.getElementById("pv")) { document.removeEventListener("keydown", key); return; }
      if (e.key === "ArrowDown") next();
      else if (e.key === "ArrowUp") prev();
      else if (e.key === " ") { e.preventDefault(); playBtn.click(); }
      else if (e.key === "l" || e.key === "L") loopBtn.click();
      else if (e.key === "s" || e.key === "S") speedBtn.click();
      else if (e.key === "m" || e.key === "M") muteBtn.click();
      else if (e.key === "Escape") { document.removeEventListener("keydown", key); close(); }
    };
    document.addEventListener("keydown", key);

    applySpeed();
    applyLoop();
    applyMute();
    load();
  }

  window.MiniPlayer = { open: openPlayer, SPEEDS };
})();