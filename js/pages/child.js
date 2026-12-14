/* Child dashboard (#/child/dashboard), the TikTok-style vertical swipe feed (#/feed) and the other child pages.
   The dashboard hero now links to the new Daily Learning Path (#/learning). Everything else is unchanged. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const SPEEDS = [0.5, 1, 1.5, 2];
  const FEED_PREF_KEY = "minitok_feed_prefs";

  function feedPrefs() {
    try { return Object.assign({ sound: false, speedIdx: 1 }, JSON.parse(localStorage.getItem(FEED_PREF_KEY)) || {}); }
    catch (e) { return { sound: false, speedIdx: 1 }; }
  }
  function saveFeedPrefs(p) {
    try { localStorage.setItem(FEED_PREF_KEY, JSON.stringify(p)); } catch (e) { /* storage blocked */ }
  }

  function myChild(user) {
    const db = MiniDB.get();
    // Child Login sessions carry the child profile id directly.
    if (user.childLogin) {
      const own = db.children.find(c => c.id === user.id);
      if (own) return own;
    }
    return db.children.find(c => c.parentId === user.id) || db.children[0] || { name: user.name, avatar: "🦊", ageLimit: 12 };
  }

  function bottomNav(active) {
    const items = [
      ["#/child/dashboard", "🏠", "Home"],
      ["#/learning", "🧭", "Path"],
      ["#/games", "🎮", "Games"],
      ["#/favorites", "⭐", "Favorites"],
      ["#/profile", "👤", "Profile"]
    ];
    return `<nav class="bottomnav" aria-label="Child navigation">${items.map(([h, ic, t]) =>
      `<a href="${h}" data-nav class="${active === h ? "active" : ""}"><span class="ic">${ic}</span>${t}</a>`).join("")}</nav>`;
  }

  // Child safety: only published, age-appropriate, parent-approved videos that the parent has not blocked.
  function safeVideos(user) {
    const db = MiniDB.get();
    const child = myChild(user);
    const limit = child.ageLimit || 12;
    return db.videos.filter(v =>
      v.status === "published" &&
      (v.age || 0) <= limit &&
      !db.blockedVideos.includes(v.id)
    );
  }

  R("child/dashboard", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const db = MiniDB.get();
    const watched = db.history.filter(h => h.userId === user.id).length;
    const favs = db.favorites.filter(f => f.userId === user.id).length;
    const notes = db.notifications.filter(n => n.userId === user.id && !n.read).length;
    const published = safeVideos(user);
    // Today's Learning Path progress (if today's path exists yet).
    const tk = window.MiniLearningPath ? MiniLearningPath.todayKey() : null;
    const lp = tk ? (db.lpDays || []).find(p => p.childId === child.id && p.date === tk) : null;
    const lpDone = lp ? lp.steps.filter(s => s.done).length : 0;
    const lpTotal = lp ? lp.steps.length : 6;

    // Shared sidebar layout: Games (gamepad) is a permanent, highlighted-when-active entry.
    MiniDash.layout(el, "child", "#/child/dashboard", (main) => {
      main.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="glass" style="padding:22px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:72px">${esc(child.avatar || "🦊")}</div>
          <div style="flex:1;min-width:200px">
            <h1 style="margin:0 0 4px">Hi ${esc(child.name)}! 🌈</h1>
            <p class="hint" style="margin:0">What do you want to learn today?</p>
          </div>
          <a class="btn btn-sky" href="#/feed" data-go="#/feed">▶ Start watching</a>
          <a class="btn btn-yellow" href="#/games" data-go="#/games" aria-label="Games">🎮 Games</a>
          <a class="btn btn-mint" href="#/learning" data-go="#/learning" aria-label="Daily Learning Path${lp ? ", " + lpDone + " of " + lpTotal + " steps done" : ""}">🧭 Today's Path${lp ? ` <span class="badge badge-info">${lpDone}/${lpTotal}</span>` : ""}</a>
          <a class="btn btn-peach" href="#/notifications" data-go="#/notifications" aria-label="Notifications">🔔${notes ? " " + notes : ""}</a>
        </section>
        <div class="stats-grid" style="margin-bottom:18px">
          ${MiniDash.statCard("Videos watched", watched, "🎥", "#9fd8f5")}
          ${MiniDash.statCard("My favourites", favs, "⭐", "#ffec9e")}
          ${MiniDash.statCard("My coins", child.coins || 0, "🪙", "#ffd7bf")}
          ${MiniDash.statCard("New videos", published.length, "🆕", "#b5ecd6")}
        </div>
        <h2 class="section-title">🧸 Pick a category</h2>
        <div class="chips">${MiniDB.CATEGORIES.map(c => `<a class="cat-chip" href="#/explore" data-go="#/explore">${c.icon} ${esc(c.name)}</a>`).join("")}</div>
        <h2 class="section-title">🎬 Videos for you</h2>
        <div class="grid-videos">${published.slice(0, 8).map(MiniUI.videoCard).join("")}</div>
      </div>`;
      window.__playlist = published;
    });
    // Keep the thumb-friendly bottom navigation on phones.
    el.insertAdjacentHTML("beforeend", bottomNav("#/child/dashboard"));
  });

  // ---------- NOTIFICATIONS ----------
  R("notifications", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const db = MiniDB.get();
    const notes = db.notifications.filter(n => n.userId === user.id);
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <h1>🔔 My notifications</h1>
          ${notes.some(n => !n.read) ? `<button class="btn btn-sm btn-mint" id="mark-read">Mark all as read</button>` : ""}
        </div>
        ${notes.length ? notes.map(n => `
          <div class="card" style="margin-bottom:10px;${n.read ? "" : "border-left:6px solid var(--accent)"}">
            <strong>${esc(n.message)}</strong>
            <div class="hint">${MiniUI.fmtDate(n.at)}</div>
          </div>`).join("") : MiniDash.emptyState("🔔", "No messages yet. 🌈")}
      </div>
      ${bottomNav("#/notifications")}`;
    const mark = el.querySelector("#mark-read");
    if (mark) mark.onclick = () => {
      db.notifications.forEach(n => { if (n.userId === user.id) n.read = true; });
      MiniDB.save();
      MiniUI.toast("All caught up! ✅");
      MiniRouter.render();
    };
  });

  // ---------- TikTok-style vertical swipe feed ----------
  // One full-screen slide per video. Only the active slide and the next one get a video source (lazy loading).
  let feedCleanup = null;

  R("feed", { perm: "child" }, (el) => {
    if (feedCleanup) { feedCleanup(); feedCleanup = null; }
    const user = MiniAuth.currentUser();
    const list = safeVideos(user);
    window.__playlist = list;

    if (!list.length) {
      el.innerHTML = `<div class="container-kid has-bottomnav" style="text-align:center">
        <h1>🎬 Video feed</h1>${MiniDash.emptyState("🎞️", "No approved videos yet. Check back soon!")}</div>${bottomNav("#/feed")}`;
      return;
    }

    const db = MiniDB.get();
    const isLiked = id => (db.likes || []).some(l => l.userId === user.id && l.videoId === id);
    const isFav = id => db.favorites.some(f => f.userId === user.id && f.videoId === id);
    const prefs = feedPrefs();

    el.innerHTML = `
      <div class="feed" id="feed" tabindex="0" aria-label="Video feed. Use arrow keys to change video.">
        <div class="feed-topbar">
          <button class="feed-sound ${prefs.sound ? "on" : ""}" id="feed-sound" aria-label="Toggle sound">${prefs.sound ? "🔊 Sound on" : "🔇 Sound off"}</button>
          <button class="feed-speed" id="feed-speed" aria-label="Playback speed">${SPEEDS[prefs.speedIdx]}x</button>
        </div>
        ${list.map((v, i) => `
        <section class="feed-slide" data-index="${i}" data-id="${esc(v.id)}">
          <div class="feed-media">
            <video playsinline muted loop preload="none"
              ${v.thumbImg ? `poster="${esc(v.thumbImg)}"` : ""}
              data-src="${esc(v.url || v.file || "")}" aria-label="${esc(v.title)}"></video>
            <div class="feed-loader" aria-hidden="true"><div class="spinner"></div></div>
            <div class="feed-fallback" ${v.url || v.file ? "hidden" : ""}>
              ${v.thumbImg ? `<img src="${esc(v.thumbImg)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1">` : ""}
              <span class="feed-fallback-icon">${esc(v.thumb || "🎬")}</span><p>This lesson has no video file yet.</p>
            </div>
            <button class="feed-playbtn" aria-label="Play or pause" hidden>▶</button>
          </div>
          <div class="feed-info">
            <div class="feed-creator">
              <span class="feed-avatar">${esc(v.thumb || "🎬")}</span>
              <strong>@${esc((v.creatorName || "MiniTok").replace(/\s+/g, "").toLowerCase())}</strong>
              <span class="badge">${v.age}+</span>
            </div>
            <h3 class="feed-title">${esc(v.title)}</h3>
            <p class="feed-desc">${esc(v.desc || "")}</p>
            <div class="feed-tags">
              <span class="feed-cat">${esc(MiniDB.catIcon(v.category))} ${esc(MiniDB.catName(v.category))}</span>
              ${(v.hashtags || ["#kids", "#learning"]).map(t => `<span class="feed-tag">${esc(t)}</span>`).join("")}
            </div>
          </div>
          <div class="feed-rail">
            <button class="rail-btn ${isLiked(v.id) ? "on" : ""}" data-act="like" aria-label="Like">❤️<span>${v.likes || 0}</span></button>
            <button class="rail-btn" data-act="comment" aria-label="Comments">💬<span>${v.comments || 0}</span></button>
            <button class="rail-btn ${isFav(v.id) ? "on" : ""}" data-act="fav" aria-label="Favorite">⭐<span>Save</span></button>
            <button class="rail-btn" data-act="share" aria-label="Share">↗️<span>Share</span></button>
            <button class="rail-btn" data-act="more" aria-label="More options">⋯<span>More</span></button>
          </div>
        </section>`).join("")}
      </div>
      ${bottomNav("#/feed")}`;

    const feed = el.querySelector("#feed");
    const slides = Array.from(feed.querySelectorAll(".feed-slide"));
    let active = 0;
    let lastSwitch = 0;
    let speedIdx = prefs.speedIdx;
    let soundOn = prefs.sound;

    function videoOf(slide) { return slide.querySelector("video"); }

    function applyFeedPrefsToVideo(v) {
      v.playbackRate = SPEEDS[speedIdx];
      v.muted = !soundOn;
    }

    // Load the source only when a slide is near the viewport (current or next). Unload distant ones.
    function ensureSource(slide) {
      const v = videoOf(slide);
      if (v.dataset.src && !v.src) { v.src = v.dataset.src; }
      applyFeedPrefsToVideo(v);
    }
    function unloadSource(slide) {
      const v = videoOf(slide);
      if (v.src) { v.pause(); v.removeAttribute("src"); v.load(); }
    }

    function recordView(index) {
      const item = list[index];
      const u = MiniAuth.currentUser();
      if (!u) return;
      db.history = db.history.filter(h => !(h.videoId === item.id && h.userId === u.id));
      db.history.unshift({ userId: u.id, videoId: item.id, at: Date.now() });
      db.history = db.history.slice(0, 200);
      item.views = (item.views || 0) + 1;
      MiniDB.save();
    }

    function activate(index, opts) {
      if (index < 0 || index >= slides.length) return;
      const prevIdx = active;
      active = index;
      const cur = slides[index];
      const curVid = videoOf(cur);

      // Pause every other video (the previous one leaving the screen).
      slides.forEach((s, i) => {
        if (i !== index) { const vv = videoOf(s); if (!vv.paused) vv.pause(); }
      });

      // Lazy-load: current + next slide only. Free the rest.
      slides.forEach((s, i) => {
        if (Math.abs(i - index) <= 1) ensureSource(s); else unloadSource(s);
      });

      const loader = cur.querySelector(".feed-loader");
      if (curVid.src) {
        loader.style.display = "flex";
        applyFeedPrefsToVideo(curVid);
        const playPromise = curVid.play();
        if (playPromise && playPromise.catch) {
          playPromise.catch(() => {
            // Browsers can block unmuted autoplay; fall back to muted playback.
            curVid.muted = true;
            curVid.play().catch(() => {});
          });
        }
      }
      if (prevIdx !== index || (opts && opts.force)) recordView(index);
      lastSwitch = Date.now();
      feed.setAttribute("data-active", String(index));
    }

    // Observe visibility: pause any video that is not at least 60% visible; play the most visible one.
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const v = videoOf(entry.target);
        const loader = entry.target.querySelector(".feed-loader");
        if (!entry.isIntersecting || entry.intersectionRatio < 0.6) {
          if (!v.paused) v.pause();
        }
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          const idx = Number(entry.target.dataset.index);
          if (idx !== active) activate(idx);
        }
        // Hide loader once data is ready.
        v.oncanplay = () => { if (loader) loader.style.display = "none"; };
        v.onwaiting = () => { if (loader) loader.style.display = "flex"; };
        v.onplaying = () => { if (loader) loader.style.display = "none"; };
      });
    }, { root: feed, threshold: [0, 0.6, 1] });
    slides.forEach(s => io.observe(s));

    // Snap-scroll helpers (smooth, throttled so one wheel flick moves one video).
    function goTo(index) {
      if (index < 0 || index >= slides.length) return;
      slides[index].scrollIntoView({ behavior: "smooth", block: "start" });
      activate(index);
    }
    function step(dir) {
      if (Date.now() - lastSwitch < 350) return;
      goTo(active + dir);
    }

    // Mouse wheel (desktop) and trackpad: one step per gesture.
    let wheelLock = false;
    feed.addEventListener("wheel", e => {
      e.preventDefault();
      if (wheelLock) return;
      wheelLock = true;
      step(e.deltaY > 0 ? 1 : -1);
      setTimeout(() => { wheelLock = false; }, 450);
    }, { passive: false });

    // Touch swipe (mobile): swipe up = next, swipe down = previous.
    let touchY = null;
    feed.addEventListener("touchstart", e => { touchY = e.touches[0].clientY; }, { passive: true });
    feed.addEventListener("touchend", e => {
      if (touchY === null) return;
      const dy = e.changedTouches[0].clientY - touchY;
      touchY = null;
      if (Math.abs(dy) > 50) step(dy < 0 ? 1 : -1);
    });

    // Keyboard: arrows, space to play/pause, M for sound.
    const onKey = e => {
      if (!document.getElementById("feed")) { document.removeEventListener("keydown", onKey); return; }
      if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); step(-1); }
      else if (e.key === " ") { e.preventDefault(); togglePlay(slides[active]); }
      else if (e.key === "m" || e.key === "M") { e.preventDefault(); toggleSound(); }
    };
    document.addEventListener("keydown", onKey);

    function togglePlay(slide) {
      const v = videoOf(slide);
      if (!v.src) return;
      if (v.paused) v.play().catch(() => {}); else v.pause();
      updatePlayBtn(slide);
    }
    function updatePlayBtn(slide) {
      const btn = slide.querySelector(".feed-playbtn");
      const v = videoOf(slide);
      btn.textContent = v.paused ? "▶" : "❚❚";
      btn.hidden = !v.paused;
    }

    function toggleSound() {
      soundOn = !soundOn;
      prefs.sound = soundOn;
      saveFeedPrefs(prefs);
      slides.forEach(s => applyFeedPrefsToVideo(videoOf(s)));
      const btn = el.querySelector("#feed-sound");
      btn.classList.toggle("on", soundOn);
      btn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
    }

    function cycleSpeed() {
      speedIdx = (speedIdx + 1) % SPEEDS.length;
      prefs.speedIdx = speedIdx;
      saveFeedPrefs(prefs);
      slides.forEach(s => applyFeedPrefsToVideo(videoOf(s)));
      el.querySelector("#feed-speed").textContent = SPEEDS[speedIdx] + "x";
      MiniUI.toast("Speed " + SPEEDS[speedIdx] + "x");
    }

    el.querySelector("#feed-sound").onclick = e => { e.stopPropagation(); toggleSound(); };
    el.querySelector("#feed-speed").onclick = e => { e.stopPropagation(); cycleSpeed(); };

    slides.forEach(slide => {
      const v = videoOf(slide);
      v.addEventListener("play", () => updatePlayBtn(slide));
      v.addEventListener("pause", () => updatePlayBtn(slide));
      v.addEventListener("ended", () => { v.currentTime = 0; v.play().catch(() => {}); });
      slide.querySelector(".feed-playbtn").onclick = () => togglePlay(slide);
      v.addEventListener("click", () => togglePlay(slide));
    });

    // Options sheet (More): report, not interested, copy link, download info.
    function openMoreSheet(item) {
      const root = document.getElementById("modal-root");
      root.innerHTML = `
        <div class="sheet-backdrop" id="sheet-bg">
          <div class="sheet" role="dialog" aria-modal="true" aria-label="More options">
            <div class="sheet-handle"></div>
            <h3>${esc(item.title)}</h3>
            <button class="sheet-row" data-sheet="report"><span class="ic">🚩</span>Report video<span class="hint">Tell a grown-up</span></button>
            <button class="sheet-row" data-sheet="notinterested"><span class="ic">🙅</span>Not interested<span class="hint">Show me less like this</span></button>
            <div class="sheet-divider"></div>
            <button class="sheet-row" data-sheet="copy"><span class="ic">🔗</span>Copy link</button>
            <button class="sheet-row" data-sheet="info"><span class="ic">ℹ️</span>Download info</button>
            <div class="sheet-divider"></div>
            <button class="sheet-row danger" data-sheet="cancel"><span class="ic">✖️</span>Cancel</button>
          </div>
        </div>`;

      const close = () => { root.innerHTML = ""; };
      const bg = document.getElementById("sheet-bg");
      bg.addEventListener("click", e => { if (e.target === bg) close(); });

      root.querySelectorAll("[data-sheet]").forEach(btn => btn.onclick = () => {
        const act = btn.dataset.sheet;
        const u = MiniAuth.currentUser();
        if (act === "report") {
          db.reports = db.reports || [];
          db.reports.unshift({ id: MiniDB.uid("rp"), type: "video", videoId: item.id, userId: u.id, message: "Child reported: " + item.title, status: "open", at: Date.now() });
          MiniDB.save();
          close();
          MiniUI.toast("Thanks for telling us 🚩 A grown-up will check it.");
        } else if (act === "notinterested") {
          db.blockedVideos = db.blockedVideos || [];
          if (!db.blockedVideos.includes(item.id)) db.blockedVideos.push(item.id);
          MiniDB.save();
          close();
          MiniUI.toast("Got it! You will see less like this 🙅");
        } else if (act === "copy") {
          const url = location.href.split("#")[0] + "#/feed?video=" + encodeURIComponent(item.id);
          close();
          if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => MiniUI.toast("Link copied 🔗"), () => MiniUI.toast("Link: " + url));
          else MiniUI.toast("Link: " + url);
        } else if (act === "info") {
          close();
          MiniUI.modal("Video info ℹ️", `
            <p><strong>${esc(item.title)}</strong></p>
            <p class="hint">${esc(MiniDB.catName(item.category))} · Ages ${item.age}+</p>
            <p>${esc(item.desc || "No description yet.")}</p>
            <p class="hint">Downloads are turned off for children. Ask a grown-up if you want a copy.</p>`);
        } else {
          close();
        }
      });
    }

    // Right-side action rail and top bar.
    feed.addEventListener("click", e => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const slide = btn.closest(".feed-slide");
      const item = list[Number(slide.dataset.index)];
      const u = MiniAuth.currentUser();
      const act = btn.dataset.act;

      if (act === "like") {
        db.likes = db.likes || [];
        const idx = db.likes.findIndex(l => l.userId === u.id && l.videoId === item.id);
        if (idx >= 0) { db.likes.splice(idx, 1); item.likes = Math.max(0, (item.likes || 0) - 1); }
        else { db.likes.push({ userId: u.id, videoId: item.id, at: Date.now() }); item.likes = (item.likes || 0) + 1; }
        btn.classList.toggle("on", idx < 0);
        btn.querySelector("span").textContent = item.likes;
        MiniDB.save();
      } else if (act === "fav") {
        const idx = db.favorites.findIndex(f => f.userId === u.id && f.videoId === item.id);
        if (idx >= 0) db.favorites.splice(idx, 1);
        else db.favorites.push({ userId: u.id, videoId: item.id, at: Date.now() });
        btn.classList.toggle("on", idx < 0);
        MiniDB.save();
        MiniUI.toast(idx < 0 ? "Saved to favourites ⭐" : "Removed from favourites");
      } else if (act === "comment") {
        // Child comments are pre-approved phrases only (no free text, no strangers).
        MiniUI.modal("Say something nice 💬", `
          <div class="chips" style="flex-wrap:wrap">
            ${["😍 Love this!", "🌟 So fun!", "🙌 Thank you!", "🐰 Cute!", "📚 I learned a lot!"].map(t =>
              `<button class="cat-chip" data-quick="${esc(t)}">${esc(t)}</button>`).join("")}
          </div>
          <p class="hint">Comments are reviewed by a parent before they show up.</p>`,
          [{ label: "Close", value: false, cls: "btn-ghost" }]).then(() => {});
        setTimeout(() => {
          document.querySelectorAll("#modal-root [data-quick]").forEach(q => q.onclick = () => {
            db.comments = db.comments || [];
            db.comments.push({ id: MiniDB.uid("cm"), videoId: item.id, userId: u.id, text: q.dataset.quick, approved: false, at: Date.now() });
            item.comments = (item.comments || 0) + 1;
            MiniDB.save();
            document.getElementById("modal-root").innerHTML = "";
            MiniUI.toast("Sent! A parent will check it 💌");
            MiniRouter.render();
          });
        }, 0);
      } else if (act === "share") {
        const url = location.href.split("#")[0] + "#/feed?video=" + encodeURIComponent(item.id);
        if (navigator.share) navigator.share({ title: item.title, url }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => MiniUI.toast("Link copied 🔗"));
        else MiniUI.toast("Share link: " + url);
        item.shares = (item.shares || 0) + 1;
        MiniDB.save();
      } else if (act === "more") {
        openMoreSheet(item);
      }
    });

    // Jump to the video from ?video=ID (share link) or the start, then keep position while the page is open.
    const wanted = (location.hash.split("video=")[1] || "");
    const startIdx = wanted ? Math.max(0, list.findIndex(v => v.id === decodeURIComponent(wanted))) : 0;
    requestAnimationFrame(() => {
      feed.scrollTop = startIdx * feed.clientHeight;
      activate(startIdx, { force: true });
    });

    feedCleanup = () => {
      io.disconnect();
      document.removeEventListener("keydown", onKey);
      slides.forEach(unloadSource);
    };
  });

  function listPage(route, title, filterFn, empty) {
    R(route, { perm: "child" }, (el) => {
      const user = MiniAuth.currentUser();
      const list = filterFn(MiniDB.get(), user);
      el.innerHTML = `
        <div class="container-kid has-bottomnav">
          <h1>${title}</h1>
          ${list.length ? `<div class="grid-videos">${list.map(MiniUI.videoCard).join("")}</div>` : MiniDash.emptyState("🧸", empty)}
        </div>
        ${bottomNav("#/" + route)}`;
      window.__playlist = list;
    });
  }

  listPage("favorites", "⭐ My favourites",
    (db, u) => db.favorites.filter(f => f.userId === u.id).map(f => db.videos.find(v => v.id === f.videoId)).filter(Boolean),
    "Tap the star on a video to save it here.");

  listPage("history", "🕘 Watch history",
    (db, u) => {
      const seen = new Set();
      return db.history.filter(h => h.userId === u.id).map(h => db.videos.find(v => v.id === h.videoId))
        .filter(v => v && !seen.has(v.id) && seen.add(v.id));
    },
    "Videos you watch will show up here.");

  listPage("playlists", "📂 My playlists",
    (db) => db.videos.filter(v => v.status === "published").slice(0, 4),
    "Playlists will appear here.");

  R("profile", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <div class="card" style="text-align:center;max-width:420px;margin:0 auto">
          <div class="mascot-big" style="font-size:80px">${esc(child.avatar || "🦊")}</div>
          <h2>${esc(child.name)}</h2>
          <p class="hint">Age ${esc(String(child.age || "-"))} · Daily limit ${esc(String(child.dailyLimit || "-"))} minutes</p>
          <p class="coin-purse" style="margin:10px auto">🪙 <strong>${child.coins || 0}</strong> coins earned in games</p>
          <button class="btn btn-danger" id="child-logout">🚪 Log out</button>
        </div>
      </div>
      ${bottomNav("#/profile")}`;
    el.querySelector("#child-logout").onclick = () => {
      MiniAuth.logout();
      MiniUI.toast("See you soon! 👋");
      MiniRouter.go("#/login");
    };
  });
})();