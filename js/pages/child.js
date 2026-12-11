/* Child dashboard (#/child/dashboard) and the child's vertical video feed (#/feed). */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  function myChild(user) {
    const db = MiniDB.get();
    return db.children.find(c => c.parentId === user.id) || db.children[0] || { name: user.name, avatar: "🦊" };
  }

  function bottomNav(active) {
    const items = [["#/child/dashboard", "🏠", "Home"], ["#/feed", "🎬", "Watch"], ["#/favorites", "⭐", "Favourites"], ["#/history", "🕘", "History"]];
    return `<nav class="bottomnav" aria-label="Child navigation">${items.map(([h, ic, t]) =>
      `<a href="${h}" data-nav class="${active === h ? "active" : ""}"><span class="ic">${ic}</span>${t}</a>`).join("")}</nav>`;
  }

  R("child/dashboard", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const db = MiniDB.get();
    const watched = db.history.filter(h => h.userId === user.id).length;
    const favs = db.favorites.filter(f => f.userId === user.id).length;
    const published = db.videos.filter(v => v.status === "published");
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="glass" style="padding:22px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:72px">${esc(child.avatar || "🦊")}</div>
          <div style="flex:1;min-width:200px">
            <h1 style="margin:0 0 4px">Hi ${esc(child.name)}! 🌈</h1>
            <p class="hint" style="margin:0">What do you want to learn today?</p>
          </div>
          <a class="btn btn-sky" href="#/feed" data-go="#/feed">▶ Start watching</a>
        </section>
        <div class="stats-grid" style="margin-bottom:18px">
          ${MiniDash.statCard("Videos watched", watched, "🎥", "#9fd8f5")}
          ${MiniDash.statCard("My favourites", favs, "⭐", "#ffec9e")}
          ${MiniDash.statCard("Categories", MiniDB.CATEGORIES.length, "🧩", "#b5ecd6")}
          ${MiniDash.statCard("New videos", published.length, "🆕", "#ffd7bf")}
        </div>
        <h2 class="section-title">🧸 Pick a category</h2>
        <div class="chips">${MiniDB.CATEGORIES.map(c => `<a class="cat-chip" href="#/explore" data-go="#/explore">${c.icon} ${esc(c.name)}</a>`).join("")}</div>
        <h2 class="section-title">🎬 Videos for you</h2>
        <div class="grid-videos">${published.slice(0, 8).map(MiniUI.videoCard).join("")}</div>
      </div>
      ${bottomNav("#/child/dashboard")}`;
    window.__playlist = published;
  });

  // Vertical feed: the full published list with previous/next and the player controls.
  R("feed", { perm: "child" }, (el) => {
    const user = MiniAuth.currentUser();
    const list = MiniDB.get().videos.filter(v => v.status === "published");
    el.innerHTML = `
      <div class="container-kid has-bottomnav" style="text-align:center">
        <h1 style="margin:10px 0 6px">🎬 Video feed</h1>
        <p class="hint">Swipe up/down or use the arrows to browse. Tap ▶ to play.</p>
        <div class="grid-videos" style="margin:16px 0">${list.map(MiniUI.videoCard).join("")}</div>
        ${list.length ? `<button class="btn btn-mint" data-open="${esc(list[0].id)}">▶ Play the feed</button>` : MiniDash.emptyState("🎞️", "No videos yet. Check back soon!")}
      </div>
      ${bottomNav("#/feed")}`;
    window.__playlist = list;
    if (user) MiniRouter.match; // keeps the child signed in for the player
  });

  R("explore", { perm: "child" }, (el) => {
    const list = MiniDB.get().videos.filter(v => v.status === "published");
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <h1>🔎 Explore videos</h1>
        <div class="chips" style="margin-bottom:12px">${MiniDB.CATEGORIES.map(c => `<span class="cat-chip">${c.icon} ${esc(c.name)}</span>`).join("")}</div>
        <div class="grid-videos">${list.map(MiniUI.videoCard).join("")}</div>
      </div>
      ${bottomNav("#/explore")}`;
    window.__playlist = list;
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
    (db, u) => db.videos.filter(v => v.status === "published").slice(0, 4),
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