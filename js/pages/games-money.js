/* Money-maths games for kids: Coin Quiz, Change Maker and Savings Goal Match.
   Each game awards coins (capped per day) to the child's balance in MiniDB so parents can see it.
   Reuses the shared stage, bottom nav and score helpers exposed by games.js (window.MiniGames). */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const G = window.MiniGames;
  const DAILY_CAP = 50; // maximum coins a child can earn from games per day

  // Unique title + meta description for each game view (SEO).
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

  // Converts a finished round into coins, capped by the daily limit. Returns coins earned.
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

  // Results screen shared by all three games.
  function results(stageEl, boxId, icon, headline, scoreText, coins, replayId) {
    stageEl.querySelector("#" + boxId).innerHTML = `
      <div class="empty">
        <div class="big">${icon}</div>
        <p>${headline}</p>
        <p>${scoreText}</p>
        <p class="coin-purse" role="status">🪙 You earned <strong>${coins}</strong> coin${coins === 1 ? "" : "s"}${coins === 0 ? " (daily limit reached — come back tomorrow!)" : ""}</p>
        <button class="btn btn-mint" id="${replayId}">Try again</button>
      </div>`;
    stageEl.querySelector("#" + replayId).onclick = () => MiniRouter.render();
  }

  // ---------- COIN QUIZ ----------
  const QUIZ = [
    { q: "You save 10 coins every week. How many after 3 weeks?", a: "30 coins", opts: ["20 coins", "30 coins", "13 coins"] },
    { q: "Which coin is worth the most?", a: "25¢", opts: ["1¢", "10¢", "25¢"] },
    { q: "A toy costs 20¢ and you have 25¢. How much is left?", a: "5¢", opts: ["5¢", "15¢", "45¢"] },
    { q: "What does 'saving' mean?", a: "Keeping money for later", opts: ["Spending it all at once", "Keeping money for later", "Losing money"] },
    { q: "You spend 15¢ out of 50¢. How much is left?", a: "35¢", opts: ["25¢", "35¢", "45¢"] },
    { q: "A piggy bank helps you…", a: "Save coins at home", opts: ["Save coins at home", "Buy candy", "Count stars"] },
    { q: "Two 10¢ coins are worth…", a: "20¢", opts: ["12¢", "20¢", "100¢"] },
    { q: "Money you do not spend today is best kept…", a: "In a safe place for later", opts: ["In the bin", "In a safe place for later", "Under the slide"] }
  ];

  R("games/coinquiz", { perm: "child" }, (el) => {
    G.cleanup();
    setMeta("Coin Quiz – MiniTok Games", "A fun money quiz for kids: learn saving, spending and budgeting by answering questions and earning coins.");
    const user = MiniAuth.currentUser();
    const stageEl = G.stage ? null : null; // (stage comes from games.js via MiniGames)
    const box = stage(el, "🪙 Coin Quiz", `
      <p class="hint">Answer questions about saving and spending. Each correct answer earns a coin!</p>
      <div class="game-hud"><span>Question: <strong id="cq-num">1</strong>/${QUIZ.length}</span><span>Score: <strong id="cq-score">0</strong></span></div>
      <div id="cq-q" class="mq-question" aria-live="polite"></div>
      <div class="mq-answers" id="cq-answers"></div>
      <div id="cq-done"></div>`);

    let i = 0, score = 0;

    function ask() {
      if (i >= QUIZ.length) {
        const coins = award(user, "coinquiz", score);
        box.querySelector("#cq-q").textContent = "";
        box.querySelector("#cq-answers").innerHTML = "";
        results(box, "cq-done", "🪙", "Quiz complete!", `You answered <strong>${score}</strong> of ${QUIZ.length} correctly.`, coins, "cq-again");
        return;
      }
      const item = QUIZ[i];
      box.querySelector("#cq-num").textContent = i + 1;
      box.querySelector("#cq-q").textContent = item.q;
      const opts = item.opts.slice().sort(() => Math.random() - 0.5);
      box.querySelector("#cq-answers").innerHTML = opts.map(o =>
        `<button class="btn btn-ghost mq-opt" data-o="${esc(o)}">${esc(o)}</button>`).join("");
      box.querySelectorAll("#cq-answers .mq-opt").forEach(btn => btn.onclick = () => {
        const right = btn.dataset.o === item.a;
        btn.classList.add(right ? "correct" : "wrong");
        if (right) {
          score++;
          box.querySelector("#cq-score").textContent = score;
        }
        box.querySelectorAll("#cq-answers .mq-opt").forEach(b => { b.disabled = true; if (b.dataset.o === item.a) b.classList.add("correct"); });
        setTimeout(() => { i++; ask(); }, right ? 600 : 1100);
      });
    }

    function stage(el2, title, body) { return window.__miniStage(el2, title, body); }
    ask();
  });

  // Small indirection so the stage helper defined below can be used before its declaration point.
  function stage(el2, title, body) {
    const s = window.__miniStage(el2, title, body);
    return s;
  }
  window.__miniStage = function (el2, title, body) {
    // Reuse the shared stage from games.js when available; otherwise build the same markup.
    if (window.MiniGames && window.MiniGames.stage) return window.MiniGames.stage(el2, title, body);
    el2.innerHTML = `<div class="container-kid has-bottomnav">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="game-back">← Back to games</button>
          <h1 style="margin:0;font-size:clamp(20px,3vw,28px)">${esc(title)}</h1></div>
        <div class="card" id="game-stage">${body}</div></div>
      ${G.bottomNav("#/games")}`;
    el2.querySelector("#game-back").onclick = () => MiniRouter.go("#/games");
    return el2.querySelector("#game-stage");
  };

  // ---------- CHANGE MAKER ----------
  R("games/changemaker", { perm: "child" }, (el) => {
    G.cleanup();
    setMeta("Change Maker – MiniTok Games", "Kids practise money maths by giving the correct change for a purchase using coins.");
    const user = MiniAuth.currentUser();
    const COINS = [25, 10, 5, 1];
    const ROUNDS = 5;
    const box = stage(el, "🧾 Change Maker", `
      <p class="hint">The customer paid 100¢. Tap coins to give the exact change, then press "Give change".</p>
      <div class="game-hud"><span>Round: <strong id="cm-round">1</strong>/${ROUNDS}</span><span>Correct: <strong id="cm-score">0</strong></span></div>
      <p class="mq-question" aria-live="polite" id="cm-task"></p>
      <div class="cm-tray" id="cm-tray" aria-label="Change you are giving"></div>
      <div class="cm-coins" id="cm-coins" role="group" aria-label="Coins to tap"></div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        <button class="btn btn-mint" id="cm-check">Give change</button>
        <button class="btn btn-ghost" id="cm-clear">Clear</button>
      </div>
      <div id="cm-done"></div>`);

    let round = 0, score = 0, target = 0, tray = [];

    function newRound() {
      if (round >= ROUNDS) {
        const coins = award(user, "changemaker", score);
        box.querySelector("#cm-task").textContent = "";
        box.querySelector("#cm-coins").innerHTML = "";
        box.querySelector("#cm-tray").innerHTML = "";
        results(box, "cm-done", "🧾", "Shop closed!", `You gave correct change <strong>${score}</strong> of ${ROUNDS} times.`, coins, "cm-again");
        return;
      }
      target = 100 - (5 * (10 + Math.floor(Math.random() * 15))); // change is a multiple of 5 between 5 and 95
      tray = [];
      box.querySelector("#cm-round").textContent = round + 1;
      box.querySelector("#cm-task").textContent = "The item costs " + (100 - target) + "¢. Give " + target + "¢ of change.";
      draw();
    }

    function draw() {
      const sum = tray.reduce((a, c) => a + c, 0);
      box.querySelector("#cm-tray").innerHTML = tray.length
        ? tray.map(c => `<span class="cm-coin cm-in-tray">${c}¢</span>`).join("") + `<span class="hint" style="align-self:center">= ${sum}¢</span>`
        : `<span class="hint" style="align-self:center">Tap coins below to add change…</span>`;
      box.querySelector("#cm-coins").innerHTML = COINS.map(c =>
        `<button class="cm-coin" data-c="${c}" aria-label="Add a ${c} cent coin">${c}¢</button>`).join("");
      box.querySelectorAll("#cm-coins .cm-coin").forEach(btn => btn.onclick = () => { tray.push(Number(btn.dataset.c)); draw(); });
    }

    box.querySelector("#cm-clear").onclick = () => { tray = []; draw(); };
    box.querySelector("#cm-check").onclick = () => {
      const sum = tray.reduce((a, c) => a + c, 0);
      if (sum === target) {
        score++;
        box.querySelector("#cm-score").textContent = score;
        MiniUI.toast("Perfect change! ✅");
        round++;
        setTimeout(newRound, 500);
      } else {
        MiniUI.toast(sum > target ? "That is too much! Try again." : "That is too little! Try again.", "error");
        tray = [];
        draw();
      }
    };

    newRound();
  });

  // ---------- SAVINGS GOAL MATCH ----------
  R("games/goalmatch", { perm: "child" }, (el) => {
    G.cleanup();
    setMeta("Savings Goal Match – MiniTok Games", "Kids pick priced items that add up exactly to a savings goal, learning budgeting.");
    const user = MiniAuth.currentUser();
    const ITEMS = [5, 10, 15, 20, 25];
    const ROUNDS = 5;
    const box = stage(el, "🐷 Savings Goal Match", `
      <p class="hint">Fill the piggy bank to the goal amount exactly — not more, not less!</p>
      <div class="game-hud"><span>Round: <strong id="sg-round">1</strong>/${ROUNDS}</span><span>Goals: <strong id="sg-score">0</strong></span></div>
      <p class="mq-question" aria-live="polite" id="sg-goal"></p>
      <div class="cm-tray" id="sg-tray" aria-label="Money in the piggy bank"></div>
      <div class="cm-coins" id="sg-items" role="group" aria-label="Items to add"></div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        <button class="btn btn-mint" id="sg-check">Piggy bank full!</button>
        <button class="btn btn-ghost" id="sg-clear">Start over</button>
      </div>
      <div id="sg-done"></div>`);

    let round = 0, score = 0, goal = 0, picked = [];

    function newRound() {
      if (round >= ROUNDS) {
        const coins = award(user, "goalmatch", score);
        box.querySelector("#sg-goal").textContent = "";
        box.querySelector("#sg-items").innerHTML = "";
        box.querySelector("#sg-tray").innerHTML = "";
        results(box, "sg-done", "🐷", "Savings complete!", `You matched <strong>${score}</strong> of ${ROUNDS} goals.`, coins, "sg-again");
        return;
      }
      goal = 5 * (4 + Math.floor(Math.random() * 9)); // goal between 20 and 60, multiple of 5
      picked = [];
      box.querySelector("#sg-round").textContent = round + 1;
      box.querySelector("#sg-goal").textContent = "Savings goal: " + goal + "¢";
      draw();
    }

    function draw() {
      const sum = picked.reduce((a, c) => a + c, 0);
      box.querySelector("#sg-tray").innerHTML = picked.length
        ? picked.map(c => `<span class="cm-coin cm-in-tray">${c}¢</span>`).join("") + `<span class="hint" style="align-self:center">= ${sum}¢ of ${goal}¢</span>`
        : `<span class="hint" style="align-self:center">Tap items below to fill the piggy bank…</span>`;
      box.querySelector("#sg-items").innerHTML = ITEMS.map(c =>
        `<button class="cm-coin" data-c="${c}" aria-label="Add ${c} cents">🪙 ${c}¢</button>`).join("");
      box.querySelectorAll("#sg-items .cm-coin").forEach(btn => btn.onclick = () => { picked.push(Number(btn.dataset.c)); draw(); });
    }

    box.querySelector("#sg-clear").onclick = () => { picked = []; draw(); };
    box.querySelector("#sg-check").onclick = () => {
      const sum = picked.reduce((a, c) => a + c, 0);
      if (sum === goal) {
        score++;
        box.querySelector("#sg-score").textContent = score;
        MiniUI.toast("Goal reached! 🎉");
        round++;
        setTimeout(newRound, 500);
      } else {
        MiniUI.toast(sum > goal ? "Over the goal! Start over." : "Not enough yet — keep adding!", "error");
        picked = [];
        draw();
      }
    };

    newRound();
  });
})();