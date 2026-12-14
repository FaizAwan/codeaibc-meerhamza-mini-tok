/* PUBLIC Games Zone for guests: the free hub (#/games without login), the guest game shell
   (score, sound, difficulty, stars, guest best scores in browser storage) and five new
   genuinely playable engines: Shape Matching, Animal Matching, Bubble Pop, Coloring Book
   and Maze Adventure. Logged-in children play these through the normal zone shell. */
(function () {
  const Z = window.MiniGamesZone;
  const esc = MiniUI.esc;
  const GUEST_KEY = "minitok_guest_scores";

  function guestScores() {
    try { return JSON.parse(localStorage.getItem(GUEST_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveGuestScore(gameId, score, better) {
    const s = guestScores();
    if (s[gameId] === undefined || (better === "low" ? score < s[gameId] : score > s[gameId])) s[gameId] = score;
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ }
  }

  const PUB = window.MiniGamesPublic = {};

  // ---------- PUBLIC GAMES HUB (guest view of #/games) ----------
  PUB.hub = function (el) {
    const db = MiniDB.get();
    const games = (db.games || MiniDB.GAMES).filter(g => g.status === "published" && g.enabled !== false);
    const cats = db.gameCats || MiniDB.GAME_CATS;
    const playsOf = id => (db.gameSessions || []).filter(s => s.gameId === id).length;
    const filter = window.__gzCat || "all";
    const q = (window.__gzQ || "").toLowerCase();
    const shown = games.filter(g =>
      (filter === "all" || g.cat === filter) &&
      (!q || g.name.toLowerCase().includes(q) || (g.desc || "").toLowerCase().includes(q))
    );
    const featured = games.filter(g => g.playable).slice(0, 5);
    const popular = games.slice().sort((a, b) => playsOf(b.id) - playsOf(a.id)).slice(0, 4);
    const best = guestScores();

    function card(g) {
      const playable = !!g.playable;
      const stars = best[g.id] !== undefined ? "🏆" : "";
      return `<div class="card gz-card ${playable ? "" : "locked"}">
        <div class="gz-thumb">${g.thumbImg ? `<img src="${esc(g.thumbImg)}" alt="${esc(g.name)} thumbnail" loading="lazy" onerror="this.remove()">` : esc(g.icon || "🎮")}</div>
        <h3 style="margin:0;font-size:17px">${esc(g.name)}</h3>
        <div class="gz-badges">
          <span class="badge">${esc(MiniDB.gameCat(g.cat).icon)} ${esc(MiniDB.gameCat(g.cat).name)}</span>
          <span class="badge badge-info">${g.age}+</span>
          ${g.playable ? `<span class="badge badge-warn">🆓 Free demo</span>` : ""}
          ${stars ? `<span class="gz-stars" aria-label="You have a high score here">${stars}</span>` : ""}
        </div>
        <p class="hint" style="margin:0">${esc(g.desc || "")}</p>
        ${playable
          ? `<a class="btn btn-sky gz-play" href="#/games/play/${esc(g.id)}" data-go="#/games/play/${esc(g.id)}">▶ Play free</a>`
          : `<a class="btn btn-ghost gz-play" href="#/login" data-go="#/login">🔒 Sign up to play</a>`}
      </div>`;
    }

    function section(title, list, emptyIcon, emptyText) {
      return `<h2 class="section-title">${title}</h2>` +
        (list.length ? `<div class="gz-grid">${list.map(card).join("")}</div>` : MiniDash.emptyState(emptyIcon, emptyText));
    }

    el.innerHTML = `
      <nav class="topnav"><div class="topnav-inner">
        <a class="brand" href="#/"><span>🐰</span> MiniTok</a>
        <div class="nav-links">
          <a href="#/" data-nav>Home</a><a href="#/explore" data-nav>Explore</a>
          <a href="#/games" data-nav class="active">Games</a><a href="#/categories" data-nav>Categories</a><a href="#/about" data-nav>About</a>
        </div>
        <a class="btn btn-sky btn-sm" href="#/login" data-go="#/login">Login</a>
        <a class="btn btn-mint btn-sm" href="#/login" data-go="#/login">Sign Up</a>
      </div></nav>
      <main class="container-kid">
        <section class="glass" style="padding:24px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:64px">🎮</div>
          <div style="flex:1;min-width:220px">
            <h1 style="margin:0 0 4px">Games Zone — play free, no account needed! 🌈</h1>
            <p class="hint" style="margin:0">10 free demo games for every visitor. Sign up to save progress, earn stars and unlock the full zone.</p>
          </div>
          <a class="btn btn-mint" href="#/login" data-go="#/login">✨ Sign up free</a>
        </section>
        <div class="toolbar">
          <input class="input" id="gz-q" placeholder="Search games…" value="${esc(window.__gzQ || "")}" aria-label="Search games">
        </div>
        <div class="chips" role="tablist" aria-label="Game categories">
          <button class="cat-chip ${filter === "all" ? "active" : ""}" data-cat="all">🎮 All</button>
          ${cats.map(c => `<button class="cat-chip ${filter === c.id ? "active" : ""}" data-cat="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</button>`).join("")}
        </div>
        ${section("⭐ Featured free games", featured, "🎮", "No games available right now.")}
        ${section("🔥 Popular games", popular, "🔥", "Be the first to play!")}
        <h2 class="section-title">🎮 ${filter === "all" ? "All games" : esc(MiniDB.gameCat(filter).name)} ${q ? "(search results)" : ""} (${shown.length})</h2>
        ${shown.length ? `<div class="gz-grid">${shown.map(card).join("")}</div>` : MiniDash.emptyState("🔍", "No games match your search. Try another word!")}
        <div class="card" style="margin-top:24px;text-align:center">
          <h3 style="margin-top:0">Want to save scores and stars? 🏆</h3>
          <p class="hint">Guest progress is kept in this browser only. Create a free account to keep it forever.</p>
          <a class="btn btn-sky" href="#/login" data-go="#/login">Sign up / Log in</a>
        </div>
      </main>
      <footer class="container-kid" style="margin-top:30px;text-align:center"><div class="hint">© MiniTok · <a href="#/terms">Terms</a> · <a href="#/privacy">Privacy</a></div></footer>`;

    el.querySelector("#gz-q").addEventListener("input", e => { window.__gzQ = e.target.value; MiniRouter.render(); });
    el.querySelectorAll("[data-cat]").forEach(c => c.onclick = () => { window.__gzCat = c.dataset.cat; MiniRouter.render(); });
  };

  // ---------- GUEST GAME SHELL ----------
  PUB.openGuest = function (el, game) {
    const back = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" id="gz-back">← Back to games</button>
      <h1 style="margin:0;font-size:clamp(20px,3vw,28px)">${esc(game.icon || "🎮")} ${esc(game.name)} <span class="badge badge-warn">Free demo</span></h1></div>`;

    const blocked = (icon, text, showLogin) => {
      el.innerHTML = `<nav class="topnav"><div class="topnav-inner"><a class="brand" href="#/"><span>🐰</span> MiniTok</a>
        <div class="nav-links"><a href="#/games" data-nav>Games</a></div>
        <a class="btn btn-sky btn-sm" href="#/login" data-go="#/login">Login</a></div></nav>
        <main class="container-kid">${back}<div class="card">${MiniDash.emptyState(icon, text)}</div>
        ${showLogin ? `<div style="text-align:center;margin-top:14px"><a class="btn btn-mint" href="#/login" data-go="#/login">✨ Sign up free</a></div>` : ""}</main>`;
      el.querySelector("#gz-back").onclick = () => MiniRouter.go("#/games");
    };

    if (game.status !== "published" || game.enabled === false) return blocked("🛠️", "This game is paused by the platform owner right now.", false);
    if (!game.playable) return blocked("🔒", "This game is part of the full zone. Sign up free to play it with a child account!", true);

    const best = guestScores()[game.id];
    el.innerHTML = `<nav class="topnav"><div class="topnav-inner"><a class="brand" href="#/"><span>🐰</span> MiniTok</a>
        <div class="nav-links"><a href="#/games" data-nav>Games</a></div>
        <a class="btn btn-mint btn-sm" href="#/login" data-go="#/login">Sign up free</a></div></nav>
      <main class="container-kid">${back}
      <div class="gz-hud" role="toolbar" aria-label="Game controls">
        <span>Score: <strong id="gz-score">0</strong></span>
        ${best !== undefined ? `<span class="badge badge-warn">🏆 Best: ${best}</span>` : ""}
        <span class="spacer"></span>
        <button class="gz-hud-btn" id="gz-restart" aria-label="Restart game">🔄</button>
        <button class="gz-hud-btn ${Z.soundOn() ? "on" : ""}" id="gz-sound" aria-label="Toggle sound" aria-pressed="${Z.soundOn()}">${Z.soundOn() ? "🔊" : "🔇"}</button>
        <button class="gz-hud-btn" id="gz-help" aria-label="How to play">❓</button>
      </div>
      <div class="gz-stage-wrap"><div class="card gz-stage" id="gz-stage" aria-live="polite"></div></div>
      <p class="hint" style="text-align:center;margin-top:12px">👋 Playing as a guest — progress is saved in this browser only. <a href="#/login" data-go="#/login">Sign up</a> to keep it forever.</p>
      </main>`;

    el.querySelector("#gz-back").onclick = () => MiniRouter.go("#/games");
    el.querySelector("#gz-restart").onclick = async () => {
      const ok = await MiniUI.confirmDialog("Restart " + game.name + " from the beginning?");
      if (ok) MiniRouter.render();
    };
    el.querySelector("#gz-sound").onclick = () => {
      const on = Z.toggleSound();
      const b = el.querySelector("#gz-sound");
      b.classList.toggle("on", on);
      b.textContent = on ? "🔊" : "🔇";
      b.setAttribute("aria-pressed", String(on));
    };
    el.querySelector("#gz-help").onclick = () => MiniUI.modal("How to play " + game.name,
      `<p>${esc(game.desc || "")}</p><p class="hint">${esc(game.help || "Have fun and do your best!")}</p>`,
      [{ label: "Let's play! ▶", value: true, cls: "btn-sky" }]);

    const stageEl = el.querySelector("#gz-stage");
    const scoreEl = el.querySelector("#gz-score");
    const cleanups = [];
    let ended = false;

    const api = {
      stage: stageEl, diff: "easy", guest: true,
      isPaused: () => false,
      setScore(n) { scoreEl.textContent = String(n); },
      addCleanup(fn) { cleanups.push(fn); },
      onEnd(fn) {},
      sfx: Z.sfx,
      end(win, stars, score, msg) {
        if (ended) return;
        ended = true;
        cleanups.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
        saveGuestScore(game.id, score || 0, game.id === "memory" || game.id === "jigsaw" ? "low" : "high");
        if (win) Z.sfx("win"); else Z.sfx("lose");
        const earned = win ? Math.max(1, Math.min(3, stars || 1)) : 0;
        stageEl.innerHTML = `<div class="gz-overlay" style="position:static">
          <div class="big">${win ? "🏆" : "🌱"}</div>
          <h2>${win ? "Great job!" : "Good try!"}</h2>
          <p class="gz-stars" style="font-size:34px" aria-label="${earned} of 3 stars">${"⭐".repeat(earned) || "☆☆☆"}</p>
          <p>${esc(msg || "")}</p>
          <p class="hint">Score: <strong>${score || 0}</strong> (saved in this browser)</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
            <button class="btn btn-mint" id="gz-again">🔄 Play again</button>
            <a class="btn btn-sky" href="#/login" data-go="#/login">✨ Sign up to save progress</a>
            <button class="btn btn-ghost" id="gz-exit">← Back to games</button>
          </div></div>`;
        stageEl.querySelector("#gz-again").onclick = () => MiniRouter.render();
        stageEl.querySelector("#gz-exit").onclick = () => MiniRouter.go("#/games");
      }
    };

    // Stop any running timers/loops when the guest leaves the page.
    window.addEventListener("hashchange", () => {
      cleanups.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
    }, { once: true });

    // Start overlay with difficulty selection.
    stageEl.innerHTML = `<div class="gz-overlay" style="position:static">
      <div class="big">${esc(game.icon || "🎮")}</div>
      <h2 style="margin:0">${esc(game.name)}</h2>
      <p class="hint" style="max-width:420px">${esc(game.desc || "")}</p>
      <div class="gz-diffs" role="group" aria-label="Choose difficulty">
        <button class="btn btn-sky" data-diff="easy">🟢 Easy</button>
        <button class="btn btn-yellow" data-diff="medium">🟡 Medium</button>
        <button class="btn btn-danger" data-diff="hard">🔴 Hard</button>
      </div>
      ${best !== undefined ? `<p class="hint">Your best: <strong>${best}</strong></p>` : ""}
    </div>`;
    stageEl.querySelectorAll("[data-diff]").forEach(b => b.onclick = () => {
      api.diff = b.dataset.diff;
      stageEl.innerHTML = "";
      const build = Z.reg[game.id];
      if (build) build(stageEl, api);
      else stageEl.innerHTML = MiniDash.emptyState("🛠️", "This demo is being built. Check back soon!");
    });
  };

  // ================= SHAPE MATCHING =================
  Z.register("shapes", (stage, api) => {
    const SHAPES = [["🔵", "Circle"], ["🟥", "Square"], ["🔺", "Triangle"], ["⭐", "Star"], ["❤️", "Heart"], ["🟪", "Rectangle"], ["⚪", "Oval"], ["🔶", "Diamond"]];
    const ROUNDS = 8;
    let i = 0, score = 0, locked = false;

    function round() {
      if (i >= ROUNDS) {
        const stars = score >= 7 ? 3 : score >= 5 ? 2 : 1;
        return api.end(true, stars, score, `You found <strong>${score}</strong> of ${ROUNDS} shapes!`);
      }
      locked = false;
      const target = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const nOpts = api.diff === "hard" ? 4 : 3;
      const opts = new Set([target[0]]);
      while (opts.size < nOpts) opts.add(SHAPES[Math.floor(Math.random() * SHAPES.length)][0]);
      const shuffled = Array.from(opts).sort(() => Math.random() - .5);
      stage.innerHTML = `
        <p class="hint" style="text-align:center">Round ${i + 1} of ${ROUNDS}</p>
        <p class="abc-hint" aria-live="polite">Find the <strong>${esc(target[1])}</strong>!</p>
        <div class="mq-answers">${shuffled.map(s => `<button class="btn btn-ghost mq-opt" style="font-size:34px" data-s="${esc(s)}" aria-label="Shape">${s}</button>`).join("")}</div>`;
      stage.querySelectorAll("[data-s]").forEach(btn => btn.onclick = () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.s === target[0];
        btn.classList.add(ok ? "correct" : "wrong");
        if (ok) { score++; api.setScore(score); api.sfx("good"); }
        else api.sfx("bad");
        setTimeout(() => { i++; round(); }, ok ? 600 : 1100);
      });
    }
    round();
  });

  // ================= ANIMAL MATCHING =================
  Z.register("animal", (stage, api) => {
    const PAIRS = [["🐰", "🥕 Carrot"], ["🐻", "🍯 Honey"], ["🐭", "🧀 Cheese"], ["🐼", "🎍 Bamboo"], ["🐝", "🌸 Flower"], ["🐄", "🌾 Grass"], ["🐿️", "🌰 Nut"], ["🐒", "🍌 Banana"]];
    const ROUNDS = 8;
    let i = 0, score = 0, locked = false;

    function round() {
      if (i >= ROUNDS) {
        const stars = score >= 7 ? 3 : score >= 5 ? 2 : 1;
        return api.end(true, stars, score, `You matched <strong>${score}</strong> of ${ROUNDS} animals!`);
      }
      locked = false;
      const target = PAIRS[Math.floor(Math.random() * PAIRS.length)];
      const nOpts = api.diff === "hard" ? 4 : 3;
      const opts = new Set([target[1]]);
      while (opts.size < nOpts) opts.add(PAIRS[Math.floor(Math.random() * PAIRS.length)][1]);
      const shuffled = Array.from(opts).sort(() => Math.random() - .5);
      stage.innerHTML = `
        <p class="hint" style="text-align:center">Round ${i + 1} of ${ROUNDS} · What does it love to eat?</p>
        <div class="abc-big" aria-live="polite">${target[0]}</div>
        <div class="mq-answers">${shuffled.map(s => `<button class="btn btn-ghost mq-opt" data-s="${esc(s)}">${s}</button>`).join("")}</div>`;
      stage.querySelectorAll("[data-s]").forEach(btn => btn.onclick = () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.s === target[1];
        btn.classList.add(ok ? "correct" : "wrong");
        if (ok) { score++; api.setScore(score); api.sfx("good"); }
        else api.sfx("bad");
        setTimeout(() => { i++; round(); }, ok ? 600 : 1100);
      });
    }
    round();
  });

  // ================= BUBBLE POP =================
  Z.register("bubble", (stage, api) => {
    const DUR = 30;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let score = 0, time = DUR, spawnT = null, timer = null;

    stage.innerHTML = `
      <div class="game-hud"><span>⏱️ <strong id="bp-time">${DUR}</strong>s</span><span>Popped: <strong id="bp-score">0</strong></span></div>
      <div class="bp-arena" id="bp-arena" aria-label="Bubble arena. Tap the bubbles to pop them."></div>`;

    function spawn() {
      const arena = stage.querySelector("#bp-arena");
      if (!arena) return;
      const b = document.createElement("button");
      b.className = "bp-bubble";
      b.style.left = (5 + Math.random() * 80) + "%";
      b.style.setProperty("--bd", (reduced ? 0 : 4 + Math.random() * 3) + "s");
      b.setAttribute("aria-label", "Pop this bubble");
      b.textContent = "🫧";
      b.onanimationend = () => b.remove();
      b.onclick = () => {
        score++;
        api.setScore(score);
        api.sfx("good");
        b.remove();
      };
      arena.appendChild(b);
    }
    spawnT = setInterval(spawn, reduced ? 900 : 650);
    spawn();

    api.addCleanup(() => { clearInterval(spawnT); clearInterval(timer); });
    timer = setInterval(() => {
      time--;
      const t = stage.querySelector("#bp-time");
      if (t) t.textContent = time;
      if (time <= 0) {
        clearInterval(spawnT); clearInterval(timer);
        stage.querySelectorAll(".bp-bubble").forEach(b => b.remove());
        const need = api.diff === "easy" ? [15, 8] : api.diff === "medium" ? [25, 14] : [35, 20];
        const stars = score >= need[0] ? 3 : score >= need[1] ? 2 : 1;
        api.end(score >= need[1], stars, score, `You popped <strong>${score}</strong> bubbles in ${DUR} seconds!`);
      }
    }, 1000);
  });

  // ================= COLORING BOOK =================
  Z.register("coloring", (stage, api) => {
    const COLORS = ["#ff6b6b", "#14b8a6", "#ffb703", "#7b61d9", "#2fbf71", "#9fd8f5", "#ffd3d3", "#2b2350"];
    let color = COLORS[0];

    stage.innerHTML = `
      <p class="hint" style="text-align:center">Pick a colour, then tap any part of the picture to paint it!</p>
      <div class="dp-tools" role="toolbar" aria-label="Colour palette">
        ${COLORS.map((c, idx) => `<button class="dp-swatch ${idx === 0 ? "on" : ""}" data-c="${c}" style="background:${c}" aria-label="Colour ${idx + 1}"></button>`).join("")}
        <button class="btn btn-ghost btn-sm" id="cb-reset">Start over</button>
        <button class="btn btn-mint btn-sm" id="cb-done">✅ I'm done!</button>
      </div>
      <svg class="cb-picture" viewBox="0 0 400 260" role="img" aria-label="Coloring picture: a house with a sun and a tree">
        <rect data-r="sky" x="0" y="0" width="400" height="200" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <rect data-r="grass" x="0" y="200" width="400" height="60" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <circle data-r="sun" cx="330" cy="50" r="32" fill="#ffffff" stroke="#2b2350" stroke-width="3"></circle>
        <rect data-r="wall" x="70" y="110" width="130" height="90" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <polygon data-r="roof" points="60,110 135,55 210,110" fill="#ffffff" stroke="#2b2350" stroke-width="3"></polygon>
        <rect data-r="door" x="95" y="150" width="34" height="50" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <rect data-r="window" x="145" y="130" width="36" height="30" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <rect data-r="trunk" x="255" y="150" width="20" height="50" fill="#ffffff" stroke="#2b2350" stroke-width="3"></rect>
        <circle data-r="crown" cx="265" cy="120" r="38" fill="#ffffff" stroke="#2b2350" stroke-width="3"></circle>
      </svg>`;

    stage.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
      color = b.dataset.c;
      stage.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === b));
    });
    stage.querySelectorAll("[data-r]").forEach(r => {
      r.style.cursor = "pointer";
      r.addEventListener("click", () => {
        r.setAttribute("fill", color);
        api.sfx("click");
      });
      r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); r.setAttribute("fill", color); } });
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
    });
    stage.querySelector("#cb-reset").onclick = () => {
      stage.querySelectorAll("[data-r]").forEach(r => r.setAttribute("fill", "#ffffff"));
    };
    stage.querySelector("#cb-done").onclick = () => api.end(true, 3, 0, "What a colourful masterpiece! 🎨");
  });

  // ================= MAZE ADVENTURE =================
  Z.register("maze", (stage, api) => {
    const N = api.diff === "easy" ? 9 : api.diff === "medium" ? 11 : 13;
    const PAR = api.diff === "easy" ? 30 : api.diff === "medium" ? 55 : 90;
    let grid, px, py, moves = 0, won = false;

    // Generate a perfect maze with a depth-first carve (odd-sized grid, walls = 1).
    function genMaze() {
      grid = Array.from({ length: N }, () => Array(N).fill(1));
      const stack = [[1, 1]];
      grid[1][1] = 0;
      while (stack.length) {
        const [cx, cy] = stack[stack.length - 1];
        const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].sort(() => Math.random() - .5);
        let moved = false;
        for (const [dx, dy] of dirs) {
          const nx = cx + dx, ny = cy + dy;
          if (nx > 0 && ny > 0 && nx < N - 1 && ny < N - 1 && grid[ny][nx] === 1) {
            grid[cy + dy / 2][cx + dx / 2] = 0;
            grid[ny][nx] = 0;
            stack.push([nx, ny]);
            moved = true;
            break;
          }
        }
        if (!moved) stack.pop();
      }
      px = 1; py = 1;
    }

    stage.innerHTML = `
      <div class="game-hud"><span>Moves: <strong id="mz-moves">0</strong></span><span class="hint">Reach the 🏁 flag!</span></div>
      <div class="mz-board" id="mz-board" style="grid-template-columns:repeat(${N},1fr)" aria-label="Maze board. Use the arrow buttons or arrow keys."></div>
      <div class="mz-pad" role="group" aria-label="Movement controls">
        <button class="gz-hud-btn" data-m="up" aria-label="Move up">⬆️</button>
        <div style="display:flex;gap:8px">
          <button class="gz-hud-btn" data-m="left" aria-label="Move left">⬅️</button>
          <button class="gz-hud-btn" data-m="down" aria-label="Move down">⬇️</button>
          <button class="gz-hud-btn" data-m="right" aria-label="Move right">➡️</button>
        </div>
      </div>`;

    genMaze();

    function draw() {
      const board = stage.querySelector("#mz-board");
      if (!board) return;
      let html = "";
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const wall = grid[y][x] === 1;
          const isGoal = x === N - 2 && y === N - 2;
          const isMe = x === px && y === py;
          html += `<span class="mz-cell ${wall ? "wall" : ""} ${isMe ? "me" : ""}" aria-hidden="true">${isMe ? "🐣" : isGoal ? "🏁" : ""}</span>`;
        }
      }
      board.innerHTML = html;
      stage.querySelector("#mz-moves").textContent = moves;
    }

    function move(dx, dy) {
      if (won) return;
      const nx = px + dx, ny = py + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N || grid[ny][nx] === 1) { api.sfx("bad"); return; }
      px = nx; py = ny;
      moves++;
      api.sfx("click");
      draw();
      if (px === N - 2 && py === N - 2) {
        won = true;
        const stars = moves <= PAR ? 3 : moves <= PAR * 1.6 ? 2 : 1;
        api.end(true, stars, Math.max(0, 500 - moves * 2), `You escaped the maze in <strong>${moves}</strong> moves!`);
      }
    }

    stage.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const d = b.dataset.m;
      if (d === "up") move(0, -1);
      else if (d === "down") move(0, 1);
      else if (d === "left") move(-1, 0);
      else move(1, 0);
    });
    const onKey = e => {
      if (!document.getElementById("mz-board")) { document.removeEventListener("keydown", onKey); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); move(0, -1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); move(0, 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); move(-1, 0); }
      else if (e.key === "ArrowRight") { e.preventDefault(); move(1, 0); }
    };
    document.addEventListener("keydown", onKey);
    api.addCleanup(() => document.removeEventListener("keydown", onKey));
    draw();
  });
})();