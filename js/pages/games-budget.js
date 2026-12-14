/* Budget Challenge and Savings Goal Runner: two more financial-literacy games for kids.
   Follows the same pattern as games-money.js: own routes, shared stage/nav from MiniGames,
   scores saved with MiniGames.saveScore, coin rewards capped per day in the coinLedger. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const G = window.MiniGames;
  const DAILY_CAP = 50; // same daily coin cap as the other money games

  function setMeta(title, desc) {
    document.title = title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", desc);
  }

  function coinsToday(user) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return (MiniDB.get().coinLedger || [])
      .filter(c => c.userId === user.id && c.at >= start.getTime())
      .reduce((a, c) => a + c.coins, 0);
  }

  function award(user, game, points) {
    const db = MiniDB.get();
    const child = G.myChild(user);
    const room = Math.max(0, DAILY_CAP - coinsToday(user));
    const coins = Math.min(points, room);
    db.coinLedger = db.coinLedger || [];
    db.coinLedger.unshift({ id: MiniDB.uid("cn"), userId: user.id, game, coins, at: Date.now() });
    db.coinLedger = db.coinLedger.slice(0, 300);
    child.coins = (child.coins || 0) + coins;
    G.saveScore(user, game, points);
    if (coins > 0) MiniDB.audit("game_reward", child.name + " earned " + coins + " coins in " + game, user.id);
    MiniDB.save();
    return coins;
  }

  function results(stageEl, boxId, icon, headline, scoreText, coins, replayId) {
    stageEl.querySelector("#" + boxId).innerHTML = `
      <div class="empty">
        <div class="big">${icon}</div>
        <p>${headline}</p>
        <p>${scoreText}</p>
        <p class="coin-purse" role="status">🪙 You earned <strong>${coins}</strong> coin${coins === 1 ? "" : "s"}${coins === 0 ? " (daily limit reached — come back tomorrow!)" : ""}</p>
        <button class="btn btn-mint" id="${replayId}">Play again</button>
      </div>`;
    stageEl.querySelector("#" + replayId).onclick = () => MiniRouter.render();
  }

  // ============================================================
  // BUDGET CHALLENGE
  // Split the pocket money across three jars. Each level adds rules.
  // ============================================================
  const LEVELS = [
    { income: 10, saveGoal: 2, funCap: 5, hint: "Put at least 2¢ in Savings and at most 5¢ in Fun." },
    { income: 20, saveGoal: 6, funCap: 8, hint: "Save at least 6¢ and keep Fun at 8¢ or less." },
    { income: 30, saveGoal: 12, funCap: 10, hint: "Save at least 12¢ and keep Fun at 10¢ or less." }
  ];
  const JARS = [
    { id: "needs", name: "Needs 🍎", step: 1 },
    { id: "fun", name: "Fun 🎈", step: 1 },
    { id: "save", name: "Savings 🐷", step: 1 }
  ];

  R("games/budget", { perm: "child" }, (el) => {
    G.cleanup();
    setMeta("Budget Challenge – MiniTok Games", "Kids learn budgeting: split pocket money between needs, fun and savings across three levels.");
    const user = MiniAuth.currentUser();
    const stageEl = window.__miniStage(el, "💰 Budget Challenge", `
      <div id="bc-start">
        <div class="empty"><div class="big">💰</div>
          <p><strong>Budget Challenge</strong></p>
          <p class="hint">Split your pocket money into three jars: Needs, Fun and Savings.<br>
          Use the + and − buttons (or the arrow keys and Enter). Finish all 3 levels to win!</p>
          <button class="btn btn-sky" id="bc-play">Play now ▶</button>
        </div>
      </div>
      <div id="bc-game" hidden>
        <div class="game-hud"><span>Level: <strong id="bc-level">1</strong>/3</span><span>Pocket money: <strong id="bc-income">10</strong>¢</span><span>Left: <strong id="bc-left">10</strong>¢</span></div>
        <p class="hint" id="bc-hint" aria-live="polite"></p>
        <div class="bc-jars" id="bc-jars" role="group" aria-label="Money jars"></div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
          <button class="btn btn-mint" id="bc-check">Check my budget</button>
          <button class="btn btn-ghost" id="bc-reset">Start over</button>
        </div>
        <p id="bc-feedback" class="hint" style="text-align:center;min-height:22px" aria-live="polite"></p>
        <div id="bc-done"></div>
      </div>`);

    const startBtn = stageEl.querySelector("#bc-play");
    startBtn.onclick = () => {
      stageEl.querySelector("#bc-start").hidden = true;
      stageEl.querySelector("#bc-game").hidden = false;
      startLevel(0);
    };
    // Keyboard: Enter on the start screen begins the game.
    startBtn.focus();

    let level = 0, jars = {}, won = 0;

    function startLevel(n) {
      level = n;
      const L = LEVELS[n];
      jars = { needs: 0, fun: 0, save: 0 };
      stageEl.querySelector("#bc-level").textContent = n + 1;
      stageEl.querySelector("#bc-income").textContent = L.income;
      stageEl.querySelector("#bc-hint").textContent = "Level " + (n + 1) + " rule: " + L.hint;
      stageEl.querySelector("#bc-feedback").textContent = "";
      stageEl.querySelector("#bc-done").innerHTML = "";
      draw();
    }

    function draw() {
      const L = LEVELS[level];
      const spent = JARS.reduce((a, j) => a + (jars[j.id] || 0), 0);
      stageEl.querySelector("#bc-left").textContent = L.income - spent;
      stageEl.querySelector("#bc-jars").innerHTML = JARS.map(j => `
        <div class="bc-jar">
          <strong>${j.name}</strong>
          <div class="bc-amount" aria-live="polite">${jars[j.id]}¢</div>
          <div class="bc-btns">
            <button class="bc-btn" data-jar="${j.id}" data-d="-1" aria-label="Take 1 cent from ${j.name}" ${jars[j.id] <= 0 ? "disabled" : ""}>−</button>
            <button class="bc-btn" data-jar="${j.id}" data-d="1" aria-label="Add 1 cent to ${j.name}" ${spent >= L.income ? "disabled" : ""}>+</button>
          </div>
        </div>`).join("");
      stageEl.querySelectorAll(".bc-btn").forEach(btn => btn.onclick = () => {
        const L2 = LEVELS[level];
        const spent2 = JARS.reduce((a, j) => a + (jars[j.id] || 0), 0);
        const d = Number(btn.dataset.d);
        const id = btn.dataset.jar;
        if (d > 0 && spent2 < L2.income) jars[id] += 1;
        if (d < 0 && jars[id] > 0) jars[id] -= 1;
        draw();
      });
    }

    stageEl.querySelector("#bc-reset").onclick = () => startLevel(level);

    stageEl.querySelector("#bc-check").onclick = () => {
      const L = LEVELS[level];
      const spent = JARS.reduce((a, j) => a + (jars[j.id] || 0), 0);
      const fb = stageEl.querySelector("#bc-feedback");
      if (spent !== L.income) {
        fb.textContent = spent < L.income ? "You still have " + (L.income - spent) + "¢ to allocate!" : "You allocated more money than you have!";
        fb.className = "hint error-text";
        return;
      }
      if (jars.save < L.saveGoal) { fb.textContent = "Your Savings jar needs at least " + L.saveGoal + "¢."; fb.className = "hint error-text"; return; }
      if (jars.fun > L.funCap) { fb.textContent = "Fun spending is over the cap of " + L.funCap + "¢."; fb.className = "hint error-text"; return; }
      fb.textContent = "Perfect budget! ✅";
      fb.className = "hint";
      won++;
      MiniUI.toast("Level " + (level + 1) + " complete! 🎉");
      if (level + 1 >= LEVELS.length) {
        const coins = award(user, "budget", won * 2);
        stageEl.querySelector("#bc-jars").innerHTML = "";
        stageEl.querySelector("#bc-check").disabled = true;
        results(stageEl, "bc-done", "💰", "You balanced every budget!", `You completed <strong>${won}</strong> of ${LEVELS.length} levels.`, coins, "bc-again");
        return;
      }
      setTimeout(() => startLevel(level + 1), 700);
    };

    // Keyboard play: 1/2/3 add to jars, Shift+number removes, Enter checks the budget.
    const onKey = e => {
      if (!document.getElementById("bc-jars")) { document.removeEventListener("keydown", onKey); return; }
      const map = { "1": "needs", "2": "fun", "3": "save" };
      const id = map[e.key];
      if (id) {
        e.preventDefault();
        const L = LEVELS[level];
        const spent = JARS.reduce((a, j) => a + (jars[j.id] || 0), 0);
        if (e.shiftKey && jars[id] > 0) jars[id] -= 1;
        else if (!e.shiftKey && spent < L.income) jars[id] += 1;
        draw();
      } else if (e.key === "Enter" && !stageEl.querySelector("#bc-game").hidden) {
        e.preventDefault();
        stageEl.querySelector("#bc-check").click();
      }
    };
    document.addEventListener("keydown", onKey);
  });

  // ============================================================
  // SAVINGS GOAL RUNNER
  // Step along a path of tiles: collect coins, avoid spending traps.
  // ============================================================
  const RUNNER_LEVELS = [
    { steps: 10, goal: 30, traps: 3 },
    { steps: 14, goal: 50, traps: 4 },
    { steps: 18, goal: 80, traps: 5 }
  ];

  R("games/runner", { perm: "child" }, (el) => {
    G.cleanup();
    setMeta("Savings Goal Runner – MiniTok Games", "A coin-collecting runner game: reach the savings goal while dodging spending traps.");
    const user = MiniAuth.currentUser();
    const stageEl = window.__miniStage(el, "🏃 Savings Goal Runner", `
      <div id="sr-start">
        <div class="empty"><div class="big">🏃</div>
          <p><strong>Savings Goal Runner</strong></p>
          <p class="hint">Step forward along the path. Collect 🪙 coins and ⭐ stars, but watch out for 🍬 spending traps — they cost you a life!<br>
          You have 3 lives. Reach the piggy bank with the goal amount. Press the button or the → arrow key to step.</p>
          <button class="btn btn-sky" id="sr-play">Play now ▶</button>
        </div>
      </div>
      <div id="sr-game" hidden>
        <div class="game-hud">
          <span>Level: <strong id="sr-level">1</strong>/3</span>
          <span>⏱️ Lives: <strong id="sr-lives">❤️❤️❤️</strong></span>
          <span>🪙 <strong id="sr-coins">0</strong>/<span id="sr-goal">30</span>¢</span>
        </div>
        <div class="sr-progress" role="progressbar" aria-label="Progress to the savings goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="sr-bar">
          <div class="sr-progress-fill" id="sr-fill"></div>
        </div>
        <div class="sr-track" id="sr-track" aria-label="The path to the piggy bank"></div>
        <p id="sr-msg" class="hint" style="text-align:center;min-height:22px" aria-live="polite"></p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-sky" id="sr-step">Step forward →</button>
        </div>
        <div id="sr-done"></div>
      </div>`);

    const playBtn = stageEl.querySelector("#sr-play");
    playBtn.onclick = () => {
      stageEl.querySelector("#sr-start").hidden = true;
      stageEl.querySelector("#sr-game").hidden = false;
      startLevel(0);
    };
    playBtn.focus();

    let level = 0, coins = 0, lives = 3, pos = 0, path = [];

    function buildPath(L) {
      // A path of coin, star and trap tiles, ending at the piggy bank.
      const tiles = [];
      for (let i = 0; i < L.steps; i++) {
        const r = Math.random();
        if (r < 0.55) tiles.push({ t: "coin", v: 5 + Math.floor(Math.random() * 3) * 5 });
        else if (r < 0.55 + Math.min(0.25, 0.08 * L.traps)) tiles.push({ t: "star", v: 15 });
        else tiles.push({ t: "trap" });
      }
      return tiles;
    }

    function startLevel(n) {
      level = n;
      const L = RUNNER_LEVELS[n];
      coins = 0; lives = 3; pos = 0;
      path = buildPath(L);
      stageEl.querySelector("#sr-level").textContent = n + 1;
      stageEl.querySelector("#sr-goal").textContent = L.goal;
      stageEl.querySelector("#sr-msg").textContent = "";
      stageEl.querySelector("#sr-done").innerHTML = "";
      stageEl.querySelector("#sr-step").disabled = false;
      draw();
    }

    function draw() {
      const L = RUNNER_LEVELS[level];
      stageEl.querySelector("#sr-lives").textContent = "❤️".repeat(lives) || "—";
      stageEl.querySelector("#sr-coins").textContent = coins;
      const pct = Math.min(100, Math.round((coins / L.goal) * 100));
      stageEl.querySelector("#sr-fill").style.width = pct + "%";
      stageEl.querySelector("#sr-bar").setAttribute("aria-valuenow", String(pct));
      stageEl.querySelector("#sr-track").innerHTML = path.map((tile, i) => {
        const icon = tile.t === "coin" ? "🪙" : tile.t === "star" ? "⭐" : "🍬";
        const state = i < pos ? "past" : i === pos ? "current" : "";
        return `<span class="sr-tile ${state}" aria-hidden="true">${i === pos ? "🏃" : icon}</span>`;
      }).join("") + `<span class="sr-tile ${pos >= path.length ? "current" : ""}" aria-hidden="true">${pos >= path.length ? "🏃" : "🐷"}</span>`;
    }

    function step() {
      const L = RUNNER_LEVELS[level];
      if (pos >= path.length) return;
      const tile = path[pos];
      const msg = stageEl.querySelector("#sr-msg");
      pos++;
      if (tile.t === "trap") {
        lives--;
        msg.textContent = "Oh no! A spending trap 🍬 You lost a life.";
        msg.className = "hint error-text";
        if (lives <= 0) return endGame(false);
      } else {
        coins += tile.v;
        msg.textContent = tile.t === "star" ? "A bonus star ⭐ +" + tile.v + "¢!" : "+" + tile.v + "¢ saved!";
        msg.className = "hint";
      }
      draw();
      if (coins >= L.goal) return endGame(true);
      if (pos >= path.length) {
        // Path finished without reaching the goal.
        msg.textContent = "The path ended but the goal is " + L.goal + "¢. Try again!";
        msg.className = "hint error-text";
        setTimeout(() => endGame(false), 900);
      }
    }

    function endGame(win) {
      stageEl.querySelector("#sr-step").disabled = true;
      const L = RUNNER_LEVELS[level];
      if (win && level + 1 < RUNNER_LEVELS.length) {
        MiniUI.toast("Level " + (level + 1) + " complete! 🎉");
        setTimeout(() => startLevel(level + 1), 900);
        return;
      }
      const score = win ? coins : Math.max(0, coins - (3 - lives) * 5);
      const coinsEarned = award(user, "runner", Math.round(score / 5));
      stageEl.querySelector("#sr-track").innerHTML = "";
      results(stageEl, "sr-done", win ? "🏆" : "🐷",
        win ? "You reached the savings goal!" : "So close! The traps got you.",
        `You saved <strong>${coins}¢</strong> on level ${level + 1} (goal ${L.goal}¢).`,
        coinsEarned, "sr-again");
    }

    stageEl.querySelector("#sr-step").onclick = step;

    const onKey = e => {
      if (!document.getElementById("sr-track")) { document.removeEventListener("keydown", onKey); return; }
      if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!stageEl.querySelector("#sr-game").hidden) step();
      }
    };
    document.addEventListener("keydown", onKey);
  });
})();