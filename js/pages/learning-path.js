/* Daily Learning Path (#/learning): a fresh 6-step journey every day (ABC, numbers, maths,
   English words, Urdu words, puzzles, general knowledge). Steps unlock in order, stars are
   awarded per step, a badge is granted on completion, and everything persists in MiniDB
   (db.lpDays, one record per child per day) with time tracked per activity. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  function setMeta(title, desc) {
    document.title = title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", desc);
  }

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // Same child resolution as the Games Zone / Achievement Room.
  function myChild(user) {
    if (window.MiniGames && window.MiniGames.myChild) return window.MiniGames.myChild(user);
    const db = MiniDB.get();
    if (user.childLogin) { const own = db.children.find(c => c.id === user.id); if (own) return own; }
    return db.children.find(c => c.parentId === user.id) || db.children[0] || { id: "x", name: user.name, avatar: "🦊" };
  }

  // ----- Seeded RNG so the whole day shares one path (same for every reload) -----
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }

  // ----- Content banks (real, age-appropriate copy) -----
  const ABC_WORDS = { A: "🍎 Apple", B: "⚽ Ball", C: "🐱 Cat", D: "🐶 Dog", E: "🥚 Egg", F: "🐟 Fish", G: "🍇 Grapes", H: "🎩 Hat", I: "🍦 Ice cream", J: "🧃 Juice", K: "🪁 Kite", L: "🦁 Lion", M: "🌙 Moon", N: "🪺 Nest", O: "🍊 Orange", P: "🐼 Panda", Q: "👑 Queen", R: "🌧️ Rain", S: "☀️ Sun", T: "🌳 Tree", U: "☂️ Umbrella", V: "🚐 Van", W: "💧 Water", X: "🎼 Xylophone", Y: "🪀 Yo-yo", Z: "🦓 Zebra" };
  const URDU = [["سیب", "🍎"], ["چاند", "🌙"], ["کتاب", "📚"], ["پھول", "🌸"], ["مچھلی", "🐟"], ["ستارہ", "⭐"], ["درخت", "🌳"], ["گاے", "🐄"]];
  const ENGLISH = [["Apple", "🍎"], ["Ball", "⚽"], ["Cat", "🐱"], ["Fish", "🐟"], ["Tree", "🌳"], ["Star", "⭐"], ["Sun", "☀️"], ["Book", "📚"]];
  const GK = [
    { q: "Which animal says “Meow”?", a: "🐱 Cat", opts: ["🐶 Dog", "🐱 Cat", "🐄 Cow"] },
    { q: "What colour is the sun?", a: "Yellow", opts: ["Blue", "Yellow", "Purple"] },
    { q: "How many legs does a bird have?", a: "2", opts: ["2", "4", "6"] },
    { q: "Which one lives in water?", a: "🐟 Fish", opts: ["🐟 Fish", "🐱 Cat", "🐦 Bird"] },
    { q: "What do bees make?", a: "🍯 Honey", opts: ["🥛 Milk", "🍯 Honey", "🍞 Bread"] },
    { q: "Which shape has three sides?", a: "🔺 Triangle", opts: ["🔵 Circle", "🔺 Triangle", "🟥 Square"] }
  ];
  const COUNT_EMOJI = ["🍎", "⭐", "🎈", "🐟", "🌸", "🦋"];

  const TYPE_META = {
    abc: { icon: "🔤", title: "Letter fun" },
    numbers: { icon: "🔢", title: "Counting" },
    math: { icon: "➕", title: "Little maths" },
    english: { icon: "🇬🇧", title: "English words" },
    urdu: { icon: "🇵🇰", title: "Urdu words" },
    puzzle: { icon: "🧩", title: "Pattern puzzle" },
    gk: { icon: "🌍", title: "General knowledge" }
  };

  // Build one step's question from its type using the seeded rng.
  function buildStep(type, rnd, i) {
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const meta = TYPE_META[type];
    const base = { id: "s" + i, type, icon: meta.icon, title: meta.title, done: false, stars: 0, secs: 0 };
    if (type === "abc") {
      const letters = Object.keys(ABC_WORDS);
      const target = pick(letters);
      const opts = new Set([target]);
      while (opts.size < 3) opts.add(pick(letters));
      return Object.assign(base, { big: target, prompt: "Which tile shows this letter's pair? Tap the same letter!", opts: Array.from(opts).sort(() => rnd() - .5), a: target, label: "Letter " + target });
    }
    if (type === "numbers") {
      const n = 3 + Math.floor(rnd() * 7); // 3..9
      const e = pick(COUNT_EMOJI);
      const opts = new Set([n]);
      while (opts.size < 3) opts.add(3 + Math.floor(rnd() * 7));
      return Object.assign(base, { big: e.repeat(n), prompt: "How many do you see?", opts: Array.from(opts).sort((x, y) => x - y).map(String), a: String(n), label: "Count to " + n });
    }
    if (type === "math") {
      const a = 1 + Math.floor(rnd() * 5), b = 1 + Math.floor(rnd() * 5);
      const ans = a + b;
      const opts = new Set([ans]);
      while (opts.size < 3) opts.add(Math.max(2, ans + Math.floor(rnd() * 5) - 2));
      return Object.assign(base, { big: a + " + " + b + " = ?", prompt: "Choose the correct answer.", opts: Array.from(opts).sort((x, y) => x - y).map(String), a: String(ans), label: a + " plus " + b });
    }
    if (type === "english") {
      const [word, emoji] = pick(ENGLISH);
      const opts = new Set([emoji]);
      while (opts.size < 3) opts.add(pick(ENGLISH)[1]);
      return Object.assign(base, { big: word, prompt: "Which picture matches the word?", opts: Array.from(opts).sort(() => rnd() - .5), a: emoji, label: "The word " + word });
    }
    if (type === "urdu") {
      const [word, emoji] = pick(URDU);
      const opts = new Set([emoji]);
      while (opts.size < 3) opts.add(pick(URDU)[1]);
      return Object.assign(base, { big: word, urdu: true, prompt: "Urdu میں یہ کیا ہے؟ Which picture matches this Urdu word?", opts: Array.from(opts).sort(() => rnd() - .5), a: emoji, label: "Urdu word" });
    }
    if (type === "puzzle") {
      const [x, y] = pick([["🔵", "🔺"], ["⭐", "❤️"], ["🍎", "🍐"], ["🚗", "🚲"], ["🌞", "🌙"]]);
      const opts = [x, y, pick([["🟪", "🔶"], ["🐝", "🦋"], ["🍬", "🍩"]].flat())];
      return Object.assign(base, { big: x + " " + y + " " + x + " " + y + " …", prompt: "What comes next in the pattern?", opts: opts.sort(() => rnd() - .5), a: x, label: "Pattern" });
    }
    const g = pick(GK);
    return Object.assign(base, { big: "🌍", prompt: g.q, opts: g.opts.slice().sort(() => rnd() - .5), a: g.a, label: "A little quiz" });
  }

  // Build today's 6 steps: a mixed shuffle of 6 of the 7 activity types.
  function buildSteps(seedStr) {
    const rnd = seeded(seedStr);
    const types = Object.keys(TYPE_META).sort(() => rnd() - .5).slice(0, 6);
    return types.map((t, i) => buildStep(t, rnd, i));
  }

  // ----- Persistence: one record per child per day in db.lpDays -----
  function todaysPath(child) {
    const db = MiniDB.get();
    const date = todayKey();
    let rec = (db.lpDays || []).find(p => p.childId === child.id && p.date === date);
    if (!rec) {
      rec = { id: MiniDB.uid("lp"), childId: child.id, date, steps: buildSteps(child.id + date), done: false, badge: false, startedAt: Date.now(), finishedAt: null };
      db.lpDays = db.lpDays || [];
      db.lpDays.push(rec);
      MiniDB.save();
    }
    return rec;
  }

  // Consecutive days (ending today or yesterday) with a completed path.
  function streak(childId) {
    const db = MiniDB.get();
    let n = 0;
    const d = new Date();
    if (!(db.lpDays || []).some(p => p.childId === childId && p.date === todayKey() && p.done)) d.setDate(d.getDate() - 1);
    for (;;) {
      const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if ((db.lpDays || []).some(p => p.childId === childId && p.date === key && p.done)) { n++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return n;
  }

  // ----- Celebration overlay (confetti respects reduced-motion via CSS) -----
  function celebrate(badgeIcon, badgeName, childName) {
    const root = document.getElementById("modal-root");
    const confetti = "🎉⭐✨🪙🎊🌟".split("");
    root.innerHTML = `<div class="lp-confetti-overlay" role="alert" aria-live="polite">
      ${Array.from({ length: 14 }, (_, i) => `<span class="cf" style="left:${4 + i * 7}%;animation-delay:${(i % 7) * 0.14}s" aria-hidden="true">${confetti[i % confetti.length]}</span>`).join("")}
      <div class="lp-badge-card">
        <div class="big" aria-hidden="true">${esc(badgeIcon)}</div>
        <h2 style="margin:8px 0 4px">Path complete, ${esc(childName)}! 🎉</h2>
        <p>You earned today's badge: <strong>${esc(badgeName)}</strong></p>
        <p class="hint">Come back tomorrow for a brand-new learning adventure! 🧭</p>
        <button class="btn btn-sky" id="lp-cf-ok">Yay! Let's go ▶</button>
      </div></div>`;
    const close = () => { root.innerHTML = ""; };
    root.querySelector("#lp-cf-ok").onclick = close;
    root.querySelector("#lp-cf-ok").focus();
  }

  // ----- Route -----
  R("learning", { perm: "child" }, (el) => {
    setMeta("Today's Learning Path – MiniTok", "A daily 10–15 minute learning journey: letters, numbers, maths, English and Urdu words, puzzles and general knowledge.");
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const rec = todaysPath(child);
    const steps = rec.steps;
    const doneCount = steps.filter(s => s.done).length;
    const pct = Math.round((doneCount / steps.length) * 100);
    const st = streak(child.id);
    const firstOpen = steps.findIndex(s => !s.done);
    const openIdx = window.__lpOpen !== undefined && steps[window.__lpOpen] && !steps[window.__lpOpen].done ? window.__lpOpen : firstOpen;
    window.__lpOpen = undefined;

    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="lp-hero" aria-label="Daily learning path">
          <div class="mascot-big" aria-hidden="true">🧭</div>
          <h1>Today's Learning Path</h1>
          <p>Finish all ${steps.length} little activities and win today's badge, ${esc(child.name)}!</p>
          <div class="lp-chips">
            <span class="lp-chip">📅 ${esc(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }))}</span>
            <span class="lp-chip">⭐ ${steps.reduce((a, s) => a + (s.done ? s.stars : 0), 0)} stars today</span>
            <span class="lp-chip">🔥 ${st}-day streak</span>
          </div>
        </section>

        <div class="card lp-progress-card">
          <strong>${rec.done ? "🎉 Today's path is complete! Amazing work!" : doneCount === 0 ? "Ready to start your journey?" : "Great progress — keep going!"}</strong>
          <div class="lp-bar" role="progressbar" aria-label="Daily path progress"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
            <div class="lp-bar-fill" style="width:${pct}%"></div>
          </div>
          <p class="hint" style="margin:6px 0 0;text-align:right">${doneCount} of ${steps.length} done · ${pct}%</p>
        </div>

        <h2 class="section-title" style="text-align:center">🗺️ Your steps</h2>
        <div class="lp-steps" id="lp-steps">
          ${steps.map((s, i) => {
            const state = s.done ? "done" : i === openIdx ? "current" : i > (firstOpen < 0 ? steps.length : firstOpen) ? "" : "";
            const locked = !s.done && i !== openIdx;
            return `<button class="lp-step ${state} ${!s.done && i === firstOpen + 1 ? "just-unlocked" : ""}" data-step="${i}"
              ${locked ? "disabled" : ""}
              aria-label="Step ${i + 1}: ${esc(s.title)}. ${s.done ? "Completed." : locked ? "Locked. Finish the previous step first." : "Tap to start."}">
              <span class="lp-ic" aria-hidden="true">${s.done ? "✅" : locked ? "🔒" : esc(s.icon)}</span>
              <span><span class="lp-name">Step ${i + 1}: ${esc(s.title)}</span><br>
              <span class="lp-sub">${s.done ? "Done · " + "⭐".repeat(s.stars) + " · " + s.secs + "s" : locked ? "Finish step " + i + " to unlock" : "Tap to start · about 1–2 min"}</span></span>
              <span class="lp-state" aria-hidden="true">${s.done ? "⭐" : locked ? "" : "▶"}</span>
            </button>`;
          }).join("")}
          ${openIdx >= 0 ? `<div class="card lp-activity" id="lp-activity" aria-live="polite">
            <p class="hint" style="text-align:center;margin:8px 0 0">${esc(steps[openIdx].icon)} Step ${openIdx + 1} of ${steps.length} · ${esc(steps[openIdx].title)}</p>
            <div class="lp-big ${steps[openIdx].urdu ? "lp-urdu" : ""}" lang="${steps[openIdx].urdu ? "ur" : "en"}" aria-label="${esc(steps[openIdx].label)}">${esc(steps[openIdx].big)}</div>
            <p class="lp-q">${esc(steps[openIdx].prompt)}</p>
            <div class="lp-opts" role="group" aria-label="Answer choices">
              ${steps[openIdx].opts.map(o => `<button class="btn btn-ghost lp-opt" data-o="${esc(o)}">${esc(o)}</button>`).join("")}
            </div>
            <p class="hint" id="lp-fb" style="text-align:center;min-height:22px" aria-live="polite"></p>
          </div>` : ""}
        </div>

        <div style="text-align:center;margin:20px 0">
          <a class="btn btn-ghost" href="#/child/dashboard" data-go="#/child/dashboard">🏠 Back to dashboard</a>
        </div>
        <p id="lp-announce" class="hint" style="position:absolute;left:-9999px" aria-live="polite"></p>
      </div>
      ${window.MiniGames ? window.MiniGames.bottomNav("#/learning") : ""}`;

    // Start the timer for the open step (time tracked per activity).
    if (openIdx >= 0) window.__lpStepStart = Date.now();

    el.querySelectorAll("[data-step]").forEach(btn => btn.onclick = () => {
      const i = Number(btn.dataset.step);
      if (!steps[i].done) { window.__lpOpen = i; MiniRouter.render(); }
    });

    el.querySelectorAll(".lp-opt").forEach(btn => btn.onclick = () => {
      const step = steps[openIdx];
      const fb = el.querySelector("#lp-fb");
      const ok = btn.dataset.o === step.a;
      if (ok) {
        btn.classList.add("correct");
        el.querySelectorAll(".lp-opt").forEach(b => { b.disabled = true; if (b.dataset.o === step.a) b.classList.add("correct"); });
        step.done = true;
        step.stars = 1;
        step.secs = Math.max(1, Math.round((Date.now() - (window.__lpStepStart || Date.now())) / 1000));
        const allDone = steps.every(s => s.done);
        if (allDone && !rec.done) { rec.done = true; rec.badge = true; rec.finishedAt = Date.now(); }
        MiniDB.audit("learning_step_done", child.name + " → " + step.title + " (" + step.secs + "s)", user.id);
        MiniDB.save();
        el.querySelector("#lp-announce").textContent = "Correct! Step " + (openIdx + 1) + " complete. Star earned.";
        MiniUI.toast(allDone ? "🏆 Path complete! Badge earned!" : "⭐ Step " + (openIdx + 1) + " done! Next one unlocked!");
        if (allDone) {
          celebrate("🏅", "Daily Path Champion", child.name);
          MiniDB.notify(user.id, "🏅 You finished today's Learning Path and earned the Daily Path Champion badge!");
        }
        window.__lpOpen = undefined;
        setTimeout(() => MiniRouter.render(), allDone ? 200 : 650);
      } else {
        btn.classList.add("wrong");
        btn.disabled = true;
        fb.textContent = "Not quite — try again! 💪";
        setTimeout(() => btn.classList.remove("wrong"), 500);
      }
    });
  });

  // Expose small helpers for the parent dashboard section.
  window.MiniLearningPath = { todayKey, todaysPath, streak, TYPE_META };
})();