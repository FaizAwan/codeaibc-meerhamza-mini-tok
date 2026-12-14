/* Public website pages: Home, About, Explore, Categories, Safety, Parent Guide, Contact, Terms and Privacy.
   The Games link is part of the main public navigation so every visitor can reach the Games Zone.
   The homepage is games-first: the free games gallery leads, videos follow. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  function publicNav(active) {
    const links = [["#/", "Home"], ["#/explore", "Explore"], ["#/games", "Games"], ["#/categories", "Categories"], ["#/about", "About"], ["#/safety", "Safety"], ["#/parent-guide", "Parent Guide"], ["#/contact", "Contact"]];
    const user = MiniAuth.currentUser();
    // Super Admin gets a dedicated navigation entry to the master control dashboard.
    if (user && MiniAuth.isSuperAdmin(user)) links.push(["#/master/dashboard", "Super Admin"]);
    const cta = user
      ? `<a class="btn btn-mint btn-sm" href="${MiniAuth.homeFor(user.role)}">My Dashboard</a>`
      : `<a class="btn btn-sky btn-sm" href="#/login/select">Log in</a> <a class="btn btn-mint btn-sm" href="#/login">Sign Up</a>`;
    return `<nav class="topnav"><div class="topnav-inner">
      <a class="brand" href="#/"><span>🐰</span> MiniTok</a>
      <div class="nav-links">${links.map(([h, t]) => `<a href="${h}" data-nav class="${active === h ? "active" : ""}">${t}</a>`).join("")}</div>
      ${cta}
    </div></nav>`;
  }

  function footer() {
    return `<footer class="container-kid" style="margin-top:40px;text-align:center" >
      <div class="hint">© MiniTok · <a href="#/terms">Terms</a> · <a href="#/privacy">Privacy</a> · <a href="#/contact">Contact</a></div>
    </footer>`;
  }

  function shell(path, html) {
    return `${publicNav(path)}<main class="container-kid">${html}</main>${footer()}`;
  }

  function publishedVideos() {
    return MiniDB.get().videos.filter(v => v.status === "published");
  }

  function renderCard(list, emptyText) {
    if (!list.length) return `<div class="empty"><div class="big">🧸</div><p>${esc(emptyText || "No videos yet.")}</p></div>`;
    return `<div class="grid-videos">${list.map(MiniUI.videoCard).join("")}</div>`;
  }

  R("", {}, (el) => {
    const featured = publishedVideos().slice(0, 4);
    // Games lead the homepage: every published game with its real SVG thumbnail.
    const games = (MiniDB.get().games || MiniDB.GAMES).filter(g => g.status === "published" && g.enabled !== false).slice(0, 8);
    el.innerHTML = shell("#/", `
      <section class="hero">
        <div class="mascot-big">🐰</div>
        <h1>Welcome to <span style="color:#7b61d9">MiniTok</span> ✨</h1>
        <p>A safe, cute home for short videos and games made for little minds. Parents stay in control, and every video is reviewed by a real human before kids see it.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
          <a class="btn btn-yellow" href="#/games">🎮 Play games</a>
          <a class="btn btn-sky" href="#/explore">▶ Watch videos</a>
          <a class="btn btn-ghost" href="#/login">Parent sign up</a>
        </div>
      </section>
      <h2 class="section-title">🎮 Games Gallery</h2>
      <p class="hint" style="margin-bottom:12px">Letters, numbers, puzzles, drawing and more — log in with a child account to play.</p>
      <div class="gz-grid" style="margin-bottom:8px">
        ${games.map(g => `<a class="card gz-card ${g.playable ? "" : "locked"}" href="#/games/play/${esc(g.id)}" data-go="#/games/play/${esc(g.id)}" style="text-decoration:none;color:inherit">
          <div class="gz-thumb">${window.MiniGamesZone.gameThumb(g)}</div>
          <h3 style="margin:0;font-size:17px">${esc(g.name)}</h3>
          <span class="badge badge-info">${g.age}+</span>
          <span class="btn btn-sky gz-play">▶ Play Now</span>
        </a>`).join("")}
      </div>
      <p style="text-align:center;margin-bottom:20px"><a href="#/games" data-go="#/games">See all games →</a></p>
      <h2 class="section-title">⭐ Popular videos right now</h2>
      ${renderCard(featured)}
      <div class="two-col" style="margin-top:28px">
        <div class="card"><h3>🛡️ Safe by design</h3><p class="hint">No public chat, no strangers, no targeted ads.</p></div>
        <div class="card"><h3>👀 Human-reviewed</h3><p class="hint">Moderators approve every video before it is published.</p></div>
      </div>`);
    window.__playlist = featured;
  });

  R("about", {}, (el) => {
    el.innerHTML = shell("#/about", `
      <section class="hero"><div class="mascot-big">🦊</div><h1>About MiniTok</h1>
      <p>We believe children deserve a playful, screen-friendly space built around learning, kindness and imagination.</p></section>
      <div class="two-col">
        <div class="card"><h3>Our mission</h3><p>Short, joyful videos and games that teach letters, numbers, science and stories.</p></div>
        <div class="card"><h3>Our promise</h3><p>No ads aimed at children, no public profiles, no location sharing.</p></div>
      </div>`);
  });

  R("explore", {}, (el) => {
    const page = (window.__pages || {}).explore || 1;
    const q = (window.__exploreQ || "").toLowerCase();
    const all = publishedVideos().filter(v => !q || v.title.toLowerCase().includes(q));
    const pg = MiniUI.paginate(all, page, 8);
    window.__playlist = all;
    window.__pages = window.__pages || {}; window.__pages.explore = pg.page;
    el.innerHTML = shell("#/explore", `
      <section class="hero" style="padding-bottom:12px"><h1>Explore videos 🔎</h1></section>
      <div class="toolbar"><input class="input" id="exq" placeholder="Search videos…" value="${esc(window.__exploreQ || "")}" aria-label="Search videos"></div>
      ${renderCard(pg.slice, "Nothing found. Try another search!")}
      ${MiniUI.pagerHtml(pg.page, pg.total, "explore")}`);
    el.querySelector("#exq").addEventListener("input", e => {
      window.__exploreQ = e.target.value; window.__pages.explore = 1; MiniRouter.render();
    });
  });

  R("categories", {}, (el) => {
    el.innerHTML = shell("#/categories", `
      <section class="hero" style="padding-bottom:12px"><h1>Categories 🗂️</h1></section>
      <div class="grid-videos">${MiniDB.CATEGORIES.map(c => {
        const n = publishedVideos().filter(v => v.category === c.id).length;
        return `<a class="card" href="#/explore" style="text-decoration:none;color:inherit;text-align:center" data-go="#/explore"><div style="font-size:40px">${c.icon}</div><h4 style="margin:8px 0 2px">${esc(c.name)}</h4><p class="hint">${n} videos</p></a>`;
      }).join("")}</div>`);
  });

  R("safety", {}, (el) => {
    el.innerHTML = shell("#/safety", `
      <section class="hero"><div class="mascot-big">🛡️</div><h1>Safety Center</h1></section>
      <div class="two-col">
        <div class="card"><h3>🔒 Restricted search</h3><p class="hint">Only age-appropriate, approved content appears.</p></div>
        <div class="card"><h3>🚫 No strangers</h3><p class="hint">No public messaging or unrestricted comments.</p></div>
        <div class="card"><h3>⏱️ Screen-time limits</h3><p class="hint">Parents set daily limits for each child.</p></div>
        <div class="card"><h3>🚩 Report content</h3><p class="hint">Use the report button on any video. Our moderators act quickly.</p></div>
      </div>`);
  });

  R("parent-guide", {}, (el) => {
    el.innerHTML = shell("#/parent-guide", `
      <section class="hero"><div class="mascot-big">📘</div><h1>Parent Guide</h1></section>
      <div class="card">
        <ol style="line-height:1.9">
          <li>Create a parent account and set a 4-digit PIN.</li>
          <li>Add a child profile with their age and avatar.</li>
          <li>Set a child login (username + secret PIN) in Child Profiles.</li>
          <li>Set daily screen-time and game limits, then review history and reports.</li>
          <li>Approve or block any content your child sees.</li>
        </ol>
      </div>`);
  });

  R("contact", {}, (el) => {
    el.innerHTML = shell("#/contact", `
      <section class="hero"><div class="mascot-big">✉️</div><h1>Contact Us</h1></section>
      <form class="card" id="contact-form" style="max-width:560px;margin:0 auto">
        <div class="field"><label for="cn">Your name</label><input class="input" id="cn" required></div>
        <div class="field"><label for="ce">Email</label><input class="input" id="ce" type="email" required></div>
        <div class="field"><label for="cm">Message</label><textarea class="input" id="cm" required></textarea></div>
        <button class="btn btn-mint" type="submit">Send message</button>
      </form>`);
    el.querySelector("#contact-form").addEventListener("submit", e => {
      e.preventDefault();
      const db = MiniDB.get();
      db.reports.unshift({ id: MiniDB.uid("ct"), type: "contact", name: el.querySelector("#cn").value, email: el.querySelector("#ce").value, message: el.querySelector("#cm").value, status: "open", at: Date.now() });
      MiniDB.save();
      MiniUI.toast("Thanks! We will reply soon. 💌");
      e.target.reset();
    });
  });

  R("terms", {}, (el) => {
    el.innerHTML = shell("#/terms", `<div class="card"><h1>Terms of Use</h1><p>By using MiniTok you agree to use the service responsibly, with parental supervision for children under 13.</p></div>`);
  });

  R("privacy", {}, (el) => {
    el.innerHTML = shell("#/privacy", `<div class="card"><h1>Privacy Policy</h1><p>We do not sell children's data, show targeted advertising to children, or publish child profiles or locations.</p></div>`);
  });
})();