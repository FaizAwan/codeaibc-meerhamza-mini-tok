/* Kids games: Memory Match, Math Quiz and Tap the Mole, plus the Games hub that also links the
   money-maths games in games-money.js. Scores are saved per child in MiniDB. */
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

  // Shared with games-money.js so the money games use the same stage and navigation.
  window.MiniGames = { myChild, scores, saveScore, bestScore, bottomNav, cleanup };

  // ---------- GAMES HUB ----------
  R("games", { perm: "child" }, (el) => {
    cleanup();
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const db = MiniDB.get();
    const coins = child.coins || 0;
    const best = {
      memory: bestScore(user, "memory"),
      math: bestScore(user, "math"),
      mole: bestScore(user, "mole"),
      coinquiz: bestScore(user, "coinquiz"),
      changemaker: bestScore(user, "changemaker"),
      goalmatch: bestScore(user, "goalmatch")
    };
    const fmtBest = (v, unit) => v ? v + " " + unit : "not played yet";
    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="glass" style="padding:22px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px">
          <div class="mascot-big" style="font-size:64px">🎮</div>
          <div style="flex:1;min-width:200px">
            <h1 style="margin:0 0 4px">Game time, ${esc(child.name)}! 🌈</h1>
            <p class="hint" style="margin:0">Play, learn and beat your own high score.</p>
          </div>
          <div class="coin-purse" aria-label="You have ${coins} coins">🪙 <strong>${coins}</strong> coins</div>
        </section>
        <h2 class="section-title">💰 Money maths</h2>
        <div class="grid-videos" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-bottom:8px">
          <div class="card game-card" data-game="coinquiz" role="button" tabindex="0" aria-label="Play Coin Quiz">
            <div style="font-size:44px">🪙</div><h3 style="margin:8px 0 2px">Coin Quiz</h3>
            <p class="hint">Questions about saving, spending and budgeting.</p>
            <p class="hint"><strong>Best:</strong> ${fmtBest(best.coinquiz, "correct")}</p>
          </div>
          <div class="card game-card" data-game="changemaker" role="button" tabindex="0" aria-label="Play Change Maker">
            <div style="font-size:44px">🧾</div><h3 style="margin:8px 0 2px">Change Maker</h3>
            <p class="hint">Give the right change for a purchase.</p>
            <p class="hint"><strong>Best:</strong> ${fmtBest(best.changemaker, "correct")}</p>
          </div>
          <div class="card game-card" data-game="goalmatch" role="button" tabindex="0" aria-label="Play Savings Goal Match">
            <div style="font-size:44px">🐷</div><h3 style="margin:8px 0 2px">Savings Goal Match</h3>
            <p class="hint">Pick items that add up to the goal exactly.</p>
            <p class="hint"><strong>Best:</strong> ${fmtBest(best.goalmatch, "goals")}</p>
          </div>
        </div>
        <h2 class="section-title">🕹️ More games</h2>
        <div class="grid-videos" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
          <div class="card game-card" data-game="memory" role="button" tabindex="0" aria-label="Play Memory Match">
            <div style="font-size:44px">🧠</div><h3 style="margin:8px 0 2px">Memory Match</h3>
            <p class="hint">Find all the matching pairs!</p>
            <p class="hint"><strong>Best:</strong> ${best.memory ? best.memory + " moves" : "not played yet"}</p>
          </div>
          <div class="card game-card" data-game="math" role="button" tabindex="0" aria-label="Play Math Quiz">
            <div style="font-size:44px">🔢</div><h3 style="margin:8px 0 2px">Math Quiz</h3>
            <p class="hint">Answer as many as you can in 60 seconds.</p>
            <p class="hint"><strong>Best:</strong> ${best.math ? best.math + " correct" : "not played yet"}</p>
          </div>
          <div class="card game-card" data-game="mole" role="button" tabindex="0" aria-label="Play Tap the Mole">
            <div style="font-size:44px">🐹</div><h3 style="margin:8px 0 2px">Tap the Mole</h3>
            <p class="hint">Tap the mole before it hides!</p>
            <p class="hint"><strong>Best:</strong> ${best.mole ? best.mole + " taps" : "not played yet"}</p>
          </div>
        </div>
        <h2 class="section-title">🏆 My recent scores</h2>
        <div id="my-scores"></div>
      </div>
      ${bottomNav("#/games")}`;

    const list = scores().filter(s => s.userId === user.id).slice(0, 6);
    el.querySelector("#my-scores").innerHTML = list.length
      ? list.map(s => `<div class="card" style="margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <strong>${esc({ memory: "🧠 Memory Match", math: "🔢 Math Quiz", mole: "🐹 Tap the Mole", coinquiz: "🪙 Coin Quiz", changemaker: "🧾 Change Maker", goalmatch: "🐷 Savings Goal" }[s.game] || s.game)}</strong>
          <span>${esc(String(s.value))} <span class="hint">· ${MiniUI.fmtDate(s.at)}</span></span></div>`).join("")
      : MiniDash.emptyState("🎮", "Play a game to see your scores here!");

    el.querySelectorAll(".game-card").forEach(card => {
      const open = () => MiniRouter.go("#/games/" + card.dataset.game);
      card.onclick = open;
      card.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } };
    });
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

  // ---------- MEMORY MATCH ----------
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

  // ---------- MATH QUIZ ----------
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

  // ---------- TAP THE MOLE ----------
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