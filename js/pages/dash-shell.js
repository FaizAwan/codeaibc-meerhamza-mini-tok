/* Shared dashboard layout: sidebar, mobile menu, page header and small UI helpers used by every role dashboard. */
(function () {
  const esc = MiniUI.esc;

  const NAV = {
    // Child accounts get their own sidebar; the Games entry (gamepad) is a permanent entry,
    // My Achievement Room (trophy) and the Daily Learning Path (compass) follow it.
    child: [
      ["#/child/dashboard", "🏠", "Home"], ["#/learning", "🧭", "Daily Path"], ["#/games", "🎮", "Games"], ["#/achievements", "🏆", "Achievements"],
      ["#/favorites", "⭐", "Favorites"],
      ["#/history", "🕘", "History"], ["#/profile", "👤", "Profile"]
    ],
    parent: [
      ["#/parent", "🏠", "Overview"], ["#/parent/children", "👧", "Child Profiles"], ["#/parent/screen-time", "⏱️", "Screen Time"],
      ["#/parent/gaming", "🎮", "Games & Limits"], ["#/parent/game-history", "🕹️", "Gaming History"],
      ["#/parent/achievements", "🏆", "Achievements"],
      ["#/parent/history", "🕘", "Watch History"], ["#/parent/approved", "✅", "Approved Videos"], ["#/parent/blocked", "⛔", "Blocked Videos"],
      ["#/parent/approval", "🔐", "Content Approval"], ["#/parent/comments", "💬", "Comment Approval"], ["#/parent/reports", "📊", "Activity Reports"],
      ["#/parent/notifications", "🔔", "Notifications"], ["#/parent/pin", "🔢", "Parental PIN"], ["#/parent/settings", "⚙️", "Account Settings"]
    ],
    creator: [
      ["#/creator", "🏠", "Overview"], ["#/creator/upload", "⬆️", "Upload Video"], ["#/creator/videos", "🎬", "My Videos"],
      ["#/creator/drafts", "📝", "Draft Videos"], ["#/creator/pending", "⏳", "Pending Approval"], ["#/creator/published", "🌟", "Published"],
      ["#/creator/rejected", "❌", "Rejected"], ["#/creator/analytics", "📈", "Video Analytics"], ["#/creator/profile", "🧑‍🎨", "Creator Profile"],
      ["#/creator/settings", "⚙️", "Settings"]
    ],
    moderator: [
      ["#/moderator", "🏠", "Overview"], ["#/moderator/pending", "⏳", "Pending Videos"], ["#/moderator/review", "🔍", "Review Video"],
      ["#/moderator/approved", "✅", "Approved Videos"], ["#/moderator/rejected", "❌", "Rejected Videos"],
      ["#/moderator/reports", "🚩", "Reported Content"], ["#/moderator/verification", "🪪", "Creator Verification"],
      ["#/moderator/history", "🗂️", "Moderation History"]
    ],
    admin: [
      ["#/admin", "🏠", "Overview"], ["#/admin/users", "👥", "Users"], ["#/admin/content", "🎞️", "Content"],
      ["#/admin/reports", "🚩", "Reports"], ["#/admin/audit", "🧾", "Audit Log"], ["#/admin/settings", "⚙️", "Settings"]
    ]
  };

  const ROLE_TITLE = { child: "Kids Zone", parent: "Parent Dashboard", creator: "Creator Studio", moderator: "Moderation Desk", admin: "Super Admin" };
  const ROLE_ICON = { child: "🧒", parent: "👨‍👩‍👧", creator: "🎨", moderator: "🛡️", admin: "🧠" };

  // Renders the sidebar + main area into `el`, then calls `body(mainEl)` to fill the content.
  function layout(el, role, activeHash, body) {
    const user = MiniAuth.currentUser();
    const links = (NAV[role] || []).map(([h, ic, label]) =>
      `<a href="${h}" data-nav class="${activeHash === h ? "active" : ""}"><span>${ic}</span>${esc(label)}</a>`
    ).join("");
    el.innerHTML = `
      <div class="dash">
        <aside class="sidebar glass" id="sidebar" style="border-radius:0">
          <a class="brand" href="#/" style="margin-bottom:18px"><span>🐰</span> MiniTok</a>
          <div class="hint" style="margin:0 0 10px 14px">${ROLE_ICON[role] || ""} ${esc(ROLE_TITLE[role] || "Dashboard")}</div>
          ${links}
          <a href="#/" style="margin-top:14px"><span>🌐</span>View public site</a>
          <a href="#" id="logout-btn" style="color:#d6336c"><span>🚪</span>Log out</a>
        </aside>
        <main class="dash-main">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm mobile-menu-btn" id="menu-btn" aria-label="Open menu">☰ Menu</button>
            <div style="margin-left:auto;display:flex;align-items:center;gap:10px">
              <span class="hint">Signed in as <strong>${esc(user ? user.name : "")}</strong></span>
            </div>
          </div>
          <div id="dash-content"></div>
        </main>
      </div>`;
    el.querySelector("#menu-btn").onclick = () => el.querySelector("#sidebar").classList.toggle("open");
    el.querySelector("#logout-btn").onclick = e => {
      e.preventDefault();
      MiniAuth.logout();
      MiniUI.toast("See you soon! 👋");
      location.hash = "#/login";
    };
    body(el.querySelector("#dash-content"));
  }

  function pageHead(title, subtitle, actionsHtml) {
    return `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px">
      <div><h1 style="margin:0 0 4px;font-size:clamp(22px,3vw,30px)">${esc(title)}</h1>
      ${subtitle ? `<p class="hint" style="margin:0">${esc(subtitle)}</p>` : ""}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${actionsHtml || ""}</div></div>`;
  }

  function statCard(label, value, icon, color) {
    return `<div class="stat" style="${color ? "border-top:5px solid " + color : ""}">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">${esc(label)}</span><span style="font-size:22px">${icon || ""}</span></div>
      <div class="num">${esc(String(value))}</div></div>`;
  }

  function emptyState(icon, text) {
    return `<div class="empty"><div class="big">${icon || "🧸"}</div><p>${esc(text || "Nothing here yet.")}</p></div>`;
  }

  // Simple table builder: columns = [{label, render(row)}], rows = array.
  function table(columns, rows, emptyText) {
    if (!rows.length) return emptyState("📭", emptyText || "No records yet.");
    return `<div class="table-wrap"><table><thead><tr>${columns.map(c => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r => `<tr>${columns.map(c => `<td>${c.render(r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  // Thumbnail-with-title row used in many lists.
  function videoRow(v) {
    return `<div style="display:flex;align-items:center;gap:12px">
      <div style="width:44px;height:44px;border-radius:12px;background:linear-gradient(160deg,var(--sky),var(--lavender));display:flex;align-items:center;justify-content:center;font-size:22px">${esc(v.thumb || "🎬")}</div>
      <div><strong>${esc(v.title)}</strong><div class="hint">${esc(MiniDB.catName(v.category))}</div></div></div>`;
  }

  function ownVideos(creatorId) {
    return MiniDB.get().videos.filter(v => v.creatorId === creatorId);
  }

  window.MiniDash = { NAV, layout, pageHead, statCard, emptyState, table, videoRow, ownVideos, ROLE_TITLE };
})();