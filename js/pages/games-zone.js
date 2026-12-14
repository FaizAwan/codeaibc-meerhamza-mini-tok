/* Games Zone engine part 1: shared game shell (pause, restart, sound, instructions, stars,
   difficulty, per-child progress and play-time), the shared SVG game-thumbnail generator,
   the play-route dispatcher (guests are login-gated via the Play-Now flow) and the
   ABC Alphabet Game + Math Challenge engines.
   Part 2 (Memory Matching, Jigsaw, Drawing Pad) lives in games-zone2.js; five more engines
   (shapes, animal, bubble, coloring, maze) are registered in games-public.js. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const G = window.MiniGames;

  const Z = window.MiniGamesZone = { reg: {}, register(id, fn) { this.reg[id] = fn; } };

  // ---------- Sound: tiny generated Web Audio tones (no audio files) ----------
  let ctx = null;
  function tone(freq, dur, type, vol) {
    try {
      if (!localStorage.getItem("minitok_game_sound")) return; // sound toggle is off
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || "sine"; o.frequency.value = freq;
      g.gain.value = vol || 0.08;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.stop(ctx.currentTime + dur);
    } catch (e) { /* audio unavailable */ }
  }
  Z.sfx = kind => {
    if (kind === "good") { tone(660, .12); setTimeout(() => tone(880, .15), 90); }
    else if (kind === "bad") tone(180, .25, "square", .06);
    else if (kind === "win") [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .18), i * 130));
    else if (kind === "lose") [400, 320, 240].forEach((f, i) => setTimeout(() => tone(f, .2, "triangle"), i * 150));
    else tone(520, .07);
  };
  Z.soundOn = () => !!localStorage.getItem("minitok_game_sound");
  Z.toggleSound = () => {
    if (Z.soundOn()) localStorage.removeItem("minitok_game_sound");
    else localStorage.setItem("minitok_game_sound", "1");
    return Z.soundOn();
  };

  // ---------- SVG game thumbnails (colourful, zero external assets, no layout shift) ----------
  const THUMB_GRADS = {
    educational: ["#9fd8f5", "#c9b8f5"],
    puzzle: ["#c8f4ee", "#9fd8f5"],
    creative: ["#ffd3d3", "#ffec9e"],
    fun: ["#ffec9e", "#ffd7bf"],
    brain: ["#c9b8f5", "#ffd3d3"]
  };
  let thumbCount = 0;
  // Returns an inline <svg> thumbnail with a unique gradient id per call.
  Z.gameThumb = function (g) {
    const [a, b] = THUMB_GRADS[g.cat] || THUMB_GRADS.fun;
    const id = "gzg" + (++thumbCount);
    return `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(g.name)} thumbnail">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"></stop><stop offset="1" stop-color="${b}"></stop></linearGradient></defs>
      <rect width="200" height="150" fill="url(#${id})"></rect>
      <circle cx="28" cy="26" r="24" fill="rgba(255,255,255,.35)"></circle>
      <circle cx="176" cy="124" r="30" fill="rgba(255,255,255,.25)"></circle>
      <circle cx="160" cy="30" r="10" fill="rgba(255,255,255,.4)"></circle>
      <text x="100" y="96" font-size="58" text-anchor="middle">${esc(g.icon || "🎮")}</text>
    </svg>`;
  };

  // ---------- Time + progress (all through MiniDB) ----------
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function usedToday(childId) {
    return (MiniDB.get().gameSessions || []).filter(s => s.childId === childId && s.at >= startOfToday())
      .reduce((a, s) => a + (s.dur || 0), 0);
  }
  function limitFor(child) { return child.gameLimit || 45; }
  Z.minutesLeft = child => Math.max(0, limitFor(child) - Math.round(usedToday(child.id) / 60));

  function progressRow(childId, gameId) {
    const db = MiniDB.get();
    let p = db.gameProgress.find(x => x.childId === childId && x.gameId === gameId);
    if (!p) { p = { childId, gameId, plays: 0, time: 0, high: 0, stars: 0, levels: 0, seenIntro: false }; db.gameProgress.push(p); }
    return p;
  }

  function recordSession(child, game, dur, score, stars) {
    const db = MiniDB.get();
    if (dur >= 5) {
      db.gameSessions.unshift({ id: MiniDB.uid("gs"), childId: child.id, gameId: game.id, at: Date.now() - Math.round(dur * 1000), dur: Math.round(dur), score: score || 0 });
      db.gameSessions = db.gameSessions.slice(0, 300);
    }
    const p = progressRow(child.id, game.id);
    p.plays += 1;
    p.time += Math.round(dur);
    if ((score || 0) > p.high) p.high = score || 0;
    if (stars) p.stars = Math.max(p.stars, stars);
    MiniDB.save();
  }

  // ---------- Shared game shell (signed-in children) ----------
  // Returns an api object for the game builder, or null when access is blocked (a friendly screen is shown).
  function openGame(el, game) {
    const user = MiniAuth.currentUser();
    const child = G.myChild(user);
    const db = MiniDB.get();
    const back = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" id="gz-back">← Back to games</button>
      <h1 style="margin:0;font-size:clamp(20px,3vw,28px)">${esc(game.icon || "🎮")} ${esc(game.name)}</h1></div>`;
    const blockedScreen = (icon, text) => {
      el.innerHTML = `<div class="container-kid has-bottomnav">${back}
        <div class="card">${MiniDash.emptyState(icon, text)}</div></div>${G.bottomNav("#/games")}`;
      el.querySelector("#gz-back").onclick = () => MiniRouter.go("#/games");
    };

    if (game.status !== "published" || game.enabled === false) return blockedScreen("🛠️", "This game is paused by the platform owner right now.");
    if ((db.blockedGames || []).includes(game.id)) return blockedScreen("⛔", "Your parent has blocked this game. Ask them why!");
    if (child.eduOnly && game.cat !== "educational" && game.cat !== "brain") return blockedScreen("📚", "Educational-only mode is on. Only learning games are available right now.");
    if ((game.age || 3) > (child.gameMaxAge || 12)) return blockedScreen("🔒", "This game is for older kids. Your parent set your age limit.");
    if (Z.minutesLeft(child) <= 0) {
      el.innerHTML = `<div class="container-kid has-bottomnav">${back}
        <div class="card"><div class="gz-overlay" style="position:static">
          <div class="big">⏰</div><h2>Time's up for today!</h2>
          <p class="hint">You played your ${limitFor(child)} minutes of games today.<br>Finish reading a book or play outside — see you tomorrow! 🌈</p>
          <button class="btn btn-sky" id="gz-back2">← Back to games</button>
        </div></div></div>${G.bottomNav("#/games")}`;
      el.querySelector("#gz-back2").onclick = () => MiniRouter.go("#/games");
      return null;
    }

    const p = progressRow(child.id, game.id);
    el.innerHTML = `<div class="container-kid has-bottomnav">${back}
      <div class="gz-hud" role="toolbar" aria-label="Game controls">
        <span>Score: <strong id="gz-score">0</strong></span>
        <span class="gz-stars" id="gz-stars" aria-label="Stars earned"></span>
        <span class="gz-timechip" id="gz-time" role="status">⏱️ ${Z.minutesLeft(child)} min left</span>
        <span class="spacer"></span>
        <button class="gz-hud-btn" id="gz-pause" aria-label="Pause or resume" aria-pressed="false">⏸️</button>
        <button class="gz-hud-btn" id="gz-restart" aria-label="Restart game">🔄</button>
        <button class="gz-hud-btn ${Z.soundOn() ? "on" : ""}" id="gz-sound" aria-label="Toggle sound" aria-pressed="${Z.soundOn()}">${Z.soundOn() ? "🔊" : "🔇"}</button>
        <button class="gz-hud-btn" id="gz-help" aria-label="How to play">❓</button>
      </div>
      <div class="gz-stage-wrap"><div class="card gz-stage" id="gz-stage" aria-live="polite"></div></div>
    </div>${G.bottomNav("#/games")}`;

    el.querySelector("#gz-back").onclick = () => MiniRouter.go("#/games");

    const stageEl = el.querySelector("#gz-stage");
    const scoreEl = el.querySelector("#gz-score");
    let paused = false, started = false, startTs = Date.now(), pausedAt = 0, pausedTotal = 0, ended = false;
    const cleanups = [];
    let onCleanup = () => {};

    const api = {
      stage: stageEl, diff: "easy",
      isPaused: () => paused,
      setScore(n) { scoreEl.textContent = String(n); },
      addCleanup(fn) { cleanups.push(fn); },
      onEnd(fn) { onCleanup = fn; },
      sfx: Z.sfx,
      end(win, stars, score, msg) {
        if (ended) return;
        ended = true;
        paused = true;
        cleanups.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
        const dur = (Date.now() - startTs - pausedTotal) / 1000;
        recordSession(child, game, dur, score, stars);
        if (win) Z.sfx("win"); else Z.sfx("lose");
        const earned = win ? Math.max(1, Math.min(3, stars || 1)) : 0;
        if (earned) progressRow(child.id, game.id).stars = Math.max(progressRow(child.id, game.id).stars, earned);
        MiniDB.save();
        stageEl.innerHTML = `<div class="gz-overlay" style="position:static">
          <div class="big">${win ? "🏆" : "🌱"}</div>
          <h2>${win ? "Great job!" : "Good try!"}</h2>
          <p class="gz-stars" style="font-size:34px" aria-label="${earned} of 3 stars">${"⭐".repeat(earned) || "☆☆☆"}</p>
          <p>${esc(msg || "")}</p>
          <p class="hint">Score: <strong>${score || 0}</strong> · Time played: ${Math.max(1, Math.round(dur / 60))} min</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
            <button class="btn btn-mint" id="gz-again">🔄 Play again</button>
            <button class="btn btn-ghost" id="gz-exit">← Back to games</button>
          </div></div>`;
        // Time may have run out during the round: respect the limit before offering another go.
        const again = stageEl.querySelector("#gz-again");
        if (Z.minutesLeft(child) <= 0) {
          again.disabled = true;
          again.textContent = "⏰ Time's up for today";
        } else again.onclick = () => MiniRouter.render();
        stageEl.querySelector("#gz-exit").onclick = () => MiniRouter.go("#/games");
      }
    };

    function setPaused(v) {
      if (ended || !started) return;
      paused = v;
      const btn = el.querySelector("#gz-pause");
      btn.textContent = v ? "▶️" : "⏸️";
      btn.setAttribute("aria-pressed", String(v));
      if (v) { pausedAt = Date.now(); Z.sfx("click"); }
      else { pausedTotal += Date.now() - pausedAt; Z.sfx("click"); }
      let ov = stageEl.querySelector(".gz-paused-overlay");
      if (v && !ov) {
        ov = document.createElement("div");
        ov.className = "gz-overlay gz-paused-overlay";
        ov.innerHTML = `<div class="big">⏸️</div><h2>Paused</h2><p class="hint">Press play to keep going.</p>`;
        stageEl.appendChild(ov);
      } else if (!v && ov) ov.remove();
    }
    el.querySelector("#gz-pause").onclick = () => setPaused(!paused);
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
    el.querySelector("#gz-help").onclick = () => showHelp();
    function showHelp() {
      MiniUI.modal("How to play " + game.name, `<p>${esc(game.desc || "")}</p><p class="hint">${esc(game.help || "Have fun and do your best!")}</p>`,
        [{ label: "Let's play! ▶", value: true, cls: "btn-sky" }]);
    }

    // Record partial play time if the child leaves mid-game.
    const onLeave = () => {
      if (ended) return;
      ended = true;
      cleanups.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
      const dur = (Date.now() - startTs - pausedTotal - (paused ? Date.now() - pausedAt : 0)) / 1000;
      recordSession(child, game, dur, 0, 0);
    };
    window.addEventListener("hashchange", onLeave, { once: true });

    // Start overlay: instructions + difficulty selection.
    function startOverlay() {
      stageEl.innerHTML = `<div class="gz-overlay" style="position:static">
        <div class="big">${esc(game.icon || "🎮")}</div>
        <h2 style="margin:0">${esc(game.name)}</h2>
        <p class="hint" style="max-width:420px">${esc(game.desc || "")}<br>${esc(game.help || "")}</p>
        <div class="gz-diffs" role="group" aria-label="Choose difficulty">
          <button class="btn btn-sky" data-diff="easy">🟢 Easy</button>
          <button class="btn btn-yellow" data-diff="medium">🟡 Medium</button>
          <button class="btn btn-danger" data-diff="hard">🔴 Hard</button>
        </div>
        ${p.plays ? `<p class="hint">Best score: <strong>${p.high}</strong> · ${"⭐".repeat(p.stars)}</p>` : ""}
      </div>`;
      stageEl.querySelectorAll("[data-diff]").forEach(b => b.onclick = () => {
        api.diff = b.dataset.diff;
        started = true;
        startTs = Date.now(); pausedTotal = 0; ended = false; paused = false;
        stageEl.innerHTML = "";
        const build = Z.reg[game.id];
        build(stageEl, api);
      });
    }

    // Instructions modal before the very first play of this game for this child.
    if (!p.seenIntro) {
      p.seenIntro = true;
      MiniDB.save();
      MiniUI.modal("How to play " + game.name, `<p>${esc(game.desc || "")}</p><p class="hint">${esc(game.help || "Have fun and do your best!")}</p>`,
        [{ label: "Choose level ▶", value: true, cls: "btn-sky" }]).then(() => startOverlay());
    } else startOverlay();

    return api;
  }
  Z.openGame = openGame;

  // ---------- Route dispatcher ----------
  // Guests must log in before playing: the game is remembered and account selection opens,
  // then the child is sent straight back into the game after a successful login.
  R("games/play/:id", {}, (el, params) => {
    G.cleanup();
    const game = (MiniDB.get().games || MiniDB.GAMES).find(g => g.id === params.id);
    if (!game) {
      document.title = "Game not found – MiniTok";
      el.innerHTML = `<div class="container-kid has-bottomnav">
        ${MiniDash.emptyState("🔍", "That game does not exist. It may have been removed.")}
        <div style="text-align:center"><a class="btn btn-sky" href="#/games" data-go="#/games">← Back to games</a></div></div>`;
      return;
    }
    document.title = game.name + " – MiniTok Games";
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", game.desc || ("Play " + game.name + " on MiniTok."));

    if (!MiniAuth.currentUser()) {
      if (window.MiniAuthFlow) window.MiniAuthFlow.rememberPendingGame(game.id);
      MiniUI.toast("Log in to play " + game.name + " 🎮");
      MiniRouter.go("#/login/select");
      return;
    }

    // Engine-less games get a friendly "coming soon" screen (their buttons still work).
    if (!Z.reg[game.id]) {
      el.innerHTML = `<div class="container-kid has-bottomnav">
        <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="gz-back">← Back to games</button>
          <h1 style="margin:0;font-size:clamp(20px,3vw,28px)">${esc(game.icon || "🎮")} ${esc(game.name)}</h1></div>
        <div class="card">${MiniDash.emptyState("🛠️", "This game is being built right now and will launch soon. Meanwhile, try one of the playable games!")}
          <div style="text-align:center"><a class="btn btn-sky" href="#/games" data-go="#/games">🎮 Back to Games Gallery</a></div></div></div>${G.bottomNav("#/games")}`;
      el.querySelector("#gz-back").onclick = () => MiniRouter.go("#/games");
      return;
    }

    openGame(el, game);
  });

  // ---------- Friendly slug aliases (deep links keep working) ----------
  const SLUGS = { "abc-learning": "abc", "memory-match": "memory", "jigsaw-puzzle": "jigsaw", "drawing": "drawpad", "math-challenge": "mathc" };
  Object.keys(SLUGS).forEach(slug => {
    R("games/" + slug, {}, () => { MiniRouter.go("#/games/play/" + SLUGS[slug]); });
  });

  // ================= ABC ALPHABET GAME =================
  const ABC_WORDS = { A: "🍎 Apple", B: "⚽ Ball", C: "🐱 Cat", D: "🐶 Dog", E: "🥚 Egg", F: "🐟 Fish", G: "🍇 Grapes", H: "🎩 Hat", I: "🍦 Ice cream", J: "🧃 Juice", K: "🪁 Kite", L: "🦁 Lion", M: "🌙 Moon", N: "🪺 Nest", O: "🍊 Orange", P: "🐼 Panda", Q: "👑 Queen", R: "🌧️ Rain", S: "☀️ Sun", T: "🌳 Tree", U: "☂️ Umbrella", V: "🚐 Van", W: "💧 Water", X: "🎼 Xylophone", Y: "🪀 Yo-yo", Z: "🦓 Zebra" };

  Z.register("abc", (stage, api) => {
    const letters = Object.keys(ABC_WORDS);
    const ROUNDS = 10;
    let i = 0, score = 0, target = "", locked = false;

    function round() {
      if (i >= ROUNDS) {
        const stars = score >= 9 ? 3 : score >= 6 ? 2 : 1;
        return api.end(true, stars, score, `You matched <strong>${score}</strong> of ${ROUNDS} letters!`);
      }
      locked = false;
      target = letters[Math.floor(Math.random() * letters.length)];
      const hard = api.diff === "hard";
      const showWord = api.diff !== "easy"; // medium/hard: find the starting letter of a word
      const nOpts = hard ? 4 : 3;
      const opts = new Set([target]);
      while (opts.size < nOpts) opts.add(letters[Math.floor(Math.random() * letters.length)]);
      const shuffled = Array.from(opts).sort(() => Math.random() - 0.5);
      stage.innerHTML = `
        <p class="hint" style="text-align:center">Round ${i + 1} of ${ROUNDS} · ${showWord ? "Which letter does it start with?" : "Find the matching letter!"}</p>
        ${showWord ? `<div class="abc-hint">${esc(ABC_WORDS[target])}</div>` : `<div class="abc-big" aria-live="polite">${target}</div>`}
        <div class="mq-answers">${shuffled.map(l =>
          `<button class="btn btn-ghost mq-opt" data-l="${l}" aria-label="Letter ${l}">${l}</button>`).join("")}</div>`;
      stage.querySelectorAll("[data-l]").forEach(btn => btn.onclick = () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.l === target;
        btn.classList.add(ok ? "correct" : "wrong");
        if (ok) { score++; api.setScore(score); api.sfx("good"); }
        else {
          api.sfx("bad");
          stage.querySelectorAll("[data-l]").forEach(b => { if (b.dataset.l === target) b.classList.add("correct"); });
        }
        setTimeout(() => { i++; round(); }, ok ? 650 : 1200);
      });
    }
    api.onEnd(() => {});
    round();
  });

  // ================= MATH CHALLENGE =================
  Z.register("mathc", (stage, api) => {
    const DUR = 60;
    let score = 0, time = DUR, answer = 0, timer = null;

    function gen() {
      const d = api.diff;
      let a, b, op;
      if (d === "easy") { a = 1 + Math.floor(Math.random() * 9); b = 1 + Math.floor(Math.random() * 9); op = Math.random() < .7 ? "+" : "−"; if (op === "−" && b > a) [a, b] = [b, a]; answer = op === "+" ? a + b : a - b; }
      else if (d === "medium") {
        op = ["+", "−", "×"][Math.floor(Math.random() * 3)];
        a = 1 + Math.floor(Math.random() * (op === "×" ? 10 : 50));
        b = 1 + Math.floor(Math.random() * (op === "×" ? 10 : 50));
        if (op === "−" && b > a) [a, b] = [b, a];
        answer = op === "+" ? a + b : op === "−" ? a - b : a * b;
      } else {
        op = ["×", "÷", "+"][Math.floor(Math.random() * 3)];
        if (op === "÷") { b = 2 + Math.floor(Math.random() * 9); answer = 2 + Math.floor(Math.random() * 9); a = b * answer; }
        else { a = 2 + Math.floor(Math.random() * 11); b = 2 + Math.floor(Math.random() * 11); answer = a * b; if (op === "+") { a = 10 + Math.floor(Math.random() * 90); b = 10 + Math.floor(Math.random() * 90); answer = a + b; } }
      }
      return { text: a + " " + op + " " + b + " = ?" };
    }

    function ask() {
      if (time <= 0) return;
      const q = gen();
      const opts = new Set([answer]);
      while (opts.size < 3) opts.add(Math.max(0, answer + (Math.floor(Math.random() * 13) - 6)));
      const shuffled = Array.from(opts).sort(() => Math.random() - 0.5);
      stage.innerHTML = `
        <div class="game-hud"><span>⏱️ <strong>${time}</strong>s</span><span>Level: <strong>${api.diff}</strong></span></div>
        <div class="mq-question" aria-live="polite">${esc(q.text)}</div>
        <div class="mq-answers">${shuffled.map(n => `<button class="btn btn-ghost mq-opt" data-n="${n}">${n}</button>`).join("")}</div>`;
      stage.querySelectorAll("[data-n]").forEach(btn => btn.onclick = () => {
        if (Number(btn.dataset.n) === answer) { score++; api.setScore(score); api.sfx("good"); }
        else api.sfx("bad");
        ask();
      });
    }

    api.addCleanup(() => clearInterval(timer));
    api.onEnd(() => clearInterval(timer));
    timer = setInterval(() => {
      if (api.isPaused()) return;
      time--;
      if (time <= 0) {
        clearInterval(timer);
        const need = api.diff === "easy" ? [8, 5] : api.diff === "medium" ? [12, 7] : [10, 6];
        const stars = score >= need[0] ? 3 : score >= need[1] ? 2 : 1;
        api.end(score >= need[1], stars, score, `You answered <strong>${score}</strong> correctly in ${DUR} seconds!`);
        return;
      }
      // Refresh just the timer chip without rebuilding the question.
      const t = stage.querySelector(".game-hud strong");
      if (t) t.textContent = String(time);
    }, 1000);
    ask();
  });
})();