/* Parent dashboard (#/parent/dashboard) with overview, children, screen time, approvals, comment moderation and settings.
   The overview now includes a read-only "Daily Learning Path" section (today's progress, stars,
   minutes and a 7-day history per child) computed from db.lpDays. No existing records are changed. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const P = "parent";

  function myChildren(user) {
    return MiniDB.get().children.filter(c => c.parentId === user.id);
  }

  function minutesWatched(userId) {
    return MiniDB.get().history.filter(h => h.userId === userId).length * 3;
  }

  // Sidebar highlight: the overview page is linked as #/parent in the sidebar.
  function activeLink(route) {
    return route === "parent/dashboard" ? "#/parent" : "#/" + route;
  }

  function page(route, title, subtitle, render) {
    R(route, { perm: P }, (el) => {
      MiniDash.layout(el, P, activeLink(route), (main) => {
        main.innerHTML = MiniDash.pageHead(title, subtitle) + `<div id="pbody"></div>`;
        render(main.querySelector("#pbody"), MiniAuth.currentUser());
      });
    });
  }

  // Best score per child across all games (higher is better for every game except memory).
  function bestGameScore(userId) {
    const rows = (MiniDB.get().gameScores || []).filter(s => s.userId === userId);
    if (!rows.length) return null;
    return rows.reduce((best, r) => (best === null || r.value > best ? r.value : best), null);
  }

  function coinsToday(childId) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return (MiniDB.get().coinLedger || [])
      .filter(c => c.userId === childId && c.at >= start.getTime())
      .reduce((a, c) => a + c.coins, 0);
  }

  page("parent/dashboard", "Parent overview", "Everything about your children at a glance", (b, user) => {
    const kids = myChildren(user);
    const totalMin = kids.reduce((a, c) => a + minutesWatched(c.id), 0);
    const db = MiniDB.get();
    const pending = db.videos.filter(v => v.status === "pending").length;
    const pendingComments = db.comments.filter(c => !c.approved && kids.some(k => k.id === c.userId)).length;
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:18px">
        ${MiniDash.statCard("Children", kids.length, "👧", "#ffd7bf")}
        ${MiniDash.statCard("Minutes today", totalMin, "⏱️", "#9fd8f5")}
        ${MiniDash.statCard("Blocked videos", db.blockedVideos.length, "⛔", "#ffb4b4")}
        ${MiniDash.statCard("Pending approvals", pending, "🔐", "#ffec9e")}
        ${MiniDash.statCard("Comments to review", pendingComments, "💬", "#c9b8f5")}
      </div>
      <div class="two-col">
        <div class="chart-card"><h3 style="margin-top:0">Daily screen time</h3><canvas id="pd-chart"></canvas></div>
        <div class="card"><h3 style="margin-top:0">Quick actions</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="btn btn-sky btn-sm" href="#/parent/children" data-go="#/parent/children">Child profiles</a>
            <a class="btn btn-mint btn-sm" href="#/parent/approval" data-go="#/parent/approval">Content approval</a>
            <a class="btn btn-yellow btn-sm" href="#/parent/screen-time" data-go="#/parent/screen-time">Screen time</a>
            <a class="btn btn-peach btn-sm" href="#/parent/comments" data-go="#/parent/comments">Review comments 💬</a>
          </div></div>
      </div>
      <h2 class="section-title">🧭 Daily Learning Path</h2>
      ${MiniDash.table([
        { label: "Child", render: c => `${esc(c.avatar || "🦊")} <strong>${esc(c.name)}</strong>` },
        { label: "Today's path", render: c => {
          const tk = window.MiniLearningPath ? MiniLearningPath.todayKey() : null;
          const rec = tk ? (db.lpDays || []).find(p => p.childId === c.id && p.date === tk) : null;
          if (!rec) return `<span class="hint">not started today</span>`;
          const done = rec.steps.filter(s => s.done).length;
          const stars = rec.steps.reduce((a, s) => a + (s.done ? s.stars : 0), 0);
          const pct = Math.round((done / rec.steps.length) * 100);
          return `<span class="lp-mini-bar" role="img" aria-label="${done} of ${rec.steps.length} steps done"><i style="width:${pct}%"></i></span> ${done}/${rec.steps.length} · ⭐ ${stars}${rec.done ? " 🏅" : ""}`;
        } },
        { label: "Learning time today", render: c => {
          const tk = window.MiniLearningPath ? MiniLearningPath.todayKey() : null;
          const rec = tk ? (db.lpDays || []).find(p => p.childId === c.id && p.date === tk) : null;
          if (!rec) return "—";
          const secs = rec.steps.reduce((a, s) => a + (s.done ? s.secs : 0), 0);
          return secs ? Math.floor(secs / 60) + " min " + (secs % 60) + "s" : "—";
        } },
        { label: "Streak", render: c => window.MiniLearningPath ? `🔥 ${MiniLearningPath.streak(c.id)} days` : "—" }
      ], kids, "No children to report on yet.")}
      <h3 style="margin:14px 0 8px">🕘 Last 7 days of learning</h3>
      ${(() => {
        const rows = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(); d.setDate(d.getDate() - i);
          const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
          kids.forEach(c => {
            const rec = (db.lpDays || []).find(p => p.childId === c.id && p.date === key);
            if (!rec) return;
            const done = rec.steps.filter(s => s.done).length;
            const secs = rec.steps.reduce((a, s) => a + (s.done ? s.secs : 0), 0);
            rows.push({ date: key, child: c, done, total: rec.steps.length, stars: rec.steps.reduce((a, s) => a + (s.done ? s.stars : 0), 0), secs, badge: rec.badge });
          });
        }
        return MiniDash.table([
          { label: "Date", render: r => esc(r.date) },
          { label: "Child", render: r => esc(r.child.name) },
          { label: "Steps", render: r => `${r.done}/${r.total}` },
          { label: "Stars", render: r => "⭐ " + r.stars },
          { label: "Time", render: r => r.secs ? Math.floor(r.secs / 60) + " min " + (r.secs % 60) + "s" : "—" },
          { label: "Badge", render: r => r.badge ? "🏅 Daily Path Champion" : "—" }
        ], rows, "No learning-path history yet. When your children use the Daily Path, it appears here.");
      })()}
      <h2 class="section-title">🎮 Game activity</h2>
      ${MiniDash.table([
        { label: "Child", render: c => `${esc(c.avatar || "🦊")} <strong>${esc(c.name)}</strong>` },
        { label: "Coins earned (total)", render: c => `🪙 ${c.coins || 0}` },
        { label: "Coins today (cap 50)", render: c => `🪙 ${coinsToday(c.id)}` },
        { label: "Best game score", render: c => { const s = bestGameScore(c.id); return s === null ? "—" : esc(String(s)); } }
      ], kids, "No children to report on yet.")}`;
    MiniCharts.bar("pd-chart", kids.map(c => c.name), kids.map(c => minutesWatched(c.id)), "Minutes");
  });

  page("parent/children", "Child profiles", "Add and manage your children, including their login", (b, user) => {
    const kids = myChildren(user);
    b.innerHTML = `
      <div class="card" style="margin-bottom:16px">
        <form id="add-child" class="toolbar">
          <input class="input" id="cn" placeholder="Child's name" required>
          <input class="input" id="ca" type="number" min="2" max="12" placeholder="Age" required style="max-width:120px">
          <select class="input" id="cav" style="max-width:120px"><option>🦊</option><option>🐻</option><option>🐰</option><option>🐼</option></select>
          <button class="btn btn-mint" type="submit">Add child</button>
        </form>
      </div>
      ${MiniDash.table([
        { label: "Child", render: c => `${esc(c.avatar || "🦊")} <strong>${esc(c.name)}</strong>` },
        { label: "Age", render: c => esc(c.age) },
        { label: "Daily limit", render: c => c.dailyLimit + " min" },
        { label: "Age limit", render: c => c.ageLimit + "+" },
        { label: "Coins", render: c => `🪙 ${c.coins || 0}` },
        { label: "Login", render: c => c.username
          ? `<span class="badge">@${esc(c.username)}</span>`
          : `<span class="badge badge-warn">no login yet</span>` },
        { label: "Status", render: c => c.active ? MiniUI.statusBadge("approved") : `<span class="badge badge-bad">paused</span>` },
        { label: "Actions", render: c => `<button class="btn btn-sm btn-sky" data-login="${esc(c.id)}">🔑 Set login</button>` }
      ], kids, "No child profiles yet. Add one above.")}
      <p class="hint" style="margin-top:10px">🔑 Set a username and a 4-digit PIN so your child can use the Child Login page (#/child/login) on their own device.</p>`;

    b.querySelector("#add-child").addEventListener("submit", e => {
      e.preventDefault();
      const db = MiniDB.get();
      db.children.push({ id: MiniDB.uid("c"), parentId: user.id, name: b.querySelector("#cn").value.trim(), age: Number(b.querySelector("#ca").value), avatar: b.querySelector("#cav").value, dailyLimit: 60, ageLimit: 6, active: true, coins: 0, username: "", pin: "" });
      MiniDB.save();
      MiniUI.toast("Child profile added 🎉");
      MiniRouter.render();
    });

    // Set / reset the child's username and PIN (used by the Child Login page).
    b.querySelectorAll("[data-login]").forEach(x => x.onclick = () => {
      const kid = MiniDB.get().children.find(c => c.id === x.getAttribute("data-login"));
      if (!kid) return;
      MiniUI.modal("Child login for " + kid.name, `
        <div class="field"><label for="cl-u">Username (letters and numbers, no spaces)</label>
          <input class="input" id="cl-u" value="${esc(kid.username || "")}" autocapitalize="off" spellcheck="false" placeholder="e.g. lily_star"></div>
        <div class="field"><label for="cl-p">Secret PIN (4 digits)</label>
          <input class="input" id="cl-p" inputmode="numeric" maxlength="4" value="${esc(kid.pin || "")}" placeholder="••••"></div>
        <p class="hint">Your child logs in with this username and PIN on the Child Login page. Keep the PIN secret from other children.</p>`,
        [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Save login", value: true, cls: "btn-mint" }]).then(save => {
          if (!save) return;
          const username = document.getElementById("cl-u").value.trim().toLowerCase().replace(/\s+/g, "_");
          const pin = document.getElementById("cl-p").value.trim();
          if (username && !/^[a-z0-9_]{3,20}$/.test(username)) return MiniUI.toast("Username must be 3–20 letters, numbers or underscores.", "error");
          if (pin && !/^\d{4}$/.test(pin)) return MiniUI.toast("PIN must be exactly 4 digits.", "error");
          const db = MiniDB.get();
          if (username && db.children.some(c => c.id !== kid.id && c.username && c.username.toLowerCase() === username)) {
            return MiniUI.toast("That username is already used by another child profile.", "error");
          }
          kid.username = username;
          kid.pin = pin;
          MiniDB.audit("child_login_updated", kid.name + (username ? " (@" + username + ")" : " (login removed)"), user.id);
          MiniDB.save();
          MiniUI.toast("Child login saved 🔑");
          MiniRouter.render();
        });
    });
  });

  page("parent/screen-time", "Screen time", "Set limits and check daily and weekly usage", (b, user) => {
    const kids = myChildren(user);
    b.innerHTML = `
      <div class="two-col" style="margin-bottom:16px">
        <div class="chart-card"><h3 style="margin-top:0">Daily (7 days)</h3><canvas id="st-day"></canvas></div>
        <div class="chart-card"><h3 style="margin-top:0">Weekly (4 weeks)</h3><canvas id="st-week"></canvas></div>
      </div>
      <h3>Viewing limits</h3>
      ${kids.length ? kids.map(c => `<div class="card" style="margin-bottom:12px">
        <div class="switch-row"><strong>${esc(c.name)}</strong><span class="hint">${minutesWatched(c.id)} min today</span></div>
        <div class="field" style="margin-top:12px"><label for="lim-${c.id}">Daily limit (minutes): <strong id="lv-${c.id}">${c.dailyLimit}</strong></label>
        <input type="range" id="lim-${c.id}" min="15" max="180" step="15" value="${c.dailyLimit}"></div>
        <div class="field"><label for="age-${c.id}">Age suitability</label>
          <select class="input" id="age-${c.id}">${[3,4,5,6,8,10,12].map(a => `<option value="${a}" ${a === c.ageLimit ? "selected" : ""}>${a}+</option>`).join("")}</select></div>
        <button class="btn btn-sm btn-sky" data-save="${c.id}">Save limits</button>
      </div>`).join("") : MiniDash.emptyState("👧", "Add a child profile first.")}`;
    MiniCharts.bar("st-day", ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], [22,35,18,40,27,50,31], "Minutes");
    MiniCharts.bar("st-week", ["Week 1","Week 2","Week 3","Week 4"], [180,210,160,240], "Minutes");
    kids.forEach(c => {
      const slider = b.querySelector("#lim-" + c.id);
      slider.oninput = () => b.querySelector("#lv-" + c.id).textContent = slider.value;
    });
    b.querySelectorAll("[data-save]").forEach(btn => btn.onclick = () => {
      const id = btn.getAttribute("data-save");
      const kid = MiniDB.get().children.find(c => c.id === id);
      kid.dailyLimit = Number(b.querySelector("#lim-" + id).value);
      kid.ageLimit = Number(b.querySelector("#age-" + id).value);
      MiniDB.audit("limits_updated", kid.name);
      MiniDB.save();
      MiniUI.toast("Limits saved for " + kid.name + " ✅");
    });
  });

  page("parent/history", "Watch history", "What your children watched", (b, user) => {
    const db = MiniDB.get();
    const kids = myChildren(user);
    const rows = db.history.filter(h => kids.some(k => k.id === h.userId)).slice(0, 50);
    b.innerHTML = MiniDash.table([
      { label: "When", render: h => MiniUI.fmtDate(h.at) },
      { label: "Video", render: h => { const v = db.videos.find(x => x.id === h.videoId); return v ? MiniDash.videoRow(v) : "—"; } },
      { label: "Child", render: h => esc((kids.find(k => k.id === h.userId) || {}).name || "Child") }
    ], rows, "No watch history yet.");
  });

  function setBlock(videoId, block) {
    const db = MiniDB.get();
    const v = db.videos.find(x => x.id === videoId);
    if (!v) return;
    db.blockedVideos = db.blockedVideos.filter(id => id !== videoId);
    db.approvedVideos = db.approvedVideos.filter(id => id !== videoId);
    (block ? db.blockedVideos : db.approvedVideos).push(videoId);
    MiniDB.audit(block ? "video_blocked" : "video_approved", v.title);
    MiniDB.save();
    MiniUI.toast(block ? "Video blocked ⛔" : "Video approved ✅");
    MiniRouter.render();
  }

  function approvalPage(route, title, sub, filter) {
    page(route, title, sub, (b) => {
      const db = MiniDB.get();
      const list = db.videos.filter(filter(db));
      b.innerHTML = MiniDash.table([
        { label: "Video", render: v => MiniDash.videoRow(v) },
        { label: "Status", render: v => MiniUI.statusBadge(v.status) },
        { label: "Age", render: v => v.age + "+" },
        { label: "Actions", render: v => `<div class="row-actions">
          <button class="btn btn-sm btn-mint" data-ok="${v.id}">Approve</button>
          <button class="btn btn-sm btn-danger" data-no="${v.id}">Block</button></div>` }
      ], list, "Nothing here right now.");
      b.querySelectorAll("[data-ok]").forEach(x => x.onclick = () => setBlock(x.dataset.ok, false));
      b.querySelectorAll("[data-no]").forEach(x => x.onclick = () => setBlock(x.dataset.no, true));
    });
  }

  approvalPage("parent/approved", "Approved videos", "Videos you have allowed", db => v => db.approvedVideos.includes(v.id));
  approvalPage("parent/blocked", "Blocked videos", "Videos hidden from your children", db => v => db.blockedVideos.includes(v.id));
  approvalPage("parent/approval", "Content approval", "Decide which videos your children can watch", db => v => v.status === "published");

  // ---------- COMMENT APPROVAL ----------
  // Children can only send pre-written phrases; a parent approves each one before it is shown publicly.
  page("parent/comments", "Comment approval", "Review the messages your children sent", (b, user) => {
    const db = MiniDB.get();
    const kids = myChildren(user);
    const kidIds = kids.map(k => k.id);
    const list = db.comments.filter(c => kidIds.includes(c.userId)).slice(0, 100);
    b.innerHTML = MiniDash.table([
      { label: "Child", render: c => esc((kids.find(k => k.id === c.userId) || {}).name || "Child") },
      { label: "Message", render: c => `<strong>${esc(c.text)}</strong>` },
      { label: "Video", render: c => { const v = db.videos.find(x => x.id === c.videoId); return v ? MiniDash.videoRow(v) : "—"; } },
      { label: "Status", render: c => c.approved ? MiniUI.statusBadge("approved") : `<span class="badge badge-warn">awaiting review</span>` },
      { label: "Actions", render: c => `<div class="row-actions">
          ${c.approved ? `<button class="btn btn-sm btn-ghost" data-unpub="${c.id}">Unapprove</button>` : `<button class="btn btn-sm btn-mint" data-ok="${c.id}">Approve</button>`}
          <button class="btn btn-sm btn-danger" data-del="${c.id}">Delete</button></div>` }
    ], list, "No comments from your children yet. 💬");
    const save = () => { MiniDB.save(); MiniRouter.render(); };
    b.querySelectorAll("[data-ok]").forEach(x => x.onclick = () => {
      const c = db.comments.find(y => y.id === x.dataset.ok);
      if (c) { c.approved = true; MiniDB.audit("comment_approved", c.text); MiniUI.toast("Comment approved ✅"); save(); }
    });
    b.querySelectorAll("[data-unpub]").forEach(x => x.onclick = () => {
      const c = db.comments.find(y => y.id === x.dataset.unpub);
      if (c) { c.approved = false; MiniUI.toast("Comment hidden again."); save(); }
    });
    b.querySelectorAll("[data-del]").forEach(x => x.onclick = async () => {
      const ok = await MiniUI.confirmDialog("Delete this comment permanently?");
      if (!ok) return;
      db.comments = db.comments.filter(y => y.id !== x.dataset.del);
      MiniUI.toast("Comment deleted 🗑️");
      save();
    });
  });

  page("parent/reports", "Activity reports", "Summary of the past week", (b, user) => {
    const kids = myChildren(user);
    b.innerHTML = MiniDash.table([
      { label: "Child", render: c => esc(c.name) },
      { label: "Videos watched", render: c => MiniDB.get().history.filter(h => h.userId === c.id).length },
      { label: "Minutes (est.)", render: c => minutesWatched(c.id) },
      { label: "Daily limit", render: c => c.dailyLimit + " min" },
      { label: "Game coins", render: c => `🪙 ${c.coins || 0}` }
    ], kids, "No children to report on yet.");
  });

  page("parent/notifications", "Notifications", "Updates for your family", (b, user) => {
    const notes = MiniDB.get().notifications.filter(n => n.userId === user.id);
    b.innerHTML = notes.length
      ? notes.map(n => `<div class="card" style="margin-bottom:10px"><strong>${esc(n.message)}</strong><div class="hint">${MiniUI.fmtDate(n.at)}</div></div>`).join("")
      : MiniDash.emptyState("🔔", "No notifications yet.");
  });

  page("parent/pin", "Parental PIN", "Protect settings with a 4-digit PIN", (b, user) => {
    const current = MiniDB.get().users.find(u => u.id === user.id);
    b.innerHTML = `
      <form class="card" id="pin-form" style="max-width:420px">
        <div class="field"><label for="pin-new">New 4-digit PIN</label><input class="input" id="pin-new" inputmode="numeric" pattern="\\d{4}" maxlength="4" required></div>
        <p class="hint">${current.pin ? "A PIN is set on this account." : "No PIN is set yet."}</p>
        <button class="btn btn-mint" type="submit">Save PIN</button>
      </form>`;
    b.querySelector("#pin-form").addEventListener("submit", e => {
      e.preventDefault();
      const pin = b.querySelector("#pin-new").value.trim();
      if (!/^\d{4}$/.test(pin)) return MiniUI.toast("PIN must be exactly 4 digits.", "error");
      current.pin = pin;
      MiniDB.audit("pin_changed", user.email);
      MiniDB.save();
      MiniUI.toast("PIN saved 🔒");
      MiniRouter.render();
    });
  });

  page("parent/settings", "Account settings", "Your parent account", (b, user) => {
    b.innerHTML = `
      <div class="card" style="max-width:520px">
        <div class="switch-row"><span>Name</span><strong>${esc(user.name)}</strong></div>
        <div class="switch-row"><span>Email</span><strong>${esc(user.email)}</strong></div>
        <div class="switch-row"><span>Role</span><strong>Parent</strong></div>
        <div style="margin-top:14px"><button class="btn btn-danger" id="p-logout">🚪 Log out</button></div>
      </div>`;
    b.querySelector("#p-logout").onclick = () => { MiniAuth.logout(); MiniUI.toast("Logged out 👋"); MiniRouter.go("#/login"); };
  });
})();