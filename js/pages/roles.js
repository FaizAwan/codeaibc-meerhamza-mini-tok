/* Creator, Moderator and Super Admin dashboards plus their sidebar pages.
   Uses the shared MiniDash.layout and the existing MiniDB data; nothing is duplicated from other pages. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

  // Sidebar hash -> route name used for the active highlight and the page itself.
  function activeLink(route) {
    const parts = route.split("/");
    return parts.length === 2 && parts[1] === "dashboard" ? "#/" + parts[0] : "#/" + route;
  }

  function page(role, route, title, subtitle, render) {
    R(route, { perm: role }, (el) => {
      MiniDash.layout(el, role, activeLink(route), (main) => {
        main.innerHTML = MiniDash.pageHead(title, subtitle) + `<div id="pbody"></div>`;
        render(main.querySelector("#pbody"), MiniAuth.currentUser());
      });
    });
  }

  function videosBy(status) {
    return MiniDB.get().videos.filter(v => !status || v.status === status);
  }

  function setStatus(videoId, status, note) {
    const db = MiniDB.get();
    const v = db.videos.find(x => x.id === videoId);
    if (!v) return;
    v.status = status;
    if (status === "published") { v.publishedAt = Date.now(); }
    MiniDB.audit("video_" + status, v.title);
    if (v.creatorId) MiniDB.notify(v.creatorId, "Your video \"" + v.title + "\" was " + status + (note ? ": " + note : "."));
    MiniDB.save();
    MiniUI.toast("Video " + status + " ✅");
    MiniRouter.render();
  }

  // Thumbnail preview shown inside tables and review cards.
  function thumbPreview(v) {
    return v.thumbImg
      ? `<img src="${esc(v.thumbImg)}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover">`
      : `<span style="font-size:22px">${esc(v.thumb || "🎬")}</span>`;
  }

  // ---------- CSV EXPORT ----------
  // Turns rows of plain values into a CSV file and downloads it in the browser.
  function csvCell(val) {
    const s = String(val == null ? "" : val);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function downloadCsv(filename, headers, rows) {
    const csv = [headers.map(csvCell).join(",")]
      .concat(rows.map(r => r.map(csvCell).join(",")))
      .join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    MiniDB.audit("csv_export", filename);
    MiniUI.toast("Exported " + filename + " 📄");
  }

  // ---------- CREATOR ----------
  const CR = "creator";
  page(CR, "creator/dashboard", "Creator Studio", "Your videos and how they are doing", (b, user) => {
    const mine = MiniDash.ownVideos(user.id);
    const views = mine.reduce((a, v) => a + (v.views || 0), 0);
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:18px">
        ${MiniDash.statCard("My videos", mine.length, "🎬", "#9fd8f5")}
        ${MiniDash.statCard("Published", mine.filter(v => v.status === "published").length, "🌟", "#b5ecd6")}
        ${MiniDash.statCard("Pending", mine.filter(v => v.status === "pending").length, "⏳", "#ffec9e")}
        ${MiniDash.statCard("Total views", views, "👀", "#ffd7bf")}
      </div>
      <div class="two-col">
        <div class="chart-card"><h3 style="margin-top:0">Views by video</h3><canvas id="cr-chart"></canvas></div>
        <div class="card"><h3 style="margin-top:0">Quick actions</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="btn btn-sky btn-sm" href="#/creator/upload" data-go="#/creator/upload">Upload video</a>
            <a class="btn btn-mint btn-sm" href="#/creator/videos" data-go="#/creator/videos">My videos</a>
            <a class="btn btn-yellow btn-sm" href="#/creator/analytics" data-go="#/creator/analytics">Analytics</a>
          </div></div>
      </div>`;
    MiniCharts.bar("cr-chart", mine.map(v => v.title), mine.map(v => v.views || 0), "Views");
  });

  page(CR, "creator/upload", "Upload video", "Add a new video and its front thumbnail", (b, user) => {
    b.innerHTML = `
      <form class="card" id="up-form" style="max-width:560px">
        <div class="field"><label for="ut">Title</label><input class="input" id="ut" required></div>
        <div class="field"><label for="uc">Category</label>
          <select class="input" id="uc">${MiniDB.CATEGORIES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div>
        <div class="field"><label for="ua">Suitable age</label><input class="input" id="ua" type="number" min="2" max="12" value="4" required></div>
        <div class="field"><label for="ud">Description</label><textarea class="input" id="ud"></textarea></div>
        <div class="field"><label for="uti">Thumbnail image URL (optional)</label><input class="input" id="uti" type="url" placeholder="https://example.com/thumb.jpg"></div>
        <div class="field"><label for="uth">Fallback emoji</label><input class="input" id="uth" value="🎬" maxlength="4"></div>
        <div id="up-preview" class="hint" style="margin-bottom:12px"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-mint" type="submit" name="act" value="submit">Submit for review</button>
          <button class="btn btn-ghost" type="button" id="up-draft">Save draft</button>
        </div>
      </form>`;

    // Live preview of the thumbnail as the creator types the URL.
    const urlInput = b.querySelector("#uti");
    urlInput.addEventListener("input", () => {
      const u = urlInput.value.trim();
      b.querySelector("#up-preview").innerHTML = u
        ? `<img src="${esc(u)}" alt="Thumbnail preview" style="width:120px;height:160px;object-fit:cover;border-radius:14px;box-shadow:var(--shadow)">`
        : "";
    });

    const save = status => {
      const title = b.querySelector("#ut").value.trim();
      if (!title) return MiniUI.toast("Please add a title.", "error");
      MiniDB.get().videos.push({
        id: MiniDB.uid("v"), title, category: b.querySelector("#uc").value, age: Number(b.querySelector("#ua").value),
        status, creatorId: user.id, views: 0, watch: 0, desc: b.querySelector("#ud").value.trim(),
        thumb: b.querySelector("#uth").value || "🎬", thumbImg: urlInput.value.trim(), url: ""
      });
      MiniDB.audit("video_uploaded", title, user.id);
      MiniDB.save();
      MiniUI.toast(status === "draft" ? "Draft saved 📝" : "Sent for review ⏳");
      MiniRouter.go(status === "draft" ? "#/creator/drafts" : "#/creator/pending");
    };
    b.querySelector("#up-form").addEventListener("submit", e => { e.preventDefault(); save("pending"); });
    b.querySelector("#up-draft").onclick = () => save("draft");
  });

  function creatorList(route, title, sub, status) {
    page(CR, route, title, sub, (b, user) => {
      const list = MiniDash.ownVideos(user.id).filter(v => !status || v.status === status);
      b.innerHTML = MiniDash.table([
        { label: "Video", render: v => `<div style="display:flex;align-items:center;gap:12px">${thumbPreview(v)}${MiniDash.videoRow(v)}</div>` },
        { label: "Status", render: v => MiniUI.statusBadge(v.status) },
        { label: "Views", render: v => v.views || 0 },
        { label: "Age", render: v => v.age + "+" }
      ], list, "Nothing here yet.");
    });
  }
  creatorList("creator/videos", "My videos", "Everything you have uploaded", null);
  creatorList("creator/drafts", "Draft videos", "Unfinished uploads", "draft");
  creatorList("creator/pending", "Pending approval", "Waiting for a moderator", "pending");
  creatorList("creator/published", "Published", "Live for children to watch", "published");
  creatorList("creator/rejected", "Rejected", "Needs changes before publishing", "rejected");

  page(CR, "creator/analytics", "Video analytics", "How your videos perform", (b, user) => {
    const mine = MiniDash.ownVideos(user.id);
    b.innerHTML = `<div class="chart-card"><canvas id="an-chart"></canvas></div>`;
    MiniCharts.doughnut("an-chart", mine.map(v => v.title), mine.map(v => v.views || 0));
  });

  page(CR, "creator/profile", "Creator profile", "How parents see you", (b, user) => {
    b.innerHTML = `<div class="card" style="max-width:520px">
      <div class="switch-row"><span>Name</span><strong>${esc(user.name)}</strong></div>
      <div class="switch-row"><span>Email</span><strong>${esc(user.email)}</strong></div>
      <div class="switch-row"><span>Role</span><strong>Creator</strong></div></div>`;
  });

  page(CR, "creator/settings", "Creator settings", "Account and logout", (b) => {
    b.innerHTML = `<div class="card" style="max-width:520px"><button class="btn btn-danger" id="cr-logout">🚪 Log out</button></div>`;
    b.querySelector("#cr-logout").onclick = () => { MiniAuth.logout(); MiniUI.toast("Logged out 👋"); MiniRouter.go("#/login"); };
  });

  // ---------- MODERATOR ----------
  const MO = "moderator";
  page(MO, "moderator/dashboard", "Moderation Desk", "Review videos and keep MiniTok safe", (b) => {
    const db = MiniDB.get();
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:18px">
        ${MiniDash.statCard("Pending", videosBy("pending").length, "⏳", "#ffec9e")}
        ${MiniDash.statCard("Approved", videosBy("published").length, "✅", "#b5ecd6")}
        ${MiniDash.statCard("Rejected", videosBy("rejected").length, "❌", "#ffb4b4")}
        ${MiniDash.statCard("Open reports", db.reports.filter(r => r.status !== "closed").length, "🚩", "#ffd7bf")}
      </div>
      <div class="card"><h3 style="margin-top:0">Next steps</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn btn-sky btn-sm" href="#/moderator/pending" data-go="#/moderator/pending">Review pending</a>
          <a class="btn btn-mint btn-sm" href="#/moderator/reports" data-go="#/moderator/reports">Reported content</a>
        </div></div>`;
  });

  function reviewRows(list) {
    return MiniDash.table([
      { label: "Video", render: v => `<div style="display:flex;align-items:center;gap:12px">${thumbPreview(v)}${MiniDash.videoRow(v)}</div>` },
      { label: "Status", render: v => MiniUI.statusBadge(v.status) },
      { label: "Age", render: v => v.age + "+" },
      { label: "Actions", render: v => `<div class="row-actions">
        <button class="btn btn-sm btn-mint" data-approve="${v.id}">Approve</button>
        <button class="btn btn-sm btn-danger" data-reject="${v.id}">Reject</button></div>` }
    ], list, "Nothing to show here.");
  }

  function bindReview(b) {
    b.querySelectorAll("[data-approve]").forEach(x => x.onclick = () => setStatus(x.dataset.approve, "published"));
    b.querySelectorAll("[data-reject]").forEach(x => x.onclick = () => setStatus(x.dataset.reject, "rejected", "not suitable for children"));
  }

  page(MO, "moderator/pending", "Pending videos", "Waiting for review", (b) => {
    b.innerHTML = reviewRows(videosBy("pending"));
    bindReview(b);
  });

  page(MO, "moderator/review", "Review video", "Check each video before it goes live", (b) => {
    const next = videosBy("pending")[0];
    b.innerHTML = next
      ? `<div class="card" style="max-width:520px;text-align:center">
          <div style="width:180px;height:240px;margin:0 auto 12px;border-radius:18px;overflow:hidden;background:linear-gradient(160deg,var(--sky),var(--lavender));display:flex;align-items:center;justify-content:center;font-size:64px">${next.thumbImg ? `<img src="${esc(next.thumbImg)}" alt="${esc(next.title)} thumbnail" style="width:100%;height:100%;object-fit:cover">` : esc(next.thumb || "🎬")}</div>
          <h2>${esc(next.title)}</h2><p class="hint">${esc(MiniDB.catName(next.category))} · ${next.age}+</p><p>${esc(next.desc || "")}</p>
          <div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-mint" data-approve="${next.id}">Approve</button>
          <button class="btn btn-danger" data-reject="${next.id}">Reject</button></div></div>`
      : MiniDash.emptyState("🎉", "All caught up! No videos to review.");
    bindReview(b);
  });

  page(MO, "moderator/approved", "Approved videos", "Live videos", (b) => {
    b.innerHTML = reviewRows(videosBy("published"));
  });

  page(MO, "moderator/rejected", "Rejected videos", "Videos not allowed", (b) => {
    b.innerHTML = reviewRows(videosBy("rejected"));
  });

  page(MO, "moderator/reports", "Reported content", "Reports from parents and children", (b) => {
    const db = MiniDB.get();
    b.innerHTML = MiniDash.table([
      { label: "Report", render: r => esc(r.message || r.type || "Report") },
      { label: "Status", render: r => MiniUI.statusBadge(r.status || "open") },
      { label: "Date", render: r => MiniUI.fmtDate(r.at) }
    ], db.reports, "No reports right now. 🌈");
  });

  page(MO, "moderator/verification", "Creator verification", "Creators waiting to be verified", (b) => {
    const creators = MiniDB.get().users.filter(u => u.role === "creator");
    b.innerHTML = MiniDash.table([
      { label: "Creator", render: u => esc(u.name) },
      { label: "Email", render: u => esc(u.email) },
      { label: "Verified", render: u => u.verified ? MiniUI.statusBadge("approved") : `<span class="badge badge-warn">pending</span>` }
    ], creators, "No creators yet.");
  });

  page(MO, "moderator/history", "Moderation history", "Recent review actions", (b) => {
    b.innerHTML = MiniDash.table([
      { label: "When", render: a => MiniUI.fmtDate(a.at) },
      { label: "Action", render: a => esc(a.action) },
      { label: "Detail", render: a => esc(a.detail) }
    ], MiniDB.get().audit.slice(0, 50), "No moderation actions yet.");
  });

  // ---------- SUPER ADMIN ----------
  const AD = "admin";
  page(AD, "admin/dashboard", "Super Admin", "Platform overview", (b) => {
    const db = MiniDB.get();
    b.innerHTML = `
      <div class="stats-grid" style="margin-bottom:18px">
        ${MiniDash.statCard("Users", db.users.length, "👥", "#9fd8f5")}
        ${MiniDash.statCard("Videos", db.videos.length, "🎞️", "#b5ecd6")}
        ${MiniDash.statCard("Pending", videosBy("pending").length, "⏳", "#ffec9e")}
        ${MiniDash.statCard("Open reports", db.reports.filter(r => r.status !== "closed").length, "🚩", "#ffd7bf")}
      </div>
      <div class="two-col"><div class="chart-card"><h3 style="margin-top:0">Views by category</h3><canvas id="ad-chart"></canvas></div>
        <div class="card"><h3 style="margin-top:0">Recent activity</h3>
          ${db.audit.slice(0, 5).map(a => `<div class="switch-row"><span>${esc(a.action)}</span><span class="hint">${MiniUI.fmtDate(a.at)}</span></div>`).join("") || `<p class="hint">No activity yet.</p>`}</div></div>`;
    MiniCharts.categoryBars("ad-chart");
  });

  page(AD, "admin/users", "Users", "Every account on MiniTok", (b) => {
    const users = MiniDB.get().users;
    b.innerHTML = `
      <div class="toolbar"><button class="btn btn-sm btn-sky" id="exp-users">📄 Export users CSV</button></div>
      ${MiniDash.table([
        { label: "Name", render: u => esc(u.name) },
        { label: "Email", render: u => esc(u.email) },
        { label: "Role", render: u => esc(u.role) },
        { label: "Verified", render: u => u.verified ? "✅" : "—" }
      ], users, "No users.")}`;
    b.querySelector("#exp-users").onclick = () => downloadCsv("minitok-users.csv",
      ["Name", "Email", "Role", "Verified", "Joined"],
      users.map(u => [u.name, u.email, u.role, u.verified ? "yes" : "no", new Date(u.created || Date.now()).toISOString()]));
  });

  page(AD, "admin/content", "Content", "All videos", (b) => {
    const vids = MiniDB.get().videos;
    b.innerHTML = `
      <div class="toolbar"><button class="btn btn-sm btn-sky" id="exp-vids">📄 Export videos CSV</button></div>
      ${MiniDash.table([
        { label: "Video", render: v => `<div style="display:flex;align-items:center;gap:12px">${thumbPreview(v)}${MiniDash.videoRow(v)}</div>` },
        { label: "Status", render: v => MiniUI.statusBadge(v.status) },
        { label: "Views", render: v => v.views || 0 }
      ], vids, "No videos.")}`;
    b.querySelector("#exp-vids").onclick = () => downloadCsv("minitok-videos.csv",
      ["Title", "Category", "Status", "Views", "Likes", "Age"],
      vids.map(v => [v.title, MiniDB.catName(v.category), v.status, v.views || 0, v.likes || 0, v.age]));
  });

  page(AD, "admin/reports", "Reports", "Reports from across the platform", (b) => {
    b.innerHTML = MiniDash.table([
      { label: "Report", render: r => esc(r.message || r.type || "Report") },
      { label: "Status", render: r => MiniUI.statusBadge(r.status || "open") },
      { label: "Date", render: r => MiniUI.fmtDate(r.at) }
    ], MiniDB.get().reports, "No reports.");
  });

  page(AD, "admin/audit", "Audit log", "Every important action", (b) => {
    b.innerHTML = MiniDash.table([
      { label: "When", render: a => MiniUI.fmtDate(a.at) },
      { label: "Action", render: a => esc(a.action) },
      { label: "Detail", render: a => esc(a.detail) },
      { label: "Actor", render: a => esc(a.actorId) }
    ], MiniDB.get().audit.slice(0, 100), "No audit entries yet.");
  });

  page(AD, "admin/settings", "Platform settings", "Current MiniTok settings", (b) => {
    const s = MiniDB.get().settings;
    b.innerHTML = `<div class="card" style="max-width:520px">
      <div class="switch-row"><span>Site name</span><strong>${esc(s.siteName)}</strong></div>
      <div class="switch-row"><span>Registration open</span><strong>${s.allowRegistration ? "Yes" : "No"}</strong></div>
      <div class="switch-row"><span>Parent approval required</span><strong>${s.requireParentApproval ? "Yes" : "No"}</strong></div>
      <div class="switch-row"><span>Max upload (MB)</span><strong>${s.maxUploadMb}</strong></div></div>`;
  });
})();