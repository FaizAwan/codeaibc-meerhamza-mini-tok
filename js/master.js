/* Root Super Admin console: dashboard, user management, directory, roles.
   Only the "master" permission (root_super_admin / super_admin) can open these pages.
   The Root Super Admin account is protected: nobody else can change, deactivate or demote it.
   Video, content, games and audit sections live in master-content.js / master-games.js
   and share these helpers, including the shared tab navigation. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const MASTER = "master";

  // Sidebar highlight: maps "master/users/edit" style routes to their sidebar entry.
  function activeLink(route) {
    const parts = route.split("/");
    return "#/" + parts.slice(0, 2).join("/");
  }

  // Shared tab navigation for every Super Admin section (games tab included).
  const TABS = [
    ["#/master/dashboard", "📊 Overview"], ["#/master/users", "👥 Users"], ["#/master/directory", "📇 Directory"],
    ["#/master/roles", "🔐 Roles"], ["#/master/videos", "🎞️ Videos"], ["#/master/games", "🎮 Games"],
    ["#/master/content", "💬 Content"], ["#/master/audit", "🧾 Audit log"]
  ];
  function tabsHtml(active) {
    return `<nav class="adm-tabs" aria-label="Super Admin sections">${TABS.map(([h, t]) =>
      `<a class="adm-tab ${h === active ? "active" : ""}" href="${h}" data-go="${h}">${t}</a>`).join("")}</nav>`;
  }

  // Page wrapper with admin metadata: unique title, description and noindex for authenticated admin routes.
  function page(route, title, subtitle, render) {
    R(route, { perm: MASTER }, (el) => {
      document.title = title + " – MiniTok Super Admin";
      const m = document.querySelector('meta[name="description"]');
      if (m) m.setAttribute("content", subtitle);
      const robots = document.querySelector('meta[name="robots"]');
      if (robots) robots.setAttribute("content", "noindex, nofollow");
      MiniDash.layout(el, "super_admin", activeLink(route), (main) => {
        main.innerHTML = MiniDash.pageHead(title, subtitle) + `<div id="pbody"></div>`;
        render(main.querySelector("#pbody"), MiniAuth.currentUser());
      });
    });
  }

  // ---------- Shared helpers (also used by master-content.js / master-games.js) ----------
  function countBy(role) { return MiniDB.get().users.filter(u => u.role === role).length; }

  function logChange(action, detail) {
    const actor = MiniAuth.currentUser();
    const db = MiniDB.get();
    db.activity.unshift({ id: MiniDB.uid("act"), action, detail, actorId: actor ? actor.id : "system", at: Date.now() });
    db.activity = db.activity.slice(0, 500);
    MiniDB.audit(action, detail, actor ? actor.id : "system");
  }

  function isRoot(user) { return !!user && (user.root === true || user.role === "root_super_admin"); }

  // Centralised permission check used by every admin action in the console.
  function canManage(target) {
    const me = MiniAuth.currentUser();
    if (!me || !target) return false;
    if (isRoot(target)) return isRoot(me);
    if (target.role === "super_admin") return isRoot(me) || me.id === target.id;
    if (me.role === "root_super_admin" || me.role === "super_admin") return true;
    return target.role !== "super_admin";
  }

  function canGrantSuperAdmin() { return isRoot(MiniAuth.currentUser()); }

  function randomPassword() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$";
    let out = "";
    crypto.getRandomValues(new Uint8Array(12)).forEach(b => out += chars[b % chars.length]);
    return out;
  }

  const STATUS_META = {
    active: ["st-active", "Active"], inactive: ["st-inactive", "Inactive"],
    suspended: ["st-suspended", "Suspended"], pending: ["st-pending", "Pending verification"],
    banned: ["st-banned", "Banned"]
  };

  function userStatus(u) {
    const [cls, label] = STATUS_META[u.status] || STATUS_META.inactive;
    return `<span class="st-badge ${cls}">${label}</span>`;
  }

  function roleBadge(u) {
    const extra = isRoot(u) ? ` <span class="badge badge-warn">👑 Root Owner</span>` : "";
    return `<span class="badge badge-info">${esc(MiniAuth.ROLE_LABEL[u.role] || u.role)}</span>${extra}`;
  }

  // Avatar circle from the user's real name initial (no invented profile pictures).
  function avatarHtml(u) {
    const hue = Array.from(u.name).reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    const letter = esc((u.name || "?").trim().charAt(0));
    return `<span class="adm-avatar" style="background:hsl(${hue},60%,55%)" aria-hidden="true">${letter}</span>`;
  }

  // Change an account status with confirmation, session invalidation and an audit record.
  async function setStatus(u, status, actionName) {
    if (isRoot(u) && status !== "active") return MiniUI.toast("The Root Super Admin account cannot be deactivated.", "error");
    if (!canManage(u)) return MiniUI.toast("Only the Root Owner can manage Super Admin accounts.", "error");
    const label = (STATUS_META[status] || [])[1] || status;
    const ok = await MiniUI.confirmDialog(`Set ${u.name} (${u.email}) to "${label}"?` +
      (status !== "active" ? " Any active session will be logged out." : ""));
    if (!ok) return;
    const prev = u.status;
    u.status = status;
    u.suspended = status !== "active";
    const db = MiniDB.get();
    // Invalidate the live session of the affected account.
    if (db.sessionUser && db.sessionUser.id === u.id && status !== "active") db.sessionUser = null;
    logChange(actionName || "user_status_changed", `${u.email}: ${prev} → ${status}`);
    MiniDB.notify(u.id, status === "active" ? "Your account was reactivated. Welcome back! 🎉" : `Your account status changed to "${label}".`);
    MiniDB.save();
    MiniUI.toast(`${u.name} is now ${label.toLowerCase()} ${status === "active" ? "✅" : "⛔"}`);
    MiniRouter.render();
  }

  // Force-logout: ends the account's live session without changing its status.
  async function forceLogout(u) {
    if (!canManage(u)) return MiniUI.toast("You cannot manage this account.", "error");
    const db = MiniDB.get();
    const live = db.sessionUser && db.sessionUser.id === u.id;
    const ok = await MiniUI.confirmDialog(`Force logout for ${u.name} (${u.email})?`);
    if (!ok) return;
    if (live) db.sessionUser = null;
    logChange("user_force_logout", u.email + (live ? " (session ended)" : " (no live session)"));
    MiniDB.save();
    MiniUI.toast(live ? "Session ended 🚪" : "No live session for this account.");
    MiniRouter.render();
  }

  const MASTER_HELPERS = { page, isRoot, canManage, canGrantSuperAdmin, logChange, setStatus, forceLogout, randomPassword, userStatus, roleBadge, avatarHtml, countBy, STATUS_META, activeLink, tabsHtml, TABS };
  window.MiniMaster = MASTER_HELPERS;

  // ---------- MASTER DASHBOARD ----------
  page("master/dashboard", "Super Admin – Master Control", "Full ownership of MiniTok: users, content, roles and data", (b) => {
    const db = MiniDB.get();
    const byStatus = s => db.users.filter(u => u.status === s).length;
    const stats = [
      ["Total users", db.users.length, "👥", "#9fd8f5"],
      ["Active accounts", byStatus("active"), "✅", "#b5ecd6"],
      ["Inactive accounts", byStatus("inactive"), "⏸️", "#c9b8f5"],
      ["Suspended", byStatus("suspended"), "⛔", "#ffec9e"],
      ["Banned", byStatus("banned"), "🚫", "#ffb4b4"],
      ["Parents", countBy("parent"), "👨‍👩‍👧", "#ffd7bf"],
      ["Children", db.children.length, "🧒", "#b5ecd6"],
      ["Creators", countBy("creator"), "🎨", "#f7b6d2"],
      ["Moderators", countBy("moderator"), "🛡️", "#ffec9e"],
      ["Total videos", db.videos.length, "🎞️", "#c9b8f5"],
      ["Pending approvals", db.videos.filter(v => v.status === "pending").length, "⏳", "#ffec9e"],
      ["Open reports", db.reports.filter(r => r.status !== "closed").length, "🚩", "#ffb4b4"]
    ];
    // User growth and login activity computed from real records (creation dates and the audit log).
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push({ key: d.toDateString(), label: d.toLocaleDateString(undefined, { weekday: "short" }) });
    }
    const growth = days.map(d => db.users.filter(u => new Date(u.created || Date.now()).toDateString() === d.key).length);
    const logins = days.map(d => db.audit.filter(a => a.action === "login" && new Date(a.at).toDateString() === d.key).length);
    b.innerHTML = `
      ${tabsHtml("#/master/dashboard")}
      <div class="stats-grid" style="margin-bottom:18px">
        ${stats.map(([l, v, i, c]) => MiniDash.statCard(l, v, i, c)).join("")}
      </div>
      <div class="two-col" style="margin-bottom:18px">
        <div class="chart-card"><h3 style="margin-top:0">User growth (7 days)</h3><canvas id="ms-growth" tabindex="0" aria-label="User growth chart"></canvas></div>
        <div class="chart-card"><h3 style="margin-top:0">Login activity (7 days)</h3><canvas id="ms-logins" tabindex="0" aria-label="Login activity chart"></canvas></div>
      </div>
      <div class="two-col">
        <div class="chart-card"><h3 style="margin-top:0">Users by role</h3><canvas id="ms-roles" tabindex="0" aria-label="Users by role chart"></canvas></div>
        <div class="card"><h3 style="margin-top:0">Recent activity</h3>
          ${db.activity.slice(0, 8).map(a => `<div class="switch-row"><span>${esc(a.action)} – ${esc(a.detail)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No activity yet.</p>`}
        </div>
      </div>`;
    MiniCharts.bar("ms-growth", days.map(d => d.label), growth, "New users");
    MiniCharts.bar("ms-logins", days.map(d => d.label), logins, "Logins");
    MiniCharts.doughnut("ms-roles",
      ["Parents", "Children", "Creators", "Moderators", "Admins", "Super Admins"],
      [countBy("parent"), countBy("child"), countBy("creator"), countBy("moderator"), countBy("admin"), countBy("super_admin")]);
  });

  // ---------- USERS: LIST, SEARCH, FILTER, SORT, STATUS ACTIONS ----------
  page("master/users", "All users", "Search, filter, sort and manage every account", (b) => {
    const db = MiniDB.get();
    const q = (window.__mUserQ || "").toLowerCase();
    const roleF = window.__mUserRole || "all";
    const statusF = window.__mUserStatus || "all";
    const sort = window.__mUserSort || { key: "created", dir: -1 };
    let list = db.users.filter(u =>
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.username || "").toLowerCase().includes(q) || u.id.toLowerCase().includes(q)) &&
      (roleF === "all" || u.role === roleF) &&
      (statusF === "all" || u.status === statusF)
    );
    const sortVal = u => ({ name: u.name.toLowerCase(), email: u.email.toLowerCase(), role: u.role, status: u.status, created: u.created || 0, lastLogin: u.lastLogin || 0 }[sort.key] || "");
    list.sort((a, b2) => { const x = sortVal(a), y = sortVal(b2); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });

    const pg = MiniUI.paginate(list, (window.__pages || {}).musers || 1, 10);
    window.__pages = window.__pages || {}; window.__pages.musers = pg.page;

    const cols = [
      { label: "User", key: "name", render: u => `<div class="adm-user">${avatarHtml(u)}<div><strong>${esc(u.name)}</strong><div class="hint">${esc(u.username ? "@" + u.username : "no username")}</div></div></div>` },
      { label: "User ID", render: u => `<span class="adm-id">${esc(u.id)}</span>` },
      { label: "Email", key: "email", render: u => esc(u.email) },
      { label: "Role", key: "role", render: u => roleBadge(u) },
      { label: "Status", key: "status", render: u => userStatus(u) },
      { label: "Joined", key: "created", render: u => MiniUI.fmtDate(u.created || Date.now()) },
      { label: "Last login", key: "lastLogin", render: u => u.lastLogin ? MiniUI.fmtDate(u.lastLogin) : `<span class="hint">never</span>` },
      { label: "Actions", render: u => `<div class="row-actions">
        <a class="adm-act" href="#/master/users/${esc(u.id)}" data-go="#/master/users/${esc(u.id)}" title="View profile" aria-label="View ${esc(u.name)}">👁️</a>
        <a class="adm-act" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit" title="Edit user" aria-label="Edit ${esc(u.name)}">✏️</a>
        ${u.status === "active"
          ? `<button class="adm-act" data-st="inactive:${esc(u.id)}" title="Deactivate" aria-label="Deactivate ${esc(u.name)}" ${isRoot(u) ? "disabled" : ""}>⏸️</button>
             <button class="adm-act" data-st="suspended:${esc(u.id)}" title="Suspend" aria-label="Suspend ${esc(u.name)}" ${isRoot(u) ? "disabled" : ""}>⛔</button>`
          : `<button class="adm-act" data-st="active:${esc(u.id)}" title="Activate" aria-label="Activate ${esc(u.name)}">✅</button>`}
        <button class="adm-act" data-logout="${esc(u.id)}" title="Force logout" aria-label="Force logout ${esc(u.name)}">🚪</button>
      </div>` }
    ];

    b.innerHTML = `
      ${tabsHtml("#/master/users")}
      <div class="toolbar">
        <input class="input" id="mq" placeholder="Search name, username, email or ID…" value="${esc(window.__mUserQ || "")}" aria-label="Search users">
        <select class="input" id="mrole" style="max-width:180px" aria-label="Filter by role">
          <option value="all">All roles</option>
          ${["parent", "child", "creator", "moderator", "admin", "super_admin", "root_super_admin"].map(r => `<option value="${r}" ${roleF === r ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r] || r)}</option>`).join("")}
        </select>
        <select class="input" id="mstatus" style="max-width:190px" aria-label="Filter by status">
          <option value="all">All statuses</option>
          ${MiniDB.STATUSES.map(s => `<option value="${s}" ${statusF === s ? "selected" : ""}>${STATUS_META[s][1]}</option>`).join("")}
        </select>
        <a class="btn btn-mint" href="#/master/users/new" data-go="#/master/users/new">➕ Add user</a>
      </div>
      <div class="table-wrap"><table class="adm-sticky" aria-label="All users">
        <thead><tr>${cols.map(c => c.key
          ? `<th data-sort="${c.key}" class="${sort.key === c.key ? "sorted" : ""} ${sort.key === c.key && sort.dir === 1 ? "asc" : ""}" tabindex="0" role="button" aria-label="Sort by ${c.label}">${c.label}</th>`
          : `<th>${c.label}</th>`).join("")}</tr></thead>
        <tbody>${pg.slice.map(u => `<tr>${cols.map(c => `<td>${c.render(u)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      ${MiniUI.pagerHtml(pg.page, pg.total, "musers")}`;

    b.querySelector("#mq").addEventListener("input", e => { window.__mUserQ = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mrole").addEventListener("change", e => { window.__mUserRole = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mstatus").addEventListener("change", e => { window.__mUserStatus = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelectorAll("th[data-sort]").forEach(th => {
      const act = () => {
        const key = th.dataset.sort;
        if (sort.key === key) sort.dir *= -1; else window.__mUserSort = { key, dir: 1 };
        MiniRouter.render();
      };
      th.onclick = act;
      th.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } };
    });
    b.querySelectorAll("[data-st]").forEach(x => x.onclick = () => {
      const [status, id] = x.getAttribute("data-st").split(":");
      const u = db.users.find(y => y.id === id);
      if (u) setStatus(u, status);
    });
    b.querySelectorAll("[data-logout]").forEach(x => x.onclick = () => {
      const u = db.users.find(y => y.id === x.getAttribute("data-logout"));
      if (u) forceLogout(u);
    });
  });

  // ---------- USERS: ADD ----------
  page("master/users/new", "Add user", "Create any account type", (b) => {
    b.innerHTML = `
      ${tabsHtml("#/master/users")}
      <form class="card" id="nu" style="max-width:560px">
        <div class="field"><label for="nn">Full name</label><input class="input" id="nn" required></div>
        <div class="field"><label for="nun">Username (optional)</label><input class="input" id="nun" placeholder="e.g. sam_parent"></div>
        <div class="field"><label for="ne">Email</label><input class="input" id="ne" type="email" required></div>
        <div class="field"><label for="nr">Role</label><select class="input" id="nr">${roleOptions("parent")}</select></div>
        <div class="field"><label for="np">Temporary password (min 8 characters)</label><input class="input" id="np" type="password" minlength="8" required></div>
        <p class="hint">The password is stored only as a secure hash. You can reset it later.</p>
        <button class="btn btn-mint" type="submit">Create user</button>
      </form>`;
    b.querySelector("#nu").addEventListener("submit", async e => {
      e.preventDefault();
      const email = b.querySelector("#ne").value.trim();
      const role = b.querySelector("#nr").value;
      const username = b.querySelector("#nun").value.trim().toLowerCase();
      const db = MiniDB.get();
      if (role === "super_admin" && !canGrantSuperAdmin()) return MiniUI.toast("Only the Root Owner can create Super Admins.", "error");
      if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) return MiniUI.toast("That email is already registered.", "error");
      if (username && db.users.some(u => (u.username || "").toLowerCase() === username)) return MiniUI.toast("That username is taken.", "error");
      if (username === "admin") return MiniUI.toast("The username 'admin' is reserved for the Root Owner.", "error");
      const user = {
        id: MiniDB.uid("u"), name: b.querySelector("#nn").value.trim(), email, role,
        username: username || undefined,
        passwordHash: await MiniAuth.sha256(b.querySelector("#np").value), verified: true,
        created: Date.now(), pin: null, suspended: false, status: "active", lastLogin: null, lastActivity: null
      };
      db.users.push(user);
      logChange("user_created", user.email + " (" + role + ")");
      MiniDB.save();
      MiniUI.toast("User created ✅");
      MiniRouter.go("#/master/users/" + user.id);
    });
  });

  function roleOptions(selected) {
    const roles = ["parent", "child", "creator", "moderator", "admin"];
    if (canGrantSuperAdmin()) roles.push("super_admin");
    if (selected === "super_admin" && !roles.includes("super_admin")) roles.push("super_admin");
    return roles.map(r => `<option value="${r}" ${r === selected ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r])}</option>`).join("");
  }

  // ---------- USERS: PROFILE + LOGIN HISTORY + ACTIVITY ----------
  page("master/users/:id", "User profile", "Account details, login history and activity", (b) => {
    const id = location.hash.split("/")[3];
    const db = MiniDB.get();
    const u = db.users.find(x => x.id === id);
    if (!u) { b.innerHTML = MiniDash.emptyState("🔍", "That user no longer exists."); return; }
    const logins = db.audit.filter(a => a.action === "login" && a.actorId === u.id).slice(0, 10);
    const acts = db.audit.filter(a => a.actorId === u.id || (a.detail || "").includes(u.email)).slice(0, 15);
    const kids = u.role === "parent" ? db.children.filter(c => c.parentId === u.id) : [];
    const vids = db.videos.filter(v => v.creatorId === u.id);
    b.innerHTML = `
      ${tabsHtml("#/master/users")}
      <div class="two-col">
        <div class="card">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:10px">${avatarHtml(u)}
            <div><h2 style="margin:0">${esc(u.name)}</h2><div>${roleBadge(u)} ${userStatus(u)}</div></div></div>
          <div class="switch-row"><span>User ID</span><strong class="adm-id">${esc(u.id)}</strong></div>
          <div class="switch-row"><span>Username</span><strong>${esc(u.username ? "@" + u.username : "not provided")}</strong></div>
          <div class="switch-row"><span>Email</span><strong>${esc(u.email)}</strong></div>
          <div class="switch-row"><span>Email verified</span><strong>${u.verified ? "✅ Yes" : "⏳ Pending"}</strong></div>
          <div class="switch-row"><span>Joined</span><strong>${MiniUI.fmtDate(u.created || Date.now())}</strong></div>
          <div class="switch-row"><span>Last login</span><strong>${u.lastLogin ? MiniUI.fmtDate(u.lastLogin) : "never"}</strong></div>
          <div class="switch-row"><span>Last activity</span><strong>${u.lastActivity ? MiniUI.fmtDate(u.lastActivity) : "never"}</strong></div>
          <div class="switch-row"><span>Password</span><strong>•••••••• (hashed, never shown)</strong></div>
          <div class="switch-row"><span>Children</span><strong>${kids.length}</strong></div>
          <div class="switch-row"><span>Videos created</span><strong>${vids.length}</strong></div>
          <div class="row-actions" style="margin-top:14px">
            <a class="btn btn-sm btn-sky" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit">Edit</a>
            <button class="btn btn-sm btn-ghost" id="mu-reset">Reset password</button>
            <button class="btn btn-sm btn-yellow" id="mu-logout">Force logout</button>
            <button class="btn btn-sm btn-danger" id="mu-del" ${isRoot(u) ? "disabled title='The Root Super Admin cannot be deleted'" : ""}>Delete</button>
          </div>
          <h3 style="margin-bottom:6px">Set status</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${MiniDB.STATUSES.map(s => `<button class="btn btn-sm ${u.status === s ? "btn-sky" : "btn-ghost"}" data-setst="${s}" ${isRoot(u) && s !== "active" ? "disabled" : ""}>${STATUS_META[s][1]}</button>`).join("")}
          </div>
        </div>
        <div class="card">
          <h3 style="margin-top:0">Login history</h3>
          ${logins.map(a => `<div class="switch-row"><span>🔐 Login</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No logins recorded yet.</p>`}
          <h3>Account activity</h3>
          ${acts.map(a => `<div class="switch-row"><span>${esc(a.action)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No recorded activity.</p>`}
        </div>
      </div>`;

    const manage = canManage(u);
    ["mu-reset", "mu-logout", "mu-del"].forEach(x => { b.querySelector("#" + x).disabled = !manage; });
    if (!manage) b.querySelectorAll("[data-setst]").forEach(x => x.disabled = true);

    b.querySelectorAll("[data-setst]").forEach(x => x.onclick = () => setStatus(u, x.getAttribute("data-setst")));
    b.querySelector("#mu-logout").onclick = () => forceLogout(u);
    b.querySelector("#mu-del").onclick = async () => {
      if (isRoot(u)) return MiniUI.toast("The Root Super Admin account cannot be deleted.", "error");
      const ok = await MiniUI.confirmDialog("Permanently delete " + u.name + " (" + u.email + ")? This cannot be undone.");
      if (!ok) return;
      db.users = db.users.filter(x => x.id !== u.id);
      logChange("user_deleted", u.email);
      MiniDB.save();
      MiniUI.toast("User deleted 🗑️");
      MiniRouter.go("#/master/users");
    };
    b.querySelector("#mu-reset").onclick = async () => {
      const pw = randomPassword();
      const ok = await MiniUI.confirmDialog("Reset password for " + u.email + "? A new secure temporary password will be generated and shown ONCE.");
      if (!ok) return;
      u.passwordHash = await MiniAuth.sha256(pw);
      delete u.password;
      logChange("password_reset_by_admin", u.email);
      MiniDB.notify(u.id, "Your password was reset by the platform owner.");
      MiniDB.save();
      await MiniUI.modal("New temporary password", `<p>Copy it now and share it securely. It will not be shown again.</p>
        <p><strong style="font-family:monospace;font-size:18px;word-break:break-all">${esc(pw)}</strong></p>`);
    };
  });

  // ---------- USERS: EDIT ----------
  page("master/users/:id/edit", "Edit user", "Change name, username, email, role or status", (b, me) => {
    const id = location.hash.split("/")[3];
    const db = MiniDB.get();
    const u = db.users.find(x => x.id === id);
    if (!u) { b.innerHTML = MiniDash.emptyState("🔍", "That user no longer exists."); return; }
    if (!canManage(u)) { b.innerHTML = MiniDash.emptyState("🔒", "Only the Root Owner can edit this account."); return; }
    const lockRole = isRoot(u) || u.id === me.id;
    b.innerHTML = `
      ${tabsHtml("#/master/users")}
      <form class="card" id="eu" style="max-width:560px">
        <div class="field"><label for="en">Full name</label><input class="input" id="en" value="${esc(u.name)}" required></div>
        <div class="field"><label for="eun">Username</label><input class="input" id="eun" value="${esc(u.username || "")}" ${isRoot(u) ? "disabled" : ""}></div>
        <div class="field"><label for="ee">Email</label><input class="input" id="ee" type="email" value="${esc(u.email)}" required></div>
        <div class="field"><label for="er">Role</label><select class="input" id="er" ${lockRole ? "disabled" : ""}>${roleOptions(u.role)}</select></div>
        <div class="field"><label for="es">Status</label><select class="input" id="es" ${lockRole || isRoot(u) ? "disabled" : ""}>
          ${MiniDB.STATUSES.map(s => `<option value="${s}" ${u.status === s ? "selected" : ""}>${STATUS_META[s][1]}</option>`).join("")}</select></div>
        <div class="field"><label for="ev">Email verification</label><select class="input" id="ev" ${isRoot(u) ? "disabled" : ""}>
          <option value="1" ${u.verified ? "selected" : ""}>Verified</option><option value="0" ${!u.verified ? "selected" : ""}>Pending verification</option></select></div>
        ${isRoot(u) ? `<p class="hint">👑 This is the Root Super Admin. Its role and status are permanently locked.</p>` : ""}
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-mint" type="submit">Save changes</button>
          <a class="btn btn-ghost" href="#/master/users/${esc(u.id)}" data-go="#/master/users/${esc(u.id)}">Cancel</a>
        </div>
      </form>`;
    b.querySelector("#eu").addEventListener("submit", async e => {
      e.preventDefault();
      const newRole = b.querySelector("#er").value;
      const newUsername = b.querySelector("#eun").value.trim().toLowerCase();
      const newEmail = b.querySelector("#ee").value.trim();
      if (newUsername && newUsername !== (u.username || "") && db.users.some(x => x.id !== u.id && (x.username || "").toLowerCase() === newUsername)) {
        return MiniUI.toast("That username is taken.", "error");
      }
      if (!isRoot(u) && newUsername === "admin") return MiniUI.toast("The username 'admin' is reserved for the Root Owner.", "error");
      if (db.users.some(x => x.id !== u.id && x.email.toLowerCase() === newEmail.toLowerCase())) {
        return MiniUI.toast("That email belongs to another account.", "error");
      }
      if (!lockRole && newRole !== u.role) {
        if (newRole === "super_admin" && !canGrantSuperAdmin()) return MiniUI.toast("Only the Root Owner can grant Super Admin.", "error");
        if ((u.role === "super_admin" || u.role === "root_super_admin") && !canGrantSuperAdmin()) return MiniUI.toast("Only the Root Owner can change a Super Admin's role.", "error");
        const ok = await MiniUI.confirmDialog("Change role of " + u.name + " to " + (MiniAuth.ROLE_LABEL[newRole] || newRole) + "?");
        if (!ok) return;
      }
      const newStatus = b.querySelector("#es").value;
      const before = { name: u.name, username: u.username, email: u.email, role: u.role, status: u.status };
      u.name = b.querySelector("#en").value.trim();
      u.email = newEmail;
      if (!isRoot(u)) u.username = newUsername || undefined;
      if (!lockRole) u.role = newRole;
      if (!lockRole && !isRoot(u)) {
        u.status = newStatus;
        u.suspended = newStatus !== "active";
        if (db.sessionUser && db.sessionUser.id === u.id && newStatus !== "active") db.sessionUser = null;
      }
      if (!isRoot(u)) u.verified = b.querySelector("#ev").value === "1";
      logChange("user_edited", u.email + " | " + JSON.stringify(before) + " → " + JSON.stringify({ name: u.name, username: u.username, email: u.email, role: u.role, status: u.status }));
      MiniDB.save();
      MiniUI.toast("User updated ✅");
      MiniRouter.go("#/master/users/" + u.id);
    });
  });

  // ---------- USER DIRECTORY + EXPORTS ----------
  page("master/directory", "User directory", "Registered emails, verification, status and exports (credentials excluded)", (b) => {
    const db = MiniDB.get();
    const dirF = window.__mDirStatus || "all";
    const verF = window.__mDirVer || "all";
    const list = db.users.filter(u =>
      (dirF === "all" || u.status === dirF) &&
      (verF === "all" || (verF === "verified" ? !!u.verified : !u.verified))
    );
    b.innerHTML = `
      ${tabsHtml("#/master/directory")}
      <div class="toolbar">
        <select class="input" id="dst" style="max-width:190px" aria-label="Filter by status">
          <option value="all">All statuses</option>
          ${MiniDB.STATUSES.map(s => `<option value="${s}" ${dirF === s ? "selected" : ""}>${STATUS_META[s][1]}</option>`).join("")}
        </select>
        <select class="input" id="dver" style="max-width:190px" aria-label="Filter by verification">
          <option value="all">All verification</option>
          <option value="verified" ${verF === "verified" ? "selected" : ""}>Verified</option>
          <option value="unverified" ${verF === "unverified" ? "selected" : ""}>Unverified</option>
        </select>
        <button class="btn btn-sky" id="exp-csv">📄 Export CSV</button>
        <button class="btn btn-mint" id="exp-xls">📊 Export Excel</button>
      </div>
      ${MiniDash.table([
        { label: "Name", render: u => `<div class="adm-user">${avatarHtml(u)}<strong>${esc(u.name)}</strong></div>` },
        { label: "Email", render: u => esc(u.email) },
        { label: "Verification", render: u => u.verified ? `<span class="st-badge st-active">verified</span>` : `<span class="st-badge st-pending">unverified</span>` },
        { label: "Status", render: u => userStatus(u) },
        { label: "Registered", render: u => MiniUI.fmtDate(u.created || Date.now()) },
        { label: "Last login", render: u => u.lastLogin ? MiniUI.fmtDate(u.lastLogin) : `<span class="hint">never</span>` }
      ], list, "No users match these filters.")}
      <p class="hint" style="margin-top:10px">Exports contain account data only — passwords, hashes and tokens are never included.</p>`;

    b.querySelector("#dst").addEventListener("change", e => { window.__mDirStatus = e.target.value; MiniRouter.render(); });
    b.querySelector("#dver").addEventListener("change", e => { window.__mDirVer = e.target.value; MiniRouter.render(); });

    const rows = () => list.map(u => [u.name, u.username || "", u.email, u.verified ? "verified" : "unverified", u.status, new Date(u.created || Date.now()).toISOString(), u.lastLogin ? new Date(u.lastLogin).toISOString() : "never"]);
    const headers = ["Name", "Username", "Email", "Verification", "Status", "Registered", "Last login"];

    b.querySelector("#exp-csv").onclick = () => {
      const csv = [headers.join(",")].concat(rows().map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(","))).join("\n");
      downloadBlob("minitok-directory.csv", csv, "text/csv;charset=utf-8");
    };
    b.querySelector("#exp-xls").onclick = () => {
      const table = `<table><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr>${rows().map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</table>`;
      downloadBlob("minitok-directory.xls", table, "application/vnd.ms-excel");
    };
  });

  function downloadBlob(filename, content, type) {
    const blob = new Blob(["\ufeff" + content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    logChange("data_export", filename);
    MiniUI.toast("Exported " + filename + " 📄");
  }

  // ---------- ROLES & PERMISSIONS ----------
  const ALL_PERMS = ["master", "admin", "moderator", "creator", "parent", "child", "settings", "owner"];
  page("master/roles", "Roles & permissions", "Customise what each role can access (Root Super Admin is fixed)", (b) => {
    const db = MiniDB.get();
    const editable = ["parent", "child", "creator", "moderator", "admin", "super_admin"];
    b.innerHTML = `
      ${tabsHtml("#/master/roles")}` + editable.map(role => `
      <div class="card" style="margin-bottom:14px">
        <h3 style="margin-top:0">${esc(MiniAuth.ROLE_LABEL[role])} <span class="hint">(${db.users.filter(u => u.role === role).length} users)</span></h3>
        <div class="perm-grid" role="group" aria-label="Permissions for ${esc(MiniAuth.ROLE_LABEL[role])}">
          ${ALL_PERMS.map(p => {
            const on = (db.rolePerms[role] || []).includes(p);
            return `<label class="perm-item"><input type="checkbox" data-role="${role}" data-perm="${p}" ${on ? "checked" : ""}> ${p}</label>`;
          }).join("")}
        </div>
      </div>`).join("") + `
      <div class="card" style="margin-bottom:14px;border:2px solid var(--accent)">
        <h3 style="margin-top:0">👑 Root Super Admin <span class="badge badge-warn">fixed</span></h3>
        <p class="hint">This role always has every permission. It cannot be edited, deactivated or demoted by anyone.</p>
        <div class="perm-grid">${ALL_PERMS.map(p => `<span class="perm-item locked">✅ ${p}</span>`).join("")}</div>
      </div>
      <button class="btn btn-mint" id="save-perms">Save permissions</button>`;
    b.querySelectorAll(".perm-item input").forEach(cb => cb.addEventListener("change", () => {
      const role = cb.dataset.role, perm = cb.dataset.perm;
      if (role === "super_admin" && !canGrantSuperAdmin()) {
        cb.checked = !cb.checked;
        return MiniUI.toast("Only the Root Owner can change Super Admin permissions.", "error");
      }
      const list = db.rolePerms[role] = db.rolePerms[role] || [];
      const i = list.indexOf(perm);
      if (cb.checked && i < 0) list.push(perm);
      if (!cb.checked && i >= 0) list.splice(i, 1);
    }));
    b.querySelector("#save-perms").onclick = () => {
      logChange("role_perms_updated", "Role permission table saved");
      MiniDB.save();
      MiniUI.toast("Permissions saved 🔐");
    };
  });
})();