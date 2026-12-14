/* Games Zone hub: catalog cards, categories, favourites, sections — plus the three legacy
   mini-games (Memory Match, Math Quiz, Tap the Mole) that keep their existing routes.
   The hub is PUBLIC: guests see the free Games Zone (search, categories, featured, popular)
   rendered by games-public.js; logged-in users see the personalised child view with the
   shared sidebar layout. The five Phase-1 zone games and the guest demo engines live in
   games-zone.js / games-zone2.js / games-public.js via #/games/play/:id. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  function myChild(user) {
    const db = MiniDB.get();
    return db.children.find(c => c.parentId === user.id) || db.children[0] || { name: user.name, avatar: "🦊" };
  }

  function scores() {
    const db = MiniDB.get();
    db.gameScores = db.gameScores || [];
    return db.gameScores;
  }

  function saveScore(user, game, value) {
    const db = MiniDB.get();
    db.gameScores = db.gameScores || [];
    db.gameScores.unshift({ id: MiniDB.uid("g"), userId: user.id, game, value, at: Date.now() });
    db.gameScores = db.gameScores.slice(0, 100);
    MiniDB.save();
  }

  function bestScore(user, game) {
    const rows = scores().filter(s => s.userId === user.id && s.game === game);
    if (!rows.length) return null;
    return game === "memory" ? Math.min(...rows.map(r => r.value)) : Math.max(...rows.map(r => r.value));
  }

  function bottomNav(active) {
    const items = [
      ["#/child/dashboard", "🏠", "Home"],
      ["#/explore", "🔎", "Explore"],
      ["#/games", "🎮", "Games"],
      ["#/favorites", "⭐", "Favorites"],
      ["#/profile", "👤", "Profile"]
    ];
    return `<nav class="bottomnav" aria-label="Child navigation">${items.map(([h, ic, t]) =>
      `<a href="${h}" data-nav class="${active === h ? "active" : ""}"><span class="ic">${ic}</span>${t}</a>`).join("")}</nav>`;
  }

  function cleanup() {
    const root = document.getElementById("game-stage");
    if (root) root.innerHTML = "";
    clearInterval(window.__gameTimer);
    clearInterval(window.__gamePopTimer);
  }

  // Shared with games-money.js and games-budget.js so every game uses the same stage and navigation.
  window.MiniGames = { myChild, scores, saveScore, bestScore, bottomNav, cleanup };

  // ---------- GAMES ZONE HUB (public for guests, personalised for signed-in users) ----------
  R("games", {}, (el) => {
    cleanup();
    document.title = "Games Zone – MiniTok";
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", "Play safe, fun and educational kids games on MiniTok: ABC, puzzles, drawing, maths and more. Free demos, no login needed.");

    // Guests get the free public Games Zone (no login required).
    if (!MiniAuth.currentUser()) {
      if (window.MiniGamesPublic) window.MiniGamesPublic.hub(el);
      return;
    }

    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const db = MiniDB.get();
    const blocked = db.blockedGames || [];
    const eduOnly = !!child.eduOnly;
    const maxAge = child.gameMaxAge || 12;

    // Everything the child is allowed to see right now.
    const avail = (db.games || MiniDB.GAMES).filter(g =>
      g.status === "published" && g.enabled !== false &&
      !blocked.includes(g.id) && (g.age || 3) <= maxAge &&
      (!eduOnly || g.cat === "educational" || g.cat === "brain")
    );

    const favIds = (db.favGames || []).filter(f => f.childId === child.id).map(f => f.gameId);
    const sessions = (db.gameSessions || []).filter(s => s.childId === child.id);
    const playsOf = id => sessions.filter(s => s.gameId === id).length;
    const lastPlayed = id => sessions.filter(s => s.gameId === id).reduce((mx, s) => Math.max(mx, s.at), 0);

    const filter = window.__gzCat || "all";
    const shown = filter === "all" ? avail : avail.filter(g => g.cat === filter);

    const featured = avail.filter(g => g.playable);
    const recent = avail.filter(g => lastPlayed(g.id)).sort((a, b) => lastPlayed(b.id) - lastPlayed(a.id)).slice(0, 4);
    const popular = avail.slice().sort((a, b) => playsOf(b.id) - playsOf(a.id)).filter(g => playsOf(g.id) > 0).slice(0, 4);
    const recommended = avail.filter(g => !playsOf(g.id)).slice(0, 4);
    const favList = avail.filter(g => favIds.includes(g.id));

    // Minutes of game time used today vs the parent's limit.
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const used = Math.round(sessions.filter(s => s.at >= start.getTime()).reduce((a, s) => a + (s.dur || 0), 0) / 60);
    const limit = child.gameLimit || 45;
    const left = Math.max(0, limit - used);

    const cats = db.gameCats || MiniDB.GAME_CATS;

    function card(g) {
      const playable = !!g.playable;
      const fav = favIds.includes(g.id);
      const plays = playsOf(g.id);
      const stars = ((db.gameProgress || []).find(p => p.childId === child.id && p.gameId === g.id) || {}).stars || 0;
      return `<div class="card gz-card ${playable ? "" : "locked"}" data-game="${esc(g.id)}">
        <button class="gz-flag" data-flag="${esc(g.id)}" aria-label="Report ${esc(g.name)}">🚩</button>
        <button class="gz-heart ${fav ? "on" : ""}" data-fav="${esc(g.id)}" aria-label="${fav ? "Remove " + esc(g.name) + " from favourites" : "Add " + esc(g.name) + " to favourites"}" aria-pressed="${fav}">${fav ? "❤️" : "🤍"}</button>
        <div class="gz-thumb">${g.thumbImg ? `<img src="${esc(g.thumbImg)}" alt="${esc(g.name)} thumbnail" loading="lazy" onerror="this.remove()">` : esc(g.icon || "🎮")}</div>
        <h3 style="margin:0;font-size:17px">${esc(g.name)}</h3>
        <div class="gz-badges">
          <span class="badge">${esc(MiniDB.gameCat(g.cat).icon)} ${esc(MiniDB.gameCat(g.cat).name)}</span>
          <span class="badge badge-info">${g.age}+</span>
          ${plays ? `<span class="badge badge-warn">▶ ${plays}</span>` : ""}
          ${stars ? `<span class="gz-stars" aria-label="${stars} of 3 stars">${"⭐".repeat(stars)}</span>` : ""}
        </div>
        <p class="hint" style="margin:0">${esc(g.desc || "")}</p>
        ${playable
          ? `<a class="btn btn-sky gz-play" href="#/games/play/${esc(g.id)}" data-go="#/games/play/${esc(g.id)}">▶ Play now</a>`
          : `<button class="btn btn-ghost gz-play" disabled>Coming soon</button>`}
      </div>`;
    }

    function section(title, list, emptyIcon, emptyText) {
      return `<h2 class="section-title">${title}</h2>` +
        (list.length ? `<div class="gz-grid">${list.map(card).join("")}</div>` : MiniDash.emptyState(emptyIcon, emptyText));
    }

    // Render inside the shared child sidebar layout: the 🎮 Games entry stays visible and active.
    MiniDash.layout(el, "child", "#/games", (main) => {
      main.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="glass" style="padding:22px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:64px">🎮</div>
          <div style="flex:1;min-width:200px">
            <h1 style="margin:0 0 4px">Games Zone — play time, ${esc(child.name)}! 🌈</h1>
            <p class="hint" style="margin:0">Play, learn and beat your own high score.${eduOnly ? " Educational mode is on." : ""}</p>
          </div>
          <span class="gz-timechip ${left <= 5 ? "low" : ""}" role="status">⏱️ ${left} min left today</span>
          <div class="coin-purse" aria-label="You have ${child.coins || 0} coins">🪙 <strong>${child.coins || 0}</strong> coins</div>
        </section>
        <div class="chips" role="tablist" aria-label="Game categories">
          <button class="cat-chip ${filter === "all" ? "active" : ""}" data-cat="all">🎮 All</button>
          ${cats.map(c => `<button class="cat-chip ${filter === c.id ? "active" : ""}" data-cat="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</button>`).join("")}
        </div>
        <h2 class="section-title">⭐ Featured games</h2>
        ${featured.length ? `<div class="gz-grid">${featured.map(card).join("")}</div>` : MiniDash.emptyState("🎮", "No featured games are available for you right now.")}
        ${filter === "all"
          ? cats.map(c => section(`${esc(c.icon)} ${esc(c.name)} games`, avail.filter(g => g.cat === c.id), "🎮", `No ${c.name.toLowerCase()} games for you yet.`)).join("")
          : `<h2 class="section-title">${esc(MiniDB.gameCat(filter).icon)} ${esc(MiniDB.gameCat(filter).name)} (${shown.length})</h2>` +
            (shown.length ? `<div class="gz-grid">${shown.map(card).join("")}</div>` : MiniDash.emptyState("🎮", "No games in this category for you yet."))}
        ${section("🕘 Recently played", recent, "🕹️", "Play a game and it will show up here!")}
        ${section("🔥 Popular games", popular, "🔥", "Be the first to play this week!")}
        ${section("💡 Recommended for you", recommended, "💡", "You have played everything available!")}
        ${section("❤️ Favourite games", favList, "❤️", "No favourites yet — tap the heart on a game!")}
        <h2 class="section-title">🕹️ Classic mini games</h2>
        <div class="gz-grid">
          ${card({ id: "legacy-memory", name: "Memory Match (classic)", cat: "puzzle", age: 3, icon: "🧠", desc: "The original MiniTok memory game.", playable: true, status: "published", enabled: true })}
          ${card({ id: "legacy-math", name: "Math Quiz (classic)", cat: "educational", age: 5, icon: "🔢", desc: "60-second addition sprint.", playable: true, status: "published", enabled: true })}
          ${card({ id: "legacy-mole", name: "Tap the Mole (classic)", cat: "fun", age: 3, icon: "🐹", desc: "Tap the mole before it hides!", playable: true, status: "published", enabled: true })}
        </div>
      </div>`;

      // Legacy cards route to the classic games.
      const legacy = { "legacy-memory": "#/games/memory", "legacy-math": "#/games/math", "legacy-mole": "#/games/mole" };

      main.querySelectorAll("[data-cat]").forEach(c => c.onclick = () => { window.__gzCat = c.dataset.cat; MiniRouter.render(); });
      main.querySelectorAll("[data-fav]").forEach(b => b.onclick = () => {
        const id = b.dataset.fav;
        db.favGames = db.favGames || [];
        const i = db.favGames.findIndex(f => f.childId === child.id && f.gameId === id);
        if (i >= 0) db.favGames.splice(i, 1);
        else db.favGames.push({ childId: child.id, gameId: id });
        MiniDB.save();
        MiniRouter.render();
      });
      main.querySelectorAll("[data-flag]").forEach(b => b.onclick = async () => {
        const g = (db.games || []).find(x => x.id === b.dataset.flag);
        const ok = await MiniUI.confirmDialog("Report " + ((g && g.name) || "this game") + " to a grown-up?");
        if (!ok) return;
        db.reports.unshift({ id: MiniDB.uid("rp"), type: "game", gameId: b.dataset.flag, userId: user.id, message: "Game reported: " + ((g && g.name) || b.dataset.flag), status: "open", at: Date.now() });
        MiniDB.save();
        MiniUI.toast("Thanks for telling us 🚩");
      });
      main.querySelectorAll(".gz-card[data-game]").forEach(c => {
        const id = c.dataset.game;
        if (!legacy[id]) return; // real zone cards navigate via their Play now link
        c.querySelectorAll(".gz-play").forEach(p => p.onclick = e => { e.preventDefault(); MiniRouter.go(legacy[id]); });
      });
    });
    // Keep the thumb-friendly bottom navigation on phones (Games tab highlighted).
    el.insertAdjacentHTML("beforeend", bottomNav("#/games"));
  });

  // Shared stage: a card area where each game renders and a Back button.
  function stage(el, title, bodyHtml) {
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="game-back">← Back to games</button>
          <h1 style="margin:0;font-size:clamp(20px,3vw,28px)">${esc(title)}</h1>
        </div>
        <div class="card" id="game-stage">${bodyHtml}</div>
      </div>
      ${bottomNav("#/games")}`;
    el.querySelector("#game-back").onclick = () => MiniRouter.go("#/games");
    return el.querySelector("#game-stage");
  }
  window.__miniStage = stage;

  // ---------- MEMORY MATCH (classic) ----------
  R("games/memory", { perm: "child" }, (el) => {
    cleanup();
    const user = MiniAuth.currentUser();
    const EMOJI = ["🐰", "🦊", "🐻", "🐼", "🐸", "🐙", "🦄", "🐢"];
    const stageEl = stage(el, "🧠 Memory Match", `
      <p class="hint">Tap two cards. Find all ${EMOJI.length} pairs in as few moves as you can!</p>
      <div class="game-hud"><span>Moves: <strong id="mm-moves">0</strong></span><span>Pairs: <strong id="mm-pairs">0</strong>/${EMOJI.length}</span></div>
      <div class="mm-grid" id="mm-grid" aria-label="Memory game board"></div>
      <div id="mm-done"></div>`);

    const deck = EMOJI.concat(EMOJI).sort(() => Math.random() - 0.5);
    let first = null, lock = false, moves = 0, pairs = 0;

    stageEl.querySelector("#mm-grid").innerHTML = deck.map((e, i) =>
      `<button class="mm-card" data-i="${i}" data-e="${e}" aria-label="Hidden card"><span class="mm-face">❓</span><span class="mm-face mm-back">${e}</span></button>`).join("");

    stageEl.querySelectorAll(".mm-card").forEach(card => {
      card.onclick = () => {
        if (lock || card.classList.contains("open") || card.classList.contains("done")) return;
        card.classList.add("open");
        if (!first) { first = card; return; }
        moves++;
        stageEl.querySelector("#mm-moves").textContent = moves;
        if (first.dataset.e === card.dataset.e) {
          first.classList.add("done"); card.classList.add("done");
          first = null; pairs++;
          stageEl.querySelector("#mm-pairs").textContent = pairs;
          if (pairs === EMOJI.length) {
            saveScore(user, "memory", moves);
            stageEl.querySelector("#mm-done").innerHTML =
              `<div class="empty"><div class="big">🎉</div><p>You did it in <strong>${moves}</strong> moves!</p>
               <button class="btn btn-mint" id="mm-again">Play again</button></div>`;
            stageEl.querySelector("#mm-again").onclick = () => MiniRouter.render();
            MiniUI.toast("Great memory! 🎉");
          }
        } else {
          lock = true;
          const a = first;
          setTimeout(() => { a.classList.remove("open"); card.classList.remove("open"); first = null; lock = false; }, 700);
        }
      };
    });
  });

  // ---------- MATH QUIZ (classic) ----------
  R("games/math", { perm: "child" }, (el) => {
    cleanup();
    const user = MiniAuth.currentUser();
    const stageEl = stage(el, "🔢 Math Quiz", `
      <p class="hint">Choose the right answer. You have 60 seconds!</p>
      <div class="game-hud"><span>⏱️ <strong id="mq-time">60</strong>s</span><span>Score: <strong id="mq-score">0</strong></span></div>
      <div id="mq-q" class="mq-question"></div>
      <div class="mq-answers" id="mq-answers"></div>
      <div id="mq-done"></div>`);

    let score = 0, time = 60, answer = 0;
    const qEl = stageEl.querySelector("#mq-q");
    const aEl = stageEl.querySelector("#mq-answers");

    function ask() {
      const a = 1 + Math.floor(Math.random() * 9);
      const b = 1 + Math.floor(Math.random() * 9);
      answer = a + b;
      qEl.textContent = a + " + " + b + " = ?";
      const opts = new Set([answer]);
      while (opts.size < 3) opts.add(Math.max(2, answer + (Math.floor(Math.random() * 7) - 3)));
      const shuffled = Array.from(opts).sort(() => Math.random() - 0.5);
      aEl.innerHTML = shuffled.map(n => `<button class="btn btn-ghost mq-opt" data-n="${n}">${n}</button>`).join("");
      aEl.querySelectorAll(".mq-opt").forEach(btn => btn.onclick = () => {
        if (Number(btn.dataset.n) === answer) {
          score++;
          stageEl.querySelector("#mq-score").textContent = score;
          MiniUI.toast("Correct! ✅");
        } else {
          MiniUI.toast("Oops, it was " + answer, "error");
        }
        ask();
      });
    }

    window.__gameTimer = setInterval(() => {
      time--;
      const t = stageEl.querySelector("#mq-time");
      if (t) t.textContent = time;
      if (time <= 0) {
        clearInterval(window.__gameTimer);
        saveScore(user, "math", score);
        qEl.textContent = "";
        aEl.innerHTML = "";
        stageEl.querySelector("#mq-done").innerHTML =
          `<div class="empty"><div class="big">🏆</div><p>Time! You answered <strong>${score}</strong> correctly.</p>
           <button class="btn btn-mint" id="mq-again">Play again</button></div>`;
        stageEl.querySelector("#mq-again").onclick = () => MiniRouter.render();
      }
    }, 1000);
    ask();
  });

  // ---------- TAP THE MOLE (classic) ----------
  R("games/mole", { perm: "child" }, (el) => {
    cleanup();
    const user = MiniAuth.currentUser();
    const stageEl = stage(el, "🐹 Tap the Mole", `
      <p class="hint">Tap the mole every time it pops up. 30 seconds!</p>
      <div class="game-hud"><span>⏱️ <strong id="tm-time">30</strong>s</span><span>Taps: <strong id="tm-score">0</strong></span></div>
      <div class="tm-grid" id="tm-grid" aria-label="Mole game board">
        ${Array.from({ length: 9 }, (_, i) => `<button class="tm-hole" data-i="${i}" aria-label="Hole ${i + 1}"><span class="tm-mole" hidden>🐹</span></button>`).join("")}
      </div>
      <div id="tm-done"></div>`);

    const holes = Array.from(stageEl.querySelectorAll(".tm-hole"));
    let score = 0, time = 30, active = null;

    function pop() {
      if (active !== null) holes[active].querySelector(".tm-mole").hidden = true;
      active = Math.floor(Math.random() * holes.length);
      holes[active].querySelector(".tm-mole").hidden = false;
    }
    const popTimer = setInterval(pop, 850);
    window.__gamePopTimer = popTimer;

    holes.forEach((h, i) => {
      h.onclick = () => {
        if (i !== active) return;
        score++;
        stageEl.querySelector("#tm-score").textContent = score;
        holes[active].querySelector(".tm-mole").hidden = true;
        active = null;
        pop();
      };
    });

    window.__gameTimer = setInterval(() => {
      time--;
      const t = stageEl.querySelector("#tm-time");
      if (t) t.textContent = time;
      if (time <= 0) {
        clearInterval(popTimer);
        if (active !== null) holes[active].querySelector(".tm-mole").hidden = true;
        saveScore(user, "mole", score);
        stageEl.querySelector("#tm-done").innerHTML =
          `<div class="empty"><div class="big">🐹</div><p>You tapped <strong>${score}</strong> moles!</p>
           <button class="btn btn-mint" id="tm-again">Play again</button></div>`;
        stageEl.querySelector("#tm-again").onclick = () => MiniRouter.render();
      }
    }, 1000);
  });
})();