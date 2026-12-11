/* Main post-login dashboard (#/dashboard): welcome, mascot, stats, favourites, recents, recommendations and quick navigation. */
(function () {
  const esc = MiniUI.esc;

  function favoriteList(userId) {
    const db = MiniDB.get();
    return db.favorites.filter(f => f.userId === userId).map(f => db.videos.find(v => v.id === f.videoId)).filter(Boolean);
  }

  function recentList(userId) {
    const db = MiniDB.get();
    const seen = new Set();
    const out = [];
    db.history.filter(h => h.userId === userId).forEach(h => {
      if (seen.has(h.videoId)) return;
      const v = db.videos.find(x => x.id === h.videoId);
      if (v) { seen.add(h.videoId); out.push({ v, at: h.at }); }
    });
    return out.slice(0, 6);
  }

  function dailyActivity(userId) {
    const db = MiniDB.get();
    const labels = [], data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString(undefined, { weekday: "short" }));
      data.push(db.history.filter(h => h.userId === userId && new Date(h.at).toDateString() === d.toDateString()).length);
    }
    return { labels, data };
  }

  function popularCategories() {
    const db = MiniDB.get();
    return MiniDB.CATEGORIES
      .map(c => ({ c, views: db.videos.filter(v => v.category === c.id && v.status === "published").reduce((a, v) => a + (v.views || 0), 0) }))
      .sort((a, b) => b.views - a.views).slice(0, 6);
  }

  function recommended(userId) {
    const db = MiniDB.get();
    const watchedCats = new Set(db.history.filter(h => h.userId === userId).map(h => (db.videos.find(v => v.id === h.videoId) || {}).category));
    const pool = db.videos.filter(v => v.status === "published");
    return pool.sort((a, b) => (watchedCats.has(b.category) ? 1 : 0) - (watchedCats.has(a.category) ? 1 : 0) || (b.views || 0) - (a.views || 0)).slice(0, 4);
  }

  MiniRouter.route("dashboard", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const db = MiniDB.get();
    const child = db.children.find(c => c.parentId === user.id) || db.children[0];
    const name = user.role === "child" ? user.name : (child ? child.name : user.name);
    const watched = db.history.filter(h => h.userId === user.id).length;
    const favs = favoriteList(user.id);
    const recents = recentList(user.id);
    const recs = recommended(user.id);
    const activity = dailyActivity(user.id);
    const notes = db.notifications.filter(n => n.userId === user.id).slice(0, 5);
    const quick = [
      ["#/feed", "🎬", "Watch videos", "Start the vertical feed", "btn-sky"],
      ["#/explore", "🔎", "Explore", "Find new favourites", "btn-mint"],
      ["#/favorites", "⭐", "My favourites", "Saved videos", "btn-yellow"],
      ["#/history", "🕘", "Watch history", "What you watched", "btn-peach"]
    ];

    el.innerHTML = `
      <div class="container-kid">
        <section class="glass" style="padding:22px;display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:72px">🐰</div>
          <div style="flex:1;min-width:200px">
            <h1 style="margin:0 0 4px;font-size:clamp(24px,4vw,34px)">Hi ${esc(name)}! 👋</h1>
            <p class="hint" style="margin:0">Ready for some fun today? You have ${favs.length} favourites and ${notes.length} new notifications.</p>
          </div>
          <a class="btn btn-sky" href="#/feed">▶ Start watching</a>
        </section>

        <div class="stats-grid" style="margin-bottom:18px">
          ${MiniDash.statCard("Videos watched", watched, "🎥", "#9fd8f5")}
          ${MiniDash.statCard("Favourite videos", favs.length, "⭐", "#ffec9e")}
          ${MiniDash.statCard("Recently watched", recents.length, "🕘", "#b5ecd6")}
          ${MiniDash.statCard("Notifications", notes.length, "🔔", "#ffd7bf")}
        </div>

        <div class="two-col" style="margin-bottom:18px">
          <div class="chart-card"><h3 style="margin-top:0">📅 Daily activity (last 7 days)</h3><canvas id="act-chart"></canvas></div>
          <div class="chart-card"><h3 style="margin-top:0">🧩 Popular categories</h3><canvas id="cat-chart"></canvas></div>
        </div>

        <h2 class="section-title">🧭 Quick navigation</h2>
        <div class="grid-videos" style="grid-template-columns:repeat(2,1fr);margin-bottom:18px">
          ${quick.map(([h, ic, t, s, cls]) => `<a class="card" href="${h}" data-go="${h}" style="text-decoration:none;color:inherit;display:flex;gap:12px;align-items:center">
            <span style="font-size:34px">${ic}</span><span><strong>${t}</strong><br><span class="hint">${s}</span></span></a>`).join("")}
        </div>

        <h2 class="section-title">🕘 Recently watched</h2>
        ${recents.length ? `<div class="grid-videos">${recents.map(r => MiniUI.videoCard(r.v)).join("")}</div>` : MiniDash.emptyState("🍿", "Videos you watch will appear here.")}

        <h2 class="section-title">⭐ My favourite videos</h2>
        ${favs.length ? `<div class="grid-videos">${favs.map(MiniUI.videoCard).join("")}</div>` : MiniDash.emptyState("⭐", "Tap the star on a video to save it here.")}

        <h2 class="section-title">💡 Recommended for you</h2>
        <div class="grid-videos">${recs.map(MiniUI.videoCard).join("")}</div>

        <div class="two-col" style="margin-top:18px">
          <div class="card">
            <h3 style="margin-top:0">🧸 Popular categories</h3>
            <div class="chips">${popularCategories().map(p => `<a class="cat-chip" href="#/explore" data-go="#/explore">${p.c.icon} ${esc(p.c.name)}</a>`).join("")}</div>
          </div>
          <div class="card">
            <h3 style="margin-top:0">🔔 Notifications</h3>
            ${notes.length ? notes.map(n => `<div class="switch-row"><span>${esc(n.message)}</span><span class="hint">${MiniUI.fmtDate(n.at)}</span></div>`).join("") : `<p class="hint">No notifications right now. 🌈</p>`}
          </div>
        </div>
      </div>`;

    MiniCharts.bar("act-chart", activity.labels, activity.data, "Videos");
    MiniCharts.categoryBars("cat-chart");
  });
})();