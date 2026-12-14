/* My Achievement Room: child trophy room (#/achievements), read-only parent overview
   (#/parent/achievements) and Super Admin achievement management (#/master/achievements).
   Achievements are awarded automatically from real game data in MiniDB (gameSessions,
   gameProgress, coinLedger, gameGallery) with duplicate protection. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  const KIND_LABEL = {
    plays: g => g ? "Play " : "Play any game ",
    score: g => "Score high in ",
    sessions: () => "Finish game sessions",
    coins: () => "Collect coins",
    stars: () => "Collect stars",
    drawings: () => "Save drawings",
    variety: () => "Play different games"
  };

  function defs() { return MiniDB.get().achDefs || []; }
  function earnedFor(childId) { return (MiniDB.get().achEarned || []).filter(e => e.childId === childId); }
  function isEarned(childId, defId) { return (MiniDB.get().achEarned || []).some(e => e.childId === childId && e.defId === defId); }

  // Same child resolution as the Games Zone so awards match recorded sessions.
  function myChild(user) {
    if (window.MiniGames && window.MiniGames.myChild) return window.MiniGames.myChild(user);
    const db = MiniDB.get();
    if (user.childLogin) { const own = db.children.find(c => c.id === user.id); if (own) return own; }
    return db.children.find(c => c.parentId === user.id) || db.children[0] || { id: "x", name: user.name, avatar: "🦊", coins: 0 };
  }

  // Real stats per child, computed from existing records (no new data entry needed).
  function statsFor(childId) {
    const db = MiniDB.get();
    const prog = (db.gameProgress || []).filter(p => p.childId === childId);
    const byGame = {};
    prog.forEach(p => { byGame[p.gameId] = p; });
    const sessions = (db.gameSessions || []).filter(s => s.childId === childId);
    const child = db.children.find(c => c.id === childId) || {};
    return {
      byGame,
      sessions: sessions.length,
      coins: child.coins || 0,
      stars: prog.reduce((a, p) => a + (p.stars || 0), 0),
      drawings: (db.gameGallery || []).filter(g => g.childId === childId).length,
      variety: prog.filter(p => (p.plays || 0) > 0).length
    };
  }

  function criteriaMet(def, st) {
    const c = def.criteria || {};
    const v = Number(c.value) || 1;
    if (c.kind === "plays") return ((st.byGame[c.game] || {}).plays || 0) >= v;
    if (c.kind === "score") return ((st.byGame[c.game] || {}).high || 0) >= v;
    if (c.kind === "sessions") return st.sessions >= v;
    if (c.kind === "coins") return st.coins >= v;
    if (c.kind === "stars") return st.stars >= v;
    if (c.kind === "drawings") return st.drawings >= v;
    if (c.kind === "variety") return st.variety >= v;
    return false;
  }

  // Progress 0..100 towards a criterion, used for the "next achievement" bar and locked hints.
  function progressOf(def, st) {
    const c = def.criteria || {};
    const v = Number(c.value) || 1;
    let cur = 0;
    if (c.kind === "plays") cur = (st.byGame[c.game] || {}).plays || 0;
    else if (c.kind === "score") cur = (st.byGame[c.game] || {}).high || 0;
    else if (c.kind === "sessions") cur = st.sessions;
    else if (c.kind === "coins") cur = st.coins;
    else if (c.kind === "stars") cur = st.stars;
    else if (c.kind === "drawings") cur = st.drawings;
    else if (c.kind === "variety") cur = st.variety;
    return Math.min(100, Math.round((cur / v) * 100));
  }

  function criteriaText(def) {
    const c = def.criteria || {};
    const game = c.game ? ((MiniDB.get().games || []).find(g => g.id === c.game) || {}).name : "";
    const v = Number(c.value) || 1;
    if (c.kind === "plays") return (game ? "Play " + game + " " : "Play any game ") + v + (v === 1 ? " time" : " times");
    if (c.kind === "score") return "Score " + v + "+ in " + (game || "a game");
    if (c.kind === "sessions") return "Finish " + v + " game sessions";
    if (c.kind === "coins") return "Collect " + v + " coins";
    if (c.kind === "stars") return "Collect " + v + " stars";
    if (c.kind === "drawings") return "Save " + v + (v === 1 ? " drawing" : " drawings");
    if (c.kind === "variety") return "Play " + v + " different games";
    return "Keep playing!";
  }

  // ---------- Automatic awarding (duplicate-safe) ----------
  function evaluate() {
    const user = MiniAuth.currentUser();
    if (!user || user.role !== "child") return;
    const db = MiniDB.get();
    const child = myChild(user);
    const st = statsFor(child.id);
    let newly = null;
    defs().forEach(def => {
      if (def.active === false || isEarned(child.id, def.id)) return;
      if (!criteriaMet(def, st)) return;
      db.achEarned = db.achEarned || [];
      db.achEarned.push({ id: MiniDB.uid("ae"), defId: def.id, childId: child.id, at: Date.now() });
      MiniDB.notify(user.id, "🏆 Achievement unlocked: " + def.name + "!");
      MiniDB.audit("achievement_unlocked", child.name + " → " + def.name, user.id);
      newly = newly || def;
    });
    if (newly) {
      MiniDB.save();
      MiniUI.toast("🏆 Achievement unlocked: " + newly.name + "! +" + newly.points + " pts");
    }
  }

  // Evaluate after every route render (cheap, local data) so unlocks fire right after a game ends.
  const origRender = MiniRouter.render.bind(MiniRouter);
  MiniRouter.render = function () { const out = origRender(); try { evaluate(); } catch (e) { /* never block rendering */ } return out; };

  function setMeta(title, desc) {
    document.title = title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", desc);
  }

  // ---------- Accessible detail modal (focus trap + Escape) ----------
  function openDetail(def, earned, childName) {
    const root = document.getElementById("modal-root");
    const when = earned ? MiniUI.fmtDate(earned.at) : "";
    root.innerHTML = `
      <div class="ar-backdrop" id="ar-bg">
        <div class="ar-modal" role="dialog" aria-modal="true" aria-labelledby="ar-title">
          <button class="ar-close" id="ar-x" aria-label="Close achievement details">✕</button>
          ${earned ? `<div class="ar-confetti" aria-hidden="true">${"🎉⭐✨🪙🎊".split("").map((c, i) =>
            `<span style="left:${8 + i * 18}%;animation-delay:${i * 0.12}s">${c}</span>`).join("")}</div>` : ""}
          <div class="ar-ic ${earned ? "" : "ar-dim"}" style="${earned ? "" : "filter:grayscale(1);opacity:.6"}">${esc(def.icon || "🏅")}</div>
          <h2 id="ar-title" style="margin:8px 0 4px">${esc(def.name)}</h2>
          <p class="badge">${esc(def.type)} · ${def.points} points</p>
          <p style="margin:10px 0">${esc(def.desc || "")}</p>
          ${earned
            ? `<p class="coin-purse">🌟 Earned on ${esc(when)}</p>`
            : `<p class="hint">${esc(criteriaText(def))}</p>
               <div class="ar-bar" role="progressbar" aria-label="Progress towards ${esc(def.name)}"
                 aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressOf(def, statsFor(childName && MiniDB.get().children.find(c => c.id === childName) ? childName : ""))}">
                 <div class="ar-bar-fill" style="width:${progressOf(def, statsFor(childName || ""))}%"></div></div>`}
          ${def.type === "certificate" && earned ? `
            <div class="ar-cert-actions">
              <button class="btn btn-sky btn-sm" id="ar-cert-dl">⬇️ Download PNG</button>
              <button class="btn btn-mint btn-sm" id="ar-cert-print">🖨️ Print</button>
            </div>` : ""}
          ${!earned ? `<a class="btn btn-sky btn-sm" href="#/games" data-go="#/games">🎮 Play to earn</a>` : ""}
        </div>
      </div>`;

    const modal = root.querySelector(".ar-modal");
    const close = () => { root.innerHTML = ""; };
    root.querySelector("#ar-x").onclick = close;
    root.querySelector("#ar-bg").addEventListener("click", e => { if (e.target.id === "ar-bg") close(); });
    modal.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") {
        const f = Array.from(modal.querySelectorAll("button, a[href]")).filter(x => !x.disabled);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    modal.querySelector("#ar-x").focus();

    const dl = root.querySelector("#ar-cert-dl");
    const pr = root.querySelector("#ar-cert-print");
    if (dl) dl.onclick = () => downloadCertificate(def, childName, when);
    if (pr) pr.onclick = () => printCertificate(def, childName, when);
  }

  // ---------- Certificate: PNG download (canvas) and print ----------
  function drawCertificate(def, childName, when) {
    const c = document.createElement("canvas");
    c.width = 1000; c.height = 700;
    const x = c.getContext("2d");
    x.fillStyle = "#fffdf5"; x.fillRect(0, 0, 1000, 700);
    x.strokeStyle = "#b8860b"; x.lineWidth = 14; x.strokeRect(28, 28, 944, 644);
    x.strokeRect(46, 46, 908, 608);
    x.fillStyle = "#2b2350"; x.textAlign = "center";
    x.font = "800 30px Nunito, sans-serif";
    x.fillText("🏅 MiniTok Achievement Room", 500, 130);
    x.font = "800 52px 'Baloo 2', Nunito, sans-serif";
    x.fillText("Certificate of Achievement", 500, 210);
    x.font = "600 26px Nunito, sans-serif";
    x.fillText("This certifies that", 500, 280);
    x.font = "800 44px 'Baloo 2', Nunito, sans-serif";
    x.fillText(childName, 500, 350);
    x.strokeStyle = "#b8860b"; x.lineWidth = 3;
    x.beginPath(); x.moveTo(320, 366); x.lineTo(680, 366); x.stroke();
    x.font = "600 26px Nunito, sans-serif";
    x.fillText("has earned the achievement", 500, 420);
    x.font = "800 40px 'Baloo 2', Nunito, sans-serif";
    x.fillText((def.icon || "🏅") + " " + def.name, 500, 480);
    x.font = "600 22px Nunito, sans-serif";
    x.fillText("Awarded on " + when + " · " + def.points + " points", 500, 560);
    x.font = "800 60px serif";
    x.fillText("⭐", 500, 640);
    return c;
  }

  function downloadCertificate(def, childName, when) {
    try {
      const a = document.createElement("a");
      a.href = drawCertificate(def, childName, when).toDataURL("image/png");
      a.download = "minitok-certificate-" + def.id + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      MiniUI.toast("Certificate downloaded 📄");
    } catch (e) {
      MiniUI.toast("Download failed. Please try the Print button instead.", "error");
    }
  }

  function printCertificate(def, childName, when) {
    let area = document.getElementById("print-area");
    if (!area) { area = document.createElement("div"); area.id = "print-area"; document.body.appendChild(area); }
    area.innerHTML = `<div class="ar-print-sheet">
      <p style="font-size:20px;font-weight:700">🏅 MiniTok Achievement Room</p>
      <h1>Certificate of Achievement</h1>
      <p>This certifies that</p>
      <p class="name">${esc(childName)}</p>
      <p>has earned the achievement</p>
      <h2>${esc(def.icon || "🏅")} ${esc(def.name)}</h2>
      <p>Awarded on ${esc(when)} · ${def.points} points</p>
      <p style="font-size:40px">⭐</p>
    </div>`;
    const done = () => { area.innerHTML = ""; window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  }

  // ---------- CHILD: My Achievement Room ----------
  R("achievements", { perm: "child" }, (el) => {
    setMeta("My Achievement Room – MiniTok", "See all the trophies, badges and certificates you have earned by playing MiniTok games.");
    const user = MiniAuth.currentUser();
    const child = myChild(user);
    const st = statsFor(child.id);
    const all = defs().filter(d => d.active !== false);
    const earned = earnedFor(child.id);
    const earnedMap = {};
    earned.forEach(e => { earnedMap[e.defId] = e; });
    const unlocked = all.filter(d => earnedMap[d.id]);

    // Next achievement: the closest unearned one by progress.
    const next = all.filter(d => !earnedMap[d.id])
      .map(d => ({ d, p: progressOf(d, st) })).sort((a, b) => b.p - a.p)[0];

    // 3D hero: two shelves showing up to 6 unlocked icons (locked ones dimmed).
    const shelfIcons = all.slice(0, 6);
    const particles = Array.from({ length: 8 }, (_, i) =>
      `<span class="ar-particle" style="left:${6 + i * 12}%;animation-duration:${5 + (i % 4)}s;animation-delay:${i * 0.7}s">${["✨", "⭐", "🪙", "✨"][i % 4]}</span>`).join("");

    el.innerHTML = `
      <div class="container-kid has-bottomnav">
        <section class="ar-scene" aria-label="Trophy room scene">
          <div class="ar-spotlight" aria-hidden="true"></div>
          ${particles}
          <div class="ar-shelf-wrap" aria-hidden="true">
            <div class="ar-shelf">${shelfIcons.slice(0, 3).map(d =>
              `<span class="ar-trophy ${earnedMap[d.id] ? "" : "dim"}">${esc(d.icon || "🏅")}</span>`).join("")}</div>
            <div class="ar-shelf">${shelfIcons.slice(3, 6).map(d =>
              `<span class="ar-trophy ${earnedMap[d.id] ? "" : "dim"}">${esc(d.icon || "🏅")}</span>`).join("")}</div>
          </div>
          <h1 class="ar-shelf-title">My Achievement Room 🏆</h1>
          <p class="ar-shelf-sub">Play games, earn trophies and fill your shelves, ${esc(child.name)}!</p>
        </section>

        <div class="ar-summary">
          <span class="coin-purse">🏆 ${unlocked.length} of ${all.length} unlocked</span>
          <span class="coin-purse">⭐ ${st.stars} stars</span>
          <span class="coin-purse">🪙 ${st.coins} coins</span>
        </div>

        ${next ? `<div class="card ar-progress-card">
          <strong>Next up: ${esc(next.d.icon)} ${esc(next.d.name)}</strong>
          <p class="hint" style="margin:4px 0 0">${esc(criteriaText(next.d))}</p>
          <div class="ar-bar" role="progressbar" aria-label="Progress to ${esc(next.d.name)}"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="${next.p}"><div class="ar-bar-fill" style="width:${next.p}%"></div></div>
          <p class="hint" style="margin:6px 0 0;text-align:right">${next.p}%</p>
        </div>` : `<div class="card ar-progress-card" style="text-align:center"><strong>🎉 You unlocked everything! Amazing work!</strong></div>`}

        <h2 class="section-title">🏅 My trophies &amp; badges</h2>
        ${all.length ? `<div class="ar-grid">
          ${all.map((d, i) => {
            const has = !!earnedMap[d.id];
            return `<button class="card ar-item ${has ? "unlocked" : "locked"}" style="animation-delay:${i * 0.05}s"
              data-ach="${esc(d.id)}" aria-label="${esc(d.name)}${has ? ", unlocked" : ", locked. " + esc(criteriaText(d))}">
              <span class="ar-shine" aria-hidden="true"></span>
              ${has ? "" : `<span class="ar-lock" aria-hidden="true">🔒</span>`}
              <span class="ar-ic" aria-hidden="true">${esc(d.icon || "🏅")}</span>
              <strong>${esc(d.name)}</strong>
              <span class="ar-type">${esc(d.type)} · ${d.points} pts</span>
              <span class="ar-hint">${has ? "Earned " + MiniUI.fmtDate(earnedMap[d.id].at) : esc(criteriaText(d))}</span>
            </button>`;
          }).join("")}
        </div>` : MiniDash.emptyState("🏅", "No achievements yet — play a game to earn your first trophy!")}

        ${unlocked.some(d => d.type === "certificate") ? `<h2 class="section-title">📜 My certificates</h2>
          <div class="ar-grid">
            ${unlocked.filter(d => d.type === "certificate").map(d => `
              <div class="card" style="text-align:center">
                <div class="ar-cert-preview">
                  <div class="big" aria-hidden="true">${esc(d.icon || "📜")}</div>
                  <h3 style="margin:6px 0 2px">${esc(d.name)}</h3>
                  <p class="hint">Awarded to ${esc(child.name)} · ${MiniUI.fmtDate(earnedMap[d.id].at)}</p>
                </div>
                <div class="ar-cert-actions">
                  <button class="btn btn-sky btn-sm" data-cert-dl="${esc(d.id)}">⬇️ Download</button>
                  <button class="btn btn-mint btn-sm" data-cert-print="${esc(d.id)}">🖨️ Print</button>
                </div>
              </div>`).join("")}
          </div>` : ""}

        <h2 class="section-title">🕘 Achievement history</h2>
        ${earned.length ? `<div class="card"><ul class="ar-timeline">
          ${earned.slice().sort((a, b) => b.at - a.at).map(e => {
            const d = all.find(x => x.id === e.defId) || { icon: "🏅", name: "Achievement", desc: "" };
            return `<li><span class="ar-tl-icon" aria-hidden="true">${esc(d.icon || "🏅")}</span>
              <div><strong>${esc(d.name)}</strong><p class="hint" style="margin:2px 0 0">${esc(d.desc || "")}</p>
              <span class="when">${MiniUI.fmtDate(e.at)}</span></div></li>`;
          }).join("")}
        </ul></div>` : MiniDash.emptyState("🕘", "Your unlocked achievements will appear here with dates. Play a game to begin!")}

        <div style="text-align:center;margin:20px 0">
          <a class="btn btn-sky" href="#/games" data-go="#/games">🎮 Play to earn more</a>
        </div>
      </div>
      ${window.MiniGames ? window.MiniGames.bottomNav("#/achievements") : ""}`;

    el.querySelectorAll("[data-ach]").forEach(b => b.onclick = () => {
      const d = all.find(x => x.id === b.getAttribute("data-ach"));
      if (d) openDetail(d, earnedMap[d.id] || null, child.name);
    });
    el.querySelectorAll("[data-cert-dl]").forEach(b => b.onclick = () => {
      const d = defs().find(x => x.id === b.getAttribute("data-cert-dl"));
      if (d) downloadCertificate(d, child.name, MiniUI.fmtDate((earnedMap[d.id] || {}).at || Date.now()));
    });
    el.querySelectorAll("[data-cert-print]").forEach(b => b.onclick = () => {
      const d = defs().find(x => x.id === b.getAttribute("data-cert-print"));
      if (d) printCertificate(d, child.name, MiniUI.fmtDate((earnedMap[d.id] || {}).at || Date.now()));
    });
  });

  // ---------- PARENT: read-only overview ----------
  R("parent/achievements", { perm: "parent" }, (el) => {
    MiniDash.layout(el, "parent", "#/parent/achievements", (main) => {
      const user = MiniAuth.currentUser();
      const kids = MiniDB.get().children.filter(c => c.parentId === user.id);
      const all = defs().filter(d => d.active !== false);
      main.innerHTML = MiniDash.pageHead("Achievements", "A read-only view of what each child has earned") + `<div id="pbody"></div>`;
      const b = main.querySelector("#pbody");
      if (!kids.length) { b.innerHTML = MiniDash.emptyState("👧", "Add a child profile first."); return; }
      b.innerHTML = kids.map(c => {
        const st = statsFor(c.id);
        const earned = earnedFor(c.id);
        const map = {}; earned.forEach(e => { map[e.defId] = e; });
        const unlocked = all.filter(d => map[d.id]);
        const gameNames = unlocked.map(d => {
          const g = d.criteria && d.criteria.game;
          return g ? ((MiniDB.get().games || []).find(x => x.id === g) || {}).name : null;
        }).filter(Boolean);
        return `<div class="card" style="margin-bottom:16px">
          <div class="switch-row"><strong>${esc(c.avatar || "🦊")} ${esc(c.name)}</strong>
            <span class="badge">${unlocked.length} of ${all.length} unlocked · ${unlocked.reduce((a, d) => a + (d.points || 0), 0)} pts</span></div>
          <div class="ar-mini-grid" style="margin:12px 0" aria-label="Badges for ${esc(c.name)}">
            ${all.map(d => `<span class="ar-mini ${map[d.id] ? "" : "locked"}" title="${esc(d.name)}${map[d.id] ? "" : " (locked)"}"
              role="img" aria-label="${esc(d.name)}${map[d.id] ? " unlocked" : " locked"}">${esc(d.icon || "🏅")}</span>`).join("")}
          </div>
          ${gameNames.length ? `<p class="hint">Games that earned badges: ${esc(gameNames.join(", "))}</p>` : `<p class="hint">No game-based badges earned yet.</p>`}
          <h3 style="margin:12px 0 6px">History</h3>
          ${earned.length ? MiniDash.table([
            { label: "When", render: e => MiniUI.fmtDate(e.at) },
            { label: "Achievement", render: e => { const d = all.find(x => x.id === e.defId) || { icon: "🏅", name: e.defId, type: "" }; return esc(d.icon + " " + d.name + " (" + d.type + ")"); } }
          ], earned.slice().sort((a, x) => x.at - a.at), "Nothing yet.") : `<p class="hint">No achievements earned yet — encourage ${esc(c.name)} to play a game!</p>`}
        </div>`;
      }).join("");
    });
  });

  // ---------- SUPER ADMIN: achievement management ----------
  if (window.MiniMaster) {
    if (!MiniMaster.TABS.some(t => t[0] === "#/master/achievements")) {
      MiniMaster.TABS.push(["#/master/achievements", "🏆 Achievements"]);
    }
    MiniMaster.page("master/achievements", "Achievement management", "Create, edit and assign trophies, badges and certificates", (b) => {
      const db = MiniDB.get();
      const q = (window.__mAchQ || "").toLowerCase();
      const typeF = window.__mAchType || "all";
      const list = defs().filter(d =>
        (!q || d.name.toLowerCase().includes(q) || (d.desc || "").toLowerCase().includes(q)) &&
        (typeF === "all" || d.type === typeF));

      b.innerHTML = `
        <div class="stats-grid" style="margin-bottom:16px">
          ${MiniDash.statCard("Definitions", defs().length, "🏆", "#9fd8f5")}
          ${MiniDash.statCard("Active", defs().filter(d => d.active !== false).length, "✅", "#b5ecd6")}
          ${MiniDash.statCard("Total unlocks", (db.achEarned || []).length, "🎉", "#ffec9e")}
          ${MiniDash.statCard("Certificates", defs().filter(d => d.type === "certificate").length, "📜", "#ffd7bf")}
        </div>
        <div class="toolbar">
          <input class="input" id="ma-q" placeholder="Search achievements…" value="${esc(window.__mAchQ || "")}" aria-label="Search achievements">
          <select class="input" id="ma-t" style="max-width:180px" aria-label="Filter by type">
            <option value="all">All types</option>
            ${["trophy", "badge", "certificate"].map(t => `<option value="${t}" ${typeF === t ? "selected" : ""}>${t}</option>`).join("")}
          </select>
          <button class="btn btn-mint" id="ma-add">➕ Add achievement</button>
        </div>
        ${MiniDash.table([
          { label: "Achievement", render: d => `<div style="display:flex;align-items:center;gap:10px"><span style="font-size:26px">${esc(d.icon || "🏅")}</span><div><strong>${esc(d.name)}</strong><div class="hint">${esc(d.desc || "")}</div></div></div>` },
          { label: "Type", render: d => `<span class="badge badge-info">${esc(d.type)}</span>` },
          { label: "Criteria", render: d => esc(criteriaText(d)) },
          { label: "Points", render: d => esc(String(d.points)) },
          { label: "Unlocks", render: d => esc(String((db.achEarned || []).filter(e => e.defId === d.id).length)) },
          { label: "Status", render: d => d.active !== false ? `<span class="st-badge st-active">active</span>` : `<span class="st-badge st-inactive">inactive</span>` },
          { label: "Actions", render: d => `<div class="row-actions">
            <button class="adm-act" data-ma-edit="${esc(d.id)}" title="Edit" aria-label="Edit ${esc(d.name)}">✏️</button>
            <button class="adm-act" data-ma-toggle="${esc(d.id)}" title="${d.active !== false ? "Deactivate" : "Activate"}" aria-label="Toggle ${esc(d.name)}">${d.active !== false ? "⏸️" : "🔛"}</button>
            <button class="adm-act" data-ma-del="${esc(d.id)}" title="Delete" aria-label="Delete ${esc(d.name)}">🗑️</button>
          </div>` }
        ], list, "No achievements match your search.")}
        <p class="hint" style="margin-top:10px">Achievements are granted automatically when a child meets the criteria. Deactivated ones stop awarding but keep already-earned records.</p>`;

      b.querySelector("#ma-q").addEventListener("input", e => { window.__mAchQ = e.target.value; MiniRouter.render(); });
      b.querySelector("#ma-t").addEventListener("change", e => { window.__mAchType = e.target.value; MiniRouter.render(); });

      function modal(def) {
        const isNew = !def;
        def = def || { name: "", desc: "", icon: "🏅", type: "badge", criteria: { kind: "plays", game: "", value: 1 }, points: 10, active: true };
        const games = db.games || [];
        MiniUI.modal(isNew ? "Add achievement" : "Edit achievement", `
          <div class="field"><label for="ad-n">Name</label><input class="input" id="ad-n" value="${esc(def.name)}" required></div>
          <div class="field"><label for="ad-d">Description (shown to children)</label><textarea class="input" id="ad-d">${esc(def.desc || "")}</textarea></div>
          <div class="field"><label for="ad-i">Icon emoji</label><input class="input" id="ad-i" value="${esc(def.icon || "🏅")}" maxlength="4"></div>
          <div class="field"><label for="ad-t">Type</label><select class="input" id="ad-t">
            ${["trophy", "badge", "certificate"].map(t => `<option value="${t}" ${def.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="field"><label for="ad-k">Criteria</label><select class="input" id="ad-k">
            ${[["plays", "Play a game N times"], ["score", "Reach a score in a game"], ["sessions", "Finish N game sessions"],
               ["coins", "Collect N coins"], ["stars", "Collect N stars"], ["drawings", "Save N drawings"], ["variety", "Play N different games"]]
              .map(([k, l]) => `<option value="${k}" ${def.criteria.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="field"><label for="ad-g">Game (for "plays" / "score" criteria)</label><select class="input" id="ad-g">
            <option value="">Any game</option>
            ${games.map(g => `<option value="${esc(g.id)}" ${def.criteria.game === g.id ? "selected" : ""}>${esc(g.icon + " " + g.name)}</option>`).join("")}</select></div>
          <div class="field"><label for="ad-v">Target value</label><input class="input" id="ad-v" type="number" min="1" value="${def.criteria.value || 1}"></div>
          <div class="field"><label for="ad-p">Points</label><input class="input" id="ad-p" type="number" min="1" value="${def.points || 10}"></div>
          <label class="perm-item"><input type="checkbox" id="ad-a" ${def.active !== false ? "checked" : ""}> Active (awards unlocked)</label>`,
          [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Save achievement", value: true, cls: "btn-mint" }]).then(save => {
            if (!save) return;
            const name = document.getElementById("ad-n").value.trim();
            if (!name) return MiniUI.toast("Name cannot be empty.", "error");
            const value = Number(document.getElementById("ad-v").value);
            if (!(value >= 1)) return MiniUI.toast("Target value must be at least 1.", "error");
            const points = Number(document.getElementById("ad-p").value);
            if (!(points >= 1)) return MiniUI.toast("Points must be at least 1.", "error");
            const vals = {
              name, desc: document.getElementById("ad-d").value.trim(),
              icon: document.getElementById("ad-i").value || "🏅",
              type: document.getElementById("ad-t").value,
              criteria: { kind: document.getElementById("ad-k").value, game: document.getElementById("ad-g").value, value },
              points, active: document.getElementById("ad-a").checked
            };
            if (isNew) {
              db.achDefs.push(Object.assign({ id: MiniDB.uid("ad") }, vals));
              MiniMaster.logChange("achievement_created", name);
            } else {
              MiniMaster.logChange("achievement_edited", (def.name + " → " + name));
              Object.assign(def, vals);
            }
            MiniDB.save();
            MiniUI.toast("Achievement saved ✅");
            MiniRouter.render();
          });
      }

      b.querySelector("#ma-add").onclick = () => modal(null);
      b.querySelectorAll("[data-ma-edit]").forEach(x => x.onclick = () => modal(defs().find(d => d.id === x.getAttribute("data-ma-edit"))));
      b.querySelectorAll("[data-ma-toggle]").forEach(x => x.onclick = () => {
        const d = defs().find(y => y.id === x.getAttribute("data-ma-toggle"));
        if (!d) return;
        d.active = d.active === false;
        MiniMaster.logChange("achievement_" + (d.active ? "activated" : "deactivated"), d.name);
        MiniDB.save();
        MiniUI.toast("Achievement " + (d.active ? "activated" : "deactivated") + " ✅");
        MiniRouter.render();
      });
      b.querySelectorAll("[data-ma-del]").forEach(x => x.onclick = async () => {
        const d = defs().find(y => y.id === x.getAttribute("data-ma-del"));
        if (!d) return;
        const ok = await MiniUI.confirmDialog("Permanently delete \"" + d.name + "\"? Earned records stay in children's histories.");
        if (!ok) return;
        db.achDefs = db.achDefs.filter(y => y.id !== d.id);
        MiniMaster.logChange("achievement_deleted", d.name);
        MiniDB.save();
        MiniUI.toast("Achievement deleted 🗑️");
        MiniRouter.render();
      });
    });
  }
})();