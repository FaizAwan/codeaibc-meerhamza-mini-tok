/* Super Admin game management: CRUD for games and categories, publish/enable toggles,
   thumbnail URL with validation, and game analytics from real play sessions. */
(function () {
  const M = window.MiniMaster;
  const esc = MiniUI.esc;

  M.page("master/games", "Game management", "Add, edit, publish or remove games, manage categories and view game analytics", (b) => {
    const db = MiniDB.get();
    const games = db.games || [];
    const cats = db.gameCats || [];
    const sessions = db.gameSessions || [];
    const playsOf = id => sessions.filter(s => s.gameId === id).length;

    const totalPlays = sessions.length;
    const avgDur = totalPlays ? Math.round(sessions.reduce((a, s) => a + (s.dur || 0), 0) / totalPlays) : 0;

    b.innerHTML = `
      ${M.tabsHtml("#/master/games")}
      <div class="stats-grid" style="margin-bottom:18px">
        ${MiniDash.statCard("Games", games.length, "🎮", "#9fd8f5")}
        ${MiniDash.statCard("Published", games.filter(g => g.status === "published").length, "🌟", "#b5ecd6")}
        ${MiniDash.statCard("Total plays", totalPlays, "🕹️", "#ffec9e")}
        ${MiniDash.statCard("Avg. session", avgDur + " min", "⏱️", "#ffd7bf")}
      </div>

      <div class="toolbar">
        <button class="btn btn-mint" id="mg-add">➕ Add game</button>
        <button class="btn btn-sky" id="mg-cat-add">📂 Add category</button>
      </div>
      <div class="table-wrap"><table class="adm-sticky" aria-label="All games">
        <thead><tr><th>Game</th><th>Category</th><th>Age</th><th>Plays</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${games.map(g => `<tr>
          <td><div style="display:flex;align-items:center;gap:10px">
            ${g.thumbImg ? `<img src="${esc(g.thumbImg)}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover" onerror="this.remove()">` : `<span style="font-size:24px">${esc(g.icon || "🎮")}</span>`}
            <div><strong>${esc(g.name)}</strong><div class="hint">${esc(g.id)}${g.playable ? " · playable" : ""}</div></div></div></td>
          <td>${esc(MiniDB.gameCat(g.cat).icon + " " + MiniDB.gameCat(g.cat).name)}</td>
          <td>${g.age || 3}+</td>
          <td>${playsOf(g.id)}</td>
          <td>${MiniUI.statusBadge(g.status)} ${g.enabled === false ? `<span class="badge badge-bad">disabled</span>` : ""}</td>
          <td><div class="row-actions">
            <button class="adm-act" data-mgedit="${esc(g.id)}" title="Edit game" aria-label="Edit ${esc(g.name)}">✏️</button>
            <button class="adm-act" data-mgpub="${esc(g.id)}" title="${g.status === "published" ? "Unpublish" : "Publish"}" aria-label="Toggle publish ${esc(g.name)}">${g.status === "published" ? "⬇️" : "✅"}</button>
            <button class="adm-act" data-mgen="${esc(g.id)}" title="${g.enabled === false ? "Enable" : "Disable"}" aria-label="Toggle enabled ${esc(g.name)}">${g.enabled === false ? "🔛" : "⏸️"}</button>
            <button class="adm-act" data-mgdel="${esc(g.id)}" title="Delete game" aria-label="Delete ${esc(g.name)}">🗑️</button>
          </div></td></tr>`).join("")}</tbody>
      </table></div>

      <h2 class="section-title">📂 Categories</h2>
      ${MiniDash.table([
        { label: "Category", render: c => esc(c.icon + " " + c.name) },
        { label: "Games", render: c => esc(String(games.filter(g => g.cat === c.id).length)) },
        { label: "Reorder", render: c => {
          const i = cats.indexOf(c);
          return `<div class="row-actions">
            <button class="adm-act" data-cup="${esc(c.id)}" aria-label="Move ${esc(c.name)} up" ${i <= 0 ? "disabled" : ""}>▲</button>
            <button class="adm-act" data-cdown="${esc(c.id)}" aria-label="Move ${esc(c.name)} down" ${i >= cats.length - 1 ? "disabled" : ""}>▼</button>
            <button class="adm-act" data-cedit="${esc(c.id)}" aria-label="Rename ${esc(c.name)}">✏️</button>
          </div>`;
        } }
      ], cats, "No categories.")}

      <h2 class="section-title">📈 Game analytics (real play sessions)</h2>
      <div class="two-col">
        <div class="chart-card"><h3 style="margin-top:0">Plays per game</h3><canvas id="mg-plays" tabindex="0" aria-label="Plays per game chart"></canvas></div>
        <div class="chart-card"><h3 style="margin-top:0">Most active players</h3><canvas id="mg-players" tabindex="0" aria-label="Most active players chart"></canvas></div>
      </div>`;

    // Charts from real data only.
    const played = games.map(g => ({ g, n: playsOf(g.id) })).filter(x => x.n > 0).sort((a, x) => x.n - a.n).slice(0, 8);
    MiniCharts.bar("mg-plays", played.map(x => x.g.name), played.map(x => x.n), "Plays");
    const byChild = {};
    sessions.forEach(s => { byChild[s.childId] = (byChild[s.childId] || 0) + 1; });
    const kids = Object.entries(byChild).map(([id, n]) => {
      const c = (db.children || []).find(k => k.id === id);
      return { name: c ? c.name : id, n };
    }).sort((a, x) => x.n - a.n).slice(0, 6);
    MiniCharts.bar("mg-players", kids.map(k => k.name), kids.map(k => k.n), "Sessions");

    // ---------- Add / edit game ----------
    function gameModal(g) {
      const isNew = !g;
      g = g || { name: "", desc: "", cat: (cats[0] || {}).id || "educational", age: 3, icon: "🎮", thumbImg: "", playable: false, status: "published", enabled: true };
      MiniUI.modal(isNew ? "Add game" : "Edit game", `
        <div class="field"><label for="mg-n">Game name</label><input class="input" id="mg-n" value="${esc(g.name)}" required></div>
        <div class="field"><label for="mg-d">Short description</label><textarea class="input" id="mg-d">${esc(g.desc || "")}</textarea></div>
        <div class="field"><label for="mg-c">Category</label><select class="input" id="mg-c">${cats.map(c => `<option value="${esc(c.id)}" ${g.cat === c.id ? "selected" : ""}>${esc(c.icon + " " + c.name)}</option>`).join("")}</select></div>
        <div class="field"><label for="mg-a">Age rating (2–12)</label><input class="input" id="mg-a" type="number" min="2" max="12" value="${g.age || 3}"></div>
        <div class="field"><label for="mg-i">Icon emoji</label><input class="input" id="mg-i" value="${esc(g.icon || "🎮")}" maxlength="4"></div>
        <div class="field"><label for="mg-t">Thumbnail image URL (optional)</label><input class="input" id="mg-t" type="url" value="${esc(g.thumbImg || "")}" placeholder="https://…"></div>
        <label class="perm-item"><input type="checkbox" id="mg-p" ${g.playable ? "checked" : ""}> Playable (only tick when a game engine exists: abc, memory, jigsaw, drawpad, mathc)</label>
        <div class="field" style="margin-top:10px"><label for="mg-s">Status</label><select class="input" id="mg-s">
          <option value="published" ${g.status === "published" ? "selected" : ""}>Published</option>
          <option value="draft" ${g.status === "draft" ? "selected" : ""}>Draft (hidden)</option></select></div>
        <label class="perm-item"><input type="checkbox" id="mg-e" ${g.enabled !== false ? "checked" : ""}> Enabled</label>`,
        [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Save game", value: true, cls: "btn-mint" }]).then(save => {
          if (!save) return;
          const name = document.getElementById("mg-n").value.trim();
          if (!name) return MiniUI.toast("Game name cannot be empty.", "error");
          const age = Number(document.getElementById("mg-a").value);
          if (!(age >= 2 && age <= 12)) return MiniUI.toast("Age rating must be between 2 and 12.", "error");
          const thumb = document.getElementById("mg-t").value.trim();
          if (thumb && !/^https?:\/\//i.test(thumb)) return MiniUI.toast("Thumbnail must be a valid http(s) URL.", "error");
          const vals = {
            name, desc: document.getElementById("mg-d").value.trim(),
            cat: document.getElementById("mg-c").value, age,
            icon: document.getElementById("mg-i").value || "🎮", thumbImg: thumb,
            playable: document.getElementById("mg-p").checked,
            status: document.getElementById("mg-s").value,
            enabled: document.getElementById("mg-e").checked
          };
          if (isNew) {
            db.games.push(Object.assign({ id: MiniDB.uid("g") }, vals));
            M.logChange("game_created", name);
          } else {
            const before = { name: g.name, status: g.status, enabled: g.enabled };
            Object.assign(g, vals);
            M.logChange("game_edited", before.name + " → " + name);
          }
          MiniDB.save();
          MiniUI.toast("Game saved ✅");
          MiniRouter.render();
        });
    }
    b.querySelector("#mg-add").onclick = () => gameModal(null);
    b.querySelectorAll("[data-mgedit]").forEach(x => x.onclick = () => gameModal(games.find(g => g.id === x.getAttribute("data-mgedit"))));

    // ---------- Publish / enable / delete ----------
    b.querySelectorAll("[data-mgpub]").forEach(x => x.onclick = async () => {
      const g = games.find(y => y.id === x.getAttribute("data-mgpub"));
      const to = g.status === "published" ? "draft" : "published";
      const ok = await MiniUI.confirmDialog(`Set "${g.name}" to ${to}?`);
      if (!ok) return;
      M.logChange("game_status", `${g.name}: ${g.status} → ${to}`);
      g.status = to;
      MiniDB.save();
      MiniUI.toast("Game " + to + " ✅");
      MiniRouter.render();
    });
    b.querySelectorAll("[data-mgen]").forEach(x => x.onclick = async () => {
      const g = games.find(y => y.id === x.getAttribute("data-mgen"));
      const ok = await MiniUI.confirmDialog(`${g.enabled === false ? "Enable" : "Disable"} "${g.name}"?${g.enabled === false ? "" : " Children will see a paused message."}`);
      if (!ok) return;
      g.enabled = g.enabled === false;
      M.logChange("game_" + (g.enabled ? "enabled" : "disabled"), g.name);
      MiniDB.save();
      MiniUI.toast("Game " + (g.enabled ? "enabled" : "disabled") + " ✅");
      MiniRouter.render();
    });
    b.querySelectorAll("[data-mgdel]").forEach(x => x.onclick = async () => {
      const g = games.find(y => y.id === x.getAttribute("data-mgdel"));
      const ok = await MiniUI.confirmDialog(`Permanently delete "${g.name}"? This cannot be undone.`);
      if (!ok) return;
      db.games = db.games.filter(y => y.id !== g.id);
      M.logChange("game_deleted", g.name);
      MiniDB.save();
      MiniUI.toast("Game deleted 🗑️");
      MiniRouter.render();
    });

    // ---------- Categories: add, rename, reorder ----------
    b.querySelector("#mg-cat-add").onclick = () => {
      MiniUI.modal("Add category", `
        <div class="field"><label for="mc-n">Category name</label><input class="input" id="mc-n" required></div>
        <div class="field"><label for="mc-i">Icon emoji</label><input class="input" id="mc-i" value="🎮" maxlength="4"></div>`,
        [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Add", value: true, cls: "btn-mint" }]).then(save => {
          if (!save) return;
          const name = document.getElementById("mc-n").value.trim();
          if (!name) return MiniUI.toast("Category name cannot be empty.", "error");
          db.gameCats.push({ id: MiniDB.uid("gc"), name, icon: document.getElementById("mc-i").value || "🎮" });
          M.logChange("game_category_created", name);
          MiniDB.save();
          MiniUI.toast("Category added ✅");
          MiniRouter.render();
        });
    };
    b.querySelectorAll("[data-cedit]").forEach(x => x.onclick = () => {
      const c = cats.find(y => y.id === x.getAttribute("data-cedit"));
      MiniUI.modal("Rename category", `<div class="field"><label for="mc-r">Name</label><input class="input" id="mc-r" value="${esc(c.name)}"></div>`,
        [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Save", value: true, cls: "btn-mint" }]).then(save => {
          if (!save) return;
          const name = document.getElementById("mc-r").value.trim();
          if (!name) return MiniUI.toast("Name cannot be empty.", "error");
          M.logChange("game_category_renamed", c.name + " → " + name);
          c.name = name;
          MiniDB.save();
          MiniUI.toast("Category saved ✅");
          MiniRouter.render();
        });
    });
    function moveCat(id, dir) {
      const i = cats.findIndex(c => c.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= cats.length) return;
      [cats[i], cats[j]] = [cats[j], cats[i]];
      M.logChange("game_category_reordered", cats[i].name + " moved");
      MiniDB.save();
      MiniRouter.render();
    }
    b.querySelectorAll("[data-cup]").forEach(x => x.onclick = () => moveCat(x.getAttribute("data-cup"), -1));
    b.querySelectorAll("[data-cdown]").forEach(x => x.onclick = () => moveCat(x.getAttribute("data-cdown"), 1));
  });
})();