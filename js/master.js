/* Super Admin master control (Step 1): premium dashboard and full user management.
   Only the Super Admin role (permission "master") can open these pages. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const MASTER = "master";

  // Sidebar highlight: maps "master/users/edit" style routes to their sidebar entry.
  function activeLink(route) {
    const parts = route.split("/");
    return "#/" + parts.slice(0, 2).join("/");
  }

  // Page wrapper: uses the shared dashboard layout (sidebar, header, logout) like every other role.
  function page(route, title, subtitle, render) {
    R(route, { perm: MASTER }, (el) => {
      MiniDash.layout(el, "super_admin", activeLink(route), (main) => {
        main.innerHTML = MiniDash.pageHead(title, subtitle) + `<div id="pbody"></div>`;
        render(main.querySelector("#pbody"), MiniAuth.currentUser());
      });
    });
  }

  // ---------- Helpers ----------
  function countBy(role) { return MiniDB.get().users.filter(u => u.role === role).length; }

  // Records an action in the audit log and the activity feed in one call.
  function logChange(action, detail) {
    const actor = MiniAuth.currentUser();
    const db = MiniDB.get();
    db.activity.unshift({ id: MiniDB.uid("act"), action, detail, actorId: actor ? actor.id : "system", at: Date.now() });
    db.activity = db.activity.slice(0, 500);
    MiniDB.audit(action, detail, actor ? actor.id : "system");
  }

  // Super Admins are protected: only another Super Admin can change or remove them.
  // Normal admins cannot touch Super Admin accounts or change anyone into a Super Admin.
  function canManage(target) {
    const me = MiniAuth.currentUser();
    if (!me) return false;
    if (me.role === "super_admin") return true;
    return target.role !== "super_admin";
  }

  function randomPassword() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$";
    let out = "";
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    bytes.forEach(b => out += chars[b % chars.length]);
    return out;
  }

  function userStatus(u) {
    if (u.suspended) return `<span class="badge badge-bad">suspended</span>`;
    return `<span class="badge">active</span>`;
  }

  function roleBadge(role) {
    return `<span class="badge badge-info">${esc(MiniAuth.ROLE_LABEL[role] || role)}</span>`;
  }

  function roleOptions(selected, me) {
    const roles = ["parent", "child", "creator", "moderator", "admin"];
    if (me && me.role === "super_admin") roles.push("super_admin");
    return roles.map(r => `<option value="${r}" ${r === selected ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r])}</option>`).join("");
  }

  // ---------- MASTER DASHBOARD ----------
  page("master/dashboard", "Super Admin – Master Control", "Full ownership of MiniTok: users, content, roles and data", (b) => {
    const db = MiniDB.get();
    const videos = db.videos;
    const stats = [
      ["Total users", db.users.length, "👥", "#9fd8f5"],
      ["Parents", countBy("parent"), "👨‍👩‍👧", "#ffd7bf"],
      ["Children", db.children.length, "🧒", "#b5ecd6"],
      ["Creators", countBy("creator"), "🎨", "#f7b6d2"],
      ["Moderators", countBy("moderator"), "🛡️", "#ffec9e"],
      ["Total videos", videos.length, "🎞️", "#c9b8f5"],
      ["Pending approvals", videos.filter(v => v.status === "pending").length, "⏳", "#ffec9e"],
      ["Published videos", videos.filter(v => v.status === "published").length, "🌟", "#b5ecd6"],
      ["Reported videos", db.reports.filter(r => r.status !== "closed").length, "🚩", "#ffb4b4"],
      ["Active accounts", db.users.filter(u => !u.suspended).length, "✅", "#b5ecd6"],
      ["Suspended accounts", db.users.filter(u => u.suspended).length, "⛔", "#ffb4b4"]
    ];
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:18px">
        ${stats.map(([l, v, i, c]) => MiniDash.statCard(l, v, i, c)).join("")}
      </div>
      <div class="two-col" style="margin-bottom:18px">
        <div class="chart-card"><h3 style="margin-top:0">Users by role</h3><canvas id="ms-roles"></canvas></div>
        <div class="chart-card"><h3 style="margin-top:0">Views by category</h3><canvas id="ms-cats"></canvas></div>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Recent activity</h3>
        ${db.activity.slice(0, 8).map(a => `<div class="switch-row"><span>${esc(a.action)} – ${esc(a.detail)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No activity yet.</p>`}
      </div>`;
    MiniCharts.doughnut("ms-roles",
      ["Parents", "Children", "Creators", "Moderators", "Admins", "Super Admins"],
      [countBy("parent"), countBy("child"), countBy("creator"), countBy("moderator"), countBy("admin"), countBy("super_admin")]);
    MiniCharts.categoryBars("ms-cats");
  });

  // ---------- USERS: LIST, SEARCH, FILTER ----------
  page("master/users", "All users", "Search, filter, add, edit, suspend and manage every account", (b, me) => {
    const db = MiniDB.get();
    const q = (window.__mUserQ || "").toLowerCase();
    const roleF = window.__mUserRole || "all";
    const statusF = window.__mUserStatus || "all";
    const list = db.users.filter(u =>
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (roleF === "all" || u.role === roleF) &&
      (statusF === "all" || (statusF === "suspended" ? !!u.suspended : !u.suspended))
    );
    const pg = MiniUI.paginate(list, (window.__pages || {}).musers || 1, 10);
    window.__pages = window.__pages || {}; window.__pages.musers = pg.page;

    b.innerHTML = `
      <div class="toolbar">
        <input class="input" id="mq" placeholder="Search name or email…" value="${esc(window.__mUserQ || "")}" aria-label="Search users">
        <select class="input" id="mrole" style="max-width:180px" aria-label="Filter by role">
          <option value="all">All roles</option>
          ${["parent", "child", "creator", "moderator", "admin", "super_admin"].map(r => `<option value="${r}" ${roleF === r ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r])}</option>`).join("")}
        </select>
        <select class="input" id="mstatus" style="max-width:160px" aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="active" ${statusF === "active" ? "selected" : ""}>Active</option>
          <option value="suspended" ${statusF === "suspended" ? "selected" : ""}>Suspended</option>
        </select>
        <a class="btn btn-mint" href="#/master/users/new" data-go="#/master/users/new">➕ Add user</a>
      </div>
      ${MiniDash.table([
        { label: "Name", render: u => `<strong>${esc(u.name)}</strong><div class="hint">${esc(u.email)}</div>` },
        { label: "Role", render: u => roleBadge(u.role) },
        { label: "Status", render: u => userStatus(u) },
        { label: "Joined", render: u => MiniUI.fmtDate(u.created || Date.now()) },
        { label: "Actions", render: u => `<div class="row-actions">
          <a class="btn btn-sm btn-sky" href="#/master/users/${esc(u.id)}" data-go="#/master/users/${esc(u.id)}">View</a>
          <a class="btn btn-sm btn-ghost" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit">Edit</a>
        </div>` }
      ], pg.slice, "No users match your search.")}
      ${MiniUI.pagerHtml(pg.page, pg.total, "musers")}`;

    b.querySelector("#mq").addEventListener("input", e => { window.__mUserQ = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mrole").addEventListener("change", e => { window.__mUserRole = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mstatus").addEventListener("change", e => { window.__mUserStatus = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    void me;
  });

  // ---------- USERS: ADD ----------
  page("master/users/new", "Add user", "Create any account type", (b) => {
    b.innerHTML = `
      <form class="card" id="nu" style="max-width:560px">
        <div class="field"><label for="nn">Full name</label><input class="input" id="nn" required></div>
        <div class="field"><label for="ne">Email</label><input class="input" id="ne" type="email" required></div>
        <div class="field"><label for="nr">Role</label><select class="input" id="nr">${roleOptions("parent", MiniAuth.currentUser())}</select></div>
        <div class="field"><label for="np">Temporary password (min 8 characters)</label><input class="input" id="np" type="password" minlength="8" required></div>
        <p class="hint">The password is stored only as a secure hash. You can reset it later.</p>
        <button class="btn btn-mint" type="submit">Create user</button>
      </form>`;
    b.querySelector("#nu").addEventListener("submit", async e => {
      e.preventDefault();
      const email = b.querySelector("#ne").value.trim();
      const role = b.querySelector("#nr").value;
      const me = MiniAuth.currentUser();
      if (role === "super_admin" && me.role !== "super_admin") return MiniUI.toast("Only a Super Admin can create Super Admins.", "error");
      const db = MiniDB.get();
      if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) return MiniUI.toast("That email is already registered.", "error");
      const user = {
        id: MiniDB.uid("u"), name: b.querySelector("#nn").value.trim(), email, role,
        passwordHash: await MiniAuth.sha256(b.querySelector("#np").value), verified: true,
        created: Date.now(), pin: null, suspended: false
      };
      db.users.push(user);
      logChange("user_created", user.email + " (" + role + ")");
      MiniDB.save();
      MiniUI.toast("User created ✅");
      MiniRouter.go("#/master/users/" + user.id);
    });
  });

  // ---------- USERS: PROFILE + ACTIVITY ----------
  page("master/users/:id", "User profile", "Account details and activity", (b, me) => {
    const id = location.hash.split("/")[3];
    const db = MiniDB.get();
    const u = db.users.find(x => x.id === id);
    if (!u) { b.innerHTML = MiniDash.emptyState("🔍", "That user no longer exists."); return; }
    const acts = db.audit.filter(a => a.actorId === u.id || (a.detail || "").includes(u.email)).slice(0, 15);
    const kids = u.role === "parent" ? db.children.filter(c => c.parentId === u.id) : [];
    const vids = db.videos.filter(v => v.creatorId === u.id);
    b.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">${roleBadge(u.role)} ${userStatus(u)}</div>
          <div class="switch-row"><span>Name</span><strong>${esc(u.name)}</strong></div>
          <div class="switch-row"><span>Email</span><strong>${esc(u.email)}</strong></div>
          <div class="switch-row"><span>Joined</span><strong>${MiniUI.fmtDate(u.created || Date.now())}</strong></div>
          <div class="switch-row"><span>Password</span><strong>•••••••• (hashed)</strong></div>
          <div class="switch-row"><span>Children</span><strong>${kids.length}</strong></div>
          <div class="switch-row"><span>Videos created</span><strong>${vids.length}</strong></div>
          <div class="row-actions" style="margin-top:14px">
            <a class="btn btn-sm btn-sky" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit">Edit</a>
            <button class="btn btn-sm btn-ghost" id="mu-reset">Reset password</button>
            <button class="btn btn-sm btn-yellow" id="mu-toggle">${u.suspended ? "Activate" : "Suspend"}</button>
            <button class="btn btn-sm btn-danger" id="mu-del">Delete</button>
          </div>
        </div>
        <div class="card">
          <h3 style="margin-top:0">Activity</h3>
          ${acts.map(a => `<div class="switch-row"><span>${esc(a.action)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No recorded activity.</p>`}
        </div>
      </div>`;

    const protectedUser = !canManage(u);
    ["mu-reset", "mu-toggle", "mu-del"].forEach(x => { if (protectedUser) b.querySelector("#" + x).disabled = true; });

    b.querySelector("#mu-toggle").onclick = async () => {
      const ok = await MiniUI.confirmDialog((u.suspended ? "Activate " : "Suspend ") + u.name + "?");
      if (!ok) return;
      u.suspended = !u.suspended;
      logChange(u.suspended ? "user_suspended" : "user_activated", u.email);
      MiniDB.save();
      MiniUI.toast(u.suspended ? "Account suspended ⛔" : "Account activated ✅");
      MiniRouter.render();
    };

    b.querySelector("#mu-del").onclick = async () => {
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
    void me;
  });

  // ---------- USERS: EDIT ----------
  page("master/users/:id/edit", "Edit user", "Change name, email, role or status", (b, me) => {
    const id = location.hash.split("/")[3];
    const db = MiniDB.get();
    const u = db.users.find(x => x.id === id);
    if (!u) { b.innerHTML = MiniDash.emptyState("🔍", "That user no longer exists."); return; }
    if (!canManage(u)) { b.innerHTML = MiniDash.emptyState("🔒", "Only the Super Admin can edit this account."); return; }
    b.innerHTML = `
      <form class="card" id="eu" style="max-width:560px">
        <div class="field"><label for="en">Full name</label><input class="input" id="en" value="${esc(u.name)}" required></div>
        <div class="field"><label for="ee">Email</label><input class="input" id="ee" type="email" value="${esc(u.email)}" required></div>
        <div class="field"><label for="er">Role</label><select class="input" id="er" ${u.id === me.id ? "disabled" : ""}>${roleOptions(u.role, me)}</select></div>
        <div class="field"><label for="es">Status</label><select class="input" id="es" ${u.id === me.id ? "disabled" : ""}>
          <option value="active" ${!u.suspended ? "selected" : ""}>Active</option>
          <option value="suspended" ${u.suspended ? "selected" : ""}>Suspended</option></select></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-mint" type="submit">Save changes</button>
          <a class="btn btn-ghost" href="#/master/users/${esc(u.id)}" data-go="#/master/users/${esc(u.id)}">Cancel</a>
        </div>
      </form>`;
    b.querySelector("#eu").addEventListener("submit", async e => {
      e.preventDefault();
      const newRole = b.querySelector("#er").value;
      if (u.id !== me.id && newRole !== u.role) {
        if (newRole === "super_admin" && me.role !== "super_admin") return MiniUI.toast("Only a Super Admin can grant Super Admin.", "error");
        const ok = await MiniUI.confirmDialog("Change role of " + u.name + " to " + MiniAuth.ROLE_LABEL[newRole] + "?");
        if (!ok) return;
      }
      const before = { name: u.name, email: u.email, role: u.role, suspended: u.suspended };
      u.name = b.querySelector("#en").value.trim();
      u.email = b.querySelector("#ee").value.trim();
      if (u.id !== me.id) {
        u.role = newRole;
        u.suspended = b.querySelector("#es").value === "suspended";
      }
      logChange("user_edited", u.email + " | " + JSON.stringify(before) + " → " + JSON.stringify({ name: u.name, email: u.email, role: u.role, suspended: u.suspended }));
      MiniDB.save();
      MiniUI.toast("User updated ✅");
      MiniRouter.go("#/master/users/" + u.id);
    });
  });
})();