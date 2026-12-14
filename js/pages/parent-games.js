/* Parent gaming controls: daily game-time limits, educational-only mode, age rating,
   game approve/block, and the family gaming history.
   Registered here (not in parent.js) so the existing parent pages stay untouched. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  function page(route, title, subtitle, render) {
    R(route, { perm: "parent" }, (el) => {
      MiniDash.layout(el, "parent", "#/" + route, (main) => {
        main.innerHTML = MiniDash.pageHead(title, subtitle) + `<div id="pbody"></div>`;
        render(main.querySelector("#pbody"), MiniAuth.currentUser());
      });
    });
  }

  function myChildren(user) {
    return MiniDB.get().children.filter(c => c.parentId === user.id);
  }

  // Minutes of game time a child has used today (from real saved sessions).
  function usedToday(childId) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return Math.round((MiniDB.get().gameSessions || [])
      .filter(s => s.childId === childId && s.at >= start.getTime())
      .reduce((a, s) => a + (s.dur || 0), 0) / 60);
  }

  // ---------- GAMES & LIMITS ----------
  page("parent/gaming", "Games & limits", "Set gaming time, educational mode and which games your children can play", (b, user) => {
    const db = MiniDB.get();
    const kids = myChildren(user);
    const games = db.games || MiniDB.GAMES;
    const blocked = db.blockedGames || [];

    b.innerHTML = `
      <h2 class="section-title">⏱️ Daily gaming limits</h2>
      ${kids.length ? kids.map(c => {
        const used = usedToday(c.id);
        const left = Math.max(0, (c.gameLimit || 45) - used);
        return `<div class="card" style="margin-bottom:12px">
          <div class="switch-row"><strong>${esc(c.avatar || "🦊")} ${esc(c.name)}</strong>
            <span class="gz-timechip ${left <= 5 ? "low" : ""}">⏱️ ${left} of ${c.gameLimit || 45} min left today</span></div>
          <div class="field" style="margin-top:12px"><label for="gl-${c.id}">Daily game limit (minutes): <strong id="glv-${c.id}">${c.gameLimit || 45}</strong></label>
            <input type="range" id="gl-${c.id}" min="0" max="120" step="5" value="${c.gameLimit || 45}"></div>
          <label class="perm-item" style="display:flex"><input type="checkbox" id="edu-${c.id}" ${c.eduOnly ? "checked" : ""}> Educational-only mode (only 📚 Educational and 🧠 Brain games)</label>
          <div class="field" style="margin-top:10px"><label for="gma-${c.id}">Maximum game age rating</label>
            <select class="input" id="gma-${c.id}" style="max-width:160px">
              ${[3, 4, 5, 6, 8, 10, 12].map(a => `<option value="${a}" ${a === (c.gameMaxAge || 12) ? "selected" : ""}>${a}+</option>`).join("")}
            </select></div>
          <button class="btn btn-sm btn-sky" data-gsave="${c.id}">Save gaming settings</button>
        </div>`;
      }).join("") : MiniDash.emptyState("👧", "Add a child profile first.")}

      <h2 class="section-title">🎮 Approve or block games</h2>
      <p class="hint" style="margin-bottom:10px">Blocked games are hidden from all of your children with a clear explanation on the game screen.</p>
      ${MiniDash.table([
        { label: "Game", render: g => `<div style="display:flex;align-items:center;gap:10px"><span style="font-size:24px">${esc(g.icon || "🎮")}</span><div><strong>${esc(g.name)}</strong><div class="hint">${esc(g.desc || "")}</div></div></div>` },
        { label: "Category", render: g => esc(MiniDB.gameCat(g.cat).icon + " " + MiniDB.gameCat(g.cat).name) },
        { label: "Age", render: g => (g.age || 3) + "+" },
        { label: "Status", render: g => blocked.includes(g.id) ? `<span class="badge badge-bad">blocked</span>` : `<span class="badge">allowed</span>` },
        { label: "Action", render: g => blocked.includes(g.id)
          ? `<button class="btn btn-sm btn-mint" data-gallow="${esc(g.id)}">Allow</button>`
          : `<button class="btn btn-sm btn-danger" data-gblock="${esc(g.id)}">Block</button>` }
      ], games, "No games available.")}
      <p class="hint" style="margin-top:10px">When a child reaches the daily limit, gameplay stops automatically with a friendly "Time's up" screen until the next day.</p>`;

    // Live slider label.
    kids.forEach(c => {
      const slider = b.querySelector("#gl-" + c.id);
      if (slider) slider.oninput = () => { b.querySelector("#glv-" + c.id).textContent = slider.value; };
    });

    b.querySelectorAll("[data-gsave]").forEach(btn => btn.onclick = () => {
      const id = btn.getAttribute("data-gsave");
      const kid = db.children.find(c => c.id === id);
      if (!kid) return;
      kid.gameLimit = Number(b.querySelector("#gl-" + id).value);
      kid.eduOnly = b.querySelector("#edu-" + id).checked;
      kid.gameMaxAge = Number(b.querySelector("#gma-" + id).value);
      MiniDB.audit("game_limits_updated", kid.name + ": limit " + kid.gameLimit + " min, edu-only " + (kid.eduOnly ? "on" : "off") + ", max age " + kid.gameMaxAge);
      MiniDB.save();
      MiniUI.toast("Gaming settings saved for " + kid.name + " ✅");
      MiniRouter.render();
    });

    b.querySelectorAll("[data-gblock]").forEach(x => x.onclick = async () => {
      const g = games.find(y => y.id === x.getAttribute("data-gblock"));
      const ok = await MiniUI.confirmDialog("Block " + ((g && g.name) || "this game") + " for your children?");
      if (!ok) return;
      db.blockedGames = db.blockedGames || [];
      if (!db.blockedGames.includes(g.id)) db.blockedGames.push(g.id);
      MiniDB.audit("game_blocked", g.name);
      MiniDB.save();
      MiniUI.toast("Game blocked ⛔");
      MiniRouter.render();
    });
    b.querySelectorAll("[data-gallow]").forEach(x => x.onclick = () => {
      const g = games.find(y => y.id === x.getAttribute("data-gallow"));
      db.blockedGames = (db.blockedGames || []).filter(id => id !== g.id);
      MiniDB.audit("game_allowed", g.name);
      MiniDB.save();
      MiniUI.toast("Game allowed ✅");
      MiniRouter.render();
    });
  });

  // ---------- GAMING HISTORY ----------
  page("parent/game-history", "Gaming history", "Every game session: game, child, duration and score", (b, user) => {
    const db = MiniDB.get();
    const kids = myChildren(user);
    const sessions = (db.gameSessions || []).filter(s => kids.some(k => k.id === s.childId)).slice(0, 80);
    const gameOf = id => (db.games || []).find(g => g.id === id) || { name: id, icon: "🎮" };
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:16px">
        ${MiniDash.statCard("Sessions (recent)", sessions.length, "🕹️", "#9fd8f5")}
        ${MiniDash.statCard("Total minutes", Math.round(sessions.reduce((a, s) => a + (s.dur || 0), 0) / 60), "⏱️", "#b5ecd6")}
        ${MiniDash.statCard("Best score", sessions.length ? Math.max(...sessions.map(s => s.score || 0)) : 0, "🏆", "#ffec9e")}
      </div>
      ${MiniDash.table([
        { label: "When", render: s => MiniUI.fmtDate(s.at) },
        { label: "Child", render: s => { const k = kids.find(x => x.id === s.childId); return esc(k ? k.avatar + " " + k.name : "Child"); } },
        { label: "Game", render: s => esc(gameOf(s.gameId).icon + " " + gameOf(s.gameId).name) },
        { label: "Duration", render: s => (s.dur || 0) + " min" },
        { label: "Score", render: s => esc(String(s.score || 0)) }
      ], sessions, "No game sessions yet. When your children play, sessions appear here.")}`;
  });
})();