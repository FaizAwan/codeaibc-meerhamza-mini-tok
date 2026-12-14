/* Super Admin master control: premium dashboard and full user management.
   Only the Super Admin role (permission "master") can open these pages.
   The Root Owner account is protected: only the root can change, suspend, delete or demote the root account. */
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

  // Root Owner rules:
  // - Only the root can change, suspend, delete or demote the root account.
  // - Other Super Admins are protected by the same rule (only the root may touch them).
  // - Only the root can grant the super_admin role to someone else.
  function isRoot(user) { return !!user && user.root === true; }

  function canManage(target) {
    const me = MiniAuth.currentUser();
    if (!me || !target) return false;
    if (isRoot(target)) return isRoot(me);
    if (target.role === "super_admin") return isRoot(me) || me.id === target.id;
    if (me.role === "super_admin") return true;
    return target.role !== "super_admin";
  }

  function canGrantSuperAdmin() {
    return isRoot(MiniAuth.currentUser());
  }

  function randomPassword() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$";
    let out = "";
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    bytes.forEach(b => out += chars[b % chars.length]);
    return out;
  }

  function userStatus(u) {
    if (u.suspended) return `<span class="badge badge-bad">deactivated</span>`;
    return `<span class="badge">active</span>`;
  }

  function roleBadge(u) {
    const extra = isRoot(u) ? ` <span class="badge badge-warn">👑 Root Owner</span>` : "";
    return `<span class="badge badge-info">${esc(MiniAuth.ROLE_LABEL[u.role] || u.role)}</span>${extra}`;
  }

  function roleOptions(selected) {
    const roles = ["parent", "child", "creator", "moderator", "admin"];
    if (canGrantSuperAdmin()) roles.push("super_admin");
    if (selected === "super_admin" && !roles.includes("super_admin")) roles.push("super_admin");
    return roles.map(r => `<option value="${r}" ${r === selected ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r])}</option>`).join("");
  }

  // Deactivates (suspends) or reactivates an account, with confirmation and Root Owner protection.
  async function toggleActive(u) {
    if (isRoot(u)) return MiniUI.toast("The Root Owner account cannot be deactivated.", "error");
    if (!canManage(u)) return MiniUI.toast("Only the Root Owner can manage Super Admin accounts.", "error");
    const ok = await MiniUI.confirmDialog((u.suspended ? "Reactivate " : "Deactivate ") + u.name + " (" + u.email + ")?");
    if (!ok) return;
    u.suspended = !u.suspended;
    logChange(u.suspended ? "user_deactivated" : "user_activated", u.email);
    if (u.suspended) MiniDB.notify(u.id, "Your account was deactivated by the platform owner.");
    else MiniDB.notify(u.id, "Your account was reactivated. Welcome back! 🎉");
    MiniDB.save();
    MiniUI.toast(u.suspended ? "Account deactivated ⛔" : "Account activated ✅");
    MiniRouter.render();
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
      ["Deactivated accounts", db.users.filter(u => u.suspended).length, "⛔", "#ffb4b4"]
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

  // ---------- USERS: LIST, SEARCH, FILTER, DEACTIVATE ----------
  page("master/users", "All users", "Search, filter, add, edit, deactivate and manage every account", (b) => {
    const db = MiniDB.get();
    const q = (window.__mUserQ || "").toLowerCase();
    const roleF = window.__mUserRole || "all";
    const statusF = window.__mUserStatus || "all";
    const list = db.users.filter(u =>
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.username || "").toLowerCase().includes(q)) &&
      (roleF === "all" || u.role === roleF) &&
      (statusF === "all" || (statusF === "suspended" ? !!u.suspended : !u.suspended))
    );
    const pg = MiniUI.paginate(list, (window.__pages || {}).musers || 1, 10);
    window.__pages = window.__pages || {}; window.__pages.musers = pg.page;

    b.innerHTML = `
      <div class="toolbar">
        <input class="input" id="mq" placeholder="Search name, username or email…" value="${esc(window.__mUserQ || "")}" aria-label="Search users">
        <select class="input" id="mrole" style="max-width:180px" aria-label="Filter by role">
          <option value="all">All roles</option>
          ${["parent", "child", "creator", "moderator", "admin", "super_admin"].map(r => `<option value="${r}" ${roleF === r ? "selected" : ""}>${esc(MiniAuth.ROLE_LABEL[r])}</option>`).join("")}
        </select>
        <select class="input" id="mstatus" style="max-width:180px" aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="active" ${statusF === "active" ? "selected" : ""}>Active</option>
          <option value="suspended" ${statusF === "suspended" ? "selected" : ""}>Deactivated</option>
        </select>
        <a class="btn btn-mint" href="#/master/users/new" data-go="#/master/users/new">➕ Add user</a>
      </div>
      ${MiniDash.table([
        { label: "Name", render: u => `<strong>${esc(u.name)}</strong><div class="hint">${esc(u.username ? "@" + u.username : "no username")}</div>` },
        { label: "Email", render: u => esc(u.email) },
        { label: "Role", render: u => roleBadge(u) },
        { label: "Status", render: u => userStatus(u) },
        { label: "Joined", render: u => MiniUI.fmtDate(u.created || Date.now()) },
        { label: "Actions", render: u => `<div class="row-actions">
          <a class="btn btn-sm btn-sky" href="#/master/users/${esc(u.id)}" data-go="#/master/users/${esc(u.id)}">View</a>
          <a class="btn btn-sm btn-ghost" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit">Edit</a>
          ${u.suspended
            ? `<button class="btn btn-sm btn-mint" data-activate="${esc(u.id)}">Activate</button>`
            : `<button class="btn btn-sm btn-danger" data-deactivate="${esc(u.id)}" ${isRoot(u) ? "disabled title='The Root Owner cannot be deactivated'" : ""}>Deactivate</button>`}
        </div>` }
      ], pg.slice, "No users match your search.")}
      ${MiniUI.pagerHtml(pg.page, pg.total, "musers")}`;

    b.querySelector("#mq").addEventListener("input", e => { window.__mUserQ = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mrole").addEventListener("change", e => { window.__mUserRole = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });
    b.querySelector("#mstatus").addEventListener("change", e => { window.__mUserStatus = e.target.value; window.__pages.musers = 1; MiniRouter.render(); });

    b.querySelectorAll("[data-deactivate]").forEach(x => x.onclick = () => {
      const u = db.users.find(y => y.id === x.getAttribute("data-deactivate"));
      if (u) toggleActive(u);
    });
    b.querySelectorAll("[data-activate]").forEach(x => x.onclick = () => {
      const u = db.users.find(y => y.id === x.getAttribute("data-activate"));
      if (u) toggleActive(u);
    });
  });

  // ---------- USERS: ADD ----------
  page("master/users/new", "Add user", "Create any account type", (b) => {
    b.innerHTML = `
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
  page("master/users/:id", "User profile", "Account details and activity", (b) => {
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
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">${roleBadge(u)} ${userStatus(u)}</div>
          <div class="switch-row"><span>Name</span><strong>${esc(u.name)}</strong></div>
          <div class="switch-row"><span>Username</span><strong>${esc(u.username ? "@" + u.username : "—")}</strong></div>
          <div class="switch-row"><span>Email</span><strong>${esc(u.email)}</strong></div>
          <div class="switch-row"><span>Joined</span><strong>${MiniUI.fmtDate(u.created || Date.now())}</strong></div>
          <div class="switch-row"><span>Password</span><strong>•••••••• (hashed)</strong></div>
          <div class="switch-row"><span>Children</span><strong>${kids.length}</strong></div>
          <div class="switch-row"><span>Videos created</span><strong>${vids.length}</strong></div>
          <div class="row-actions" style="margin-top:14px">
            <a class="btn btn-sm btn-sky" href="#/master/users/${esc(u.id)}/edit" data-go="#/master/users/${esc(u.id)}/edit">Edit</a>
            <button class="btn btn-sm btn-ghost" id="mu-reset">Reset password</button>
            <button class="btn btn-sm btn-yellow" id="mu-toggle">${u.suspended ? "Activate" : "Deactivate"}</button>
            <button class="btn btn-sm btn-danger" id="mu-del">Delete</button>
          </div>
        </div>
        <div class="card">
          <h3 style="margin-top:0">Activity</h3>
          ${acts.map(a => `<div class="switch-row"><span>${esc(a.action)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No recorded activity.</p>`}
        </div>
      </div>`;

    if (!canManage(u)) { ["mu-reset", "mu-toggle", "mu-del"].forEach(x => { b.querySelector("#" + x).disabled = true; }); }
    if (isRoot(u)) b.querySelector("#mu-del").title = "The Root Owner account cannot be deleted.";

    b.querySelector("#mu-toggle").onclick = () => toggleActive(u);

    b.querySelector("#mu-del").onclick = async () => {
      if (isRoot(u)) return MiniUI.toast("The Root Owner account cannot be deleted.", "error");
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
      <form class="card" id="eu" style="max-width:560px">
        <div class="field"><label for="en">Full name</label><input class="input" id="en" value="${esc(u.name)}" required></div>
        <div class="field"><label for="eun">Username</label><input class="input" id="eun" value="${esc(u.username || "")}" ${isRoot(u) ? "disabled" : ""}></div>
        <div class="field"><label for="ee">Email</label><input class="input" id="ee" type="email" value="${esc(u.email)}" required></div>
        <div class="field"><label for="er">Role</label><select class="input" id="er" ${lockRole ? "disabled" : ""}>${roleOptions(u.role)}</select></div>
        <div class="field"><label for="es">Status</label><select class="input" id="es" ${lockRole || isRoot(u) ? "disabled" : ""}>
          <option value="active" ${!u.suspended ? "selected" : ""}>Active</option>
          <option value="suspended" ${u.suspended ? "selected" : ""}>Deactivated</option></select></div>
        ${isRoot(u) ? `<p class="hint">👑 This is the Root Owner. Its role and status are permanently locked.</p>` : ""}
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
        if (u.role === "super_admin" && !canGrantSuperAdmin()) return MiniUI.toast("Only the Root Owner can change a Super Admin's role.", "error");
        const ok = await MiniUI.confirmDialog("Change role of " + u.name + " to " + MiniAuth.ROLE_LABEL[newRole] + "?");
        if (!ok) return;
      }
      const before = { name: u.name, username: u.username, email: u.email, role: u.role, suspended: u.suspended };
      u.name = b.querySelector("#en").value.trim();
      u.email = newEmail;
      if (!isRoot(u)) u.username = newUsername || undefined;
      if (!lockRole) u.role = newRole;
      if (!lockRole && !isRoot(u)) u.suspended = b.querySelector("#es").value === "suspended";
      logChange("user_edited", u.email + " | " + JSON.stringify(before) + " → " + JSON.stringify({ name: u.name, username: u.username, email: u.email, role: u.role, suspended: u.suspended }));
      MiniDB.save();
      MiniUI.toast("User updated ✅");
      MiniRouter.go("#/master/users/" + u.id);
    });
  });
})();