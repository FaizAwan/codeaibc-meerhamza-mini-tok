/* Vertical short-video player: real <video> elements, next/prev swipe, fullscreen, volume. */
(function () {
  function openPlayer(videoList, startId, onClose) {
    const root = document.getElementById("modal-root");
    let index = Math.max(0, videoList.findIndex(v => v.id === startId));
    if (!videoList.length) return;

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
              <div class="player-controls" style="gap:10px">
                <button class="ctrl-btn" id="pmute" aria-label="Mute" style="width:40px;height:40px;font-size:16px">🔊</button>
                <input type="range" id="pvol" min="0" max="1" step="0.05" value="1" aria-label="Volume" style="width:110px">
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
    let startX = null;

    function sourceFor(v) {
      return v.url || v.file || "";
    }

    function load() {
      const v = videoList[index];
      document.getElementById("pt").textContent = v.title;
      document.getElementById("pc").textContent = MiniDB.catName(v.category) + " · " + v.desc;
      document.getElementById("pa").textContent = "Ages " + v.age + "+";
      const src = sourceFor(v);
      if (src) {
        video.src = src;
        video.load();
        loader.classList.add("show");
        video.play().catch(() => {});
      } else {
        video.removeAttribute("src");
        video.load();
        loader.classList.remove("show");
        document.getElementById("pc").textContent = "This lesson has no video file yet. Try another one!";
      }
      MiniDB.get().history = MiniDB.get().history.filter(h => h.videoId !== v.id || h.userId !== (MiniAuth.currentUser() || {}).id);
      const user = MiniAuth.currentUser();
      if (user) {
        MiniDB.get().history.unshift({ userId: user.id, videoId: v.id, at: Date.now() });
        MiniDB.get().history = MiniDB.get().history.slice(0, 200);
      }
      v.views = (v.views || 0) + 1;
      MiniDB.save();
      playBtn.textContent = "▶";
    }

    function next() { index = (index + 1) % videoList.length; load(); }
    function prev() { index = (index - 1 + videoList.length) % videoList.length; load(); }

    video.addEventListener("waiting", () => loader.classList.add("show"));
    video.addEventListener("playing", () => loader.classList.remove("show"));
    video.addEventListener("canplay", () => loader.classList.remove("show"));
    video.addEventListener("ended", next);
    video.addEventListener("play", () => playBtn.textContent = "❚❚");
    video.addEventListener("pause", () => playBtn.textContent = "▶");
    video.addEventListener("error", () => { loader.classList.remove("show"); });

    playBtn.onclick = () => video.paused ? video.play().catch(() => {}) : video.pause();
    document.getElementById("pnext").onclick = next;
    document.getElementById("pprev").onclick = prev;
    document.getElementById("pvol").oninput = e => { video.volume = +e.target.value; video.muted = video.volume === 0; };
    document.getElementById("pmute").onclick = () => {
      video.muted = !video.muted;
      document.getElementById("pmute").textContent = video.muted ? "🔇" : "🔊";
    };
    document.getElementById("pfs").onclick = () => {
      const wrap = document.getElementById("pw");
      if (document.fullscreenElement) document.exitFullscreen();
      else (wrap.requestFullscreen || wrap.webkitRequestFullscreen || (() => {})).call(wrap);
    };
    const close = () => { video.pause(); root.innerHTML = ""; if (onClose) onClose(); };
    document.getElementById("pclose").onclick = close;

    // Swipe-style navigation (touch)
    const pw = document.getElementById("pw");
    pw.addEventListener("touchstart", e => { startX = e.touches[0].clientY; }, { passive: true });
    pw.addEventListener("touchend", e => {
      if (startX === null) return;
      const dy = e.changedTouches[0].clientY - startX;
      if (dy < -60) next();
      else if (dy > 60) prev();
      startX = null;
    });
    // Keyboard support
    const key = e => {
      if (!document.getElementById("pv")) { document.removeEventListener("keydown", key); return; }
      if (e.key === "ArrowDown") next();
      if (e.key === "ArrowUp") prev();
      if (e.key === " ") { e.preventDefault(); playBtn.click(); }
      if (e.key === "Escape") { document.removeEventListener("keydown", key); close(); }
    };
    document.addEventListener("keydown", key);

    load();
  }

  window.MiniPlayer = { open: openPlayer };
})();