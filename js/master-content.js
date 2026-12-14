/* Super Admin console part 2: video management, platform content and the audit log viewer.
   Shares helpers with master.js via window.MiniMaster. */
(function () {
  const esc = MiniUI.esc;
  const M = window.MiniMaster;

  // ---------- VIDEO MANAGEMENT ----------
  M.page("master/videos", "Video management", "Approve, reject, edit, unpublish or delete any video", (b) => {
    const db = MiniDB.get();
    const f = window.__mVidStatus || "all";
    const list = db.videos.filter(v => f === "all" || v.status === f);
    b.innerHTML = `
      <nav class="adm-tabs" aria-label="Super Admin sections">
        ${[["#/master/dashboard", "📊 Overview"], ["#/master/users", "👥 Users"], ["#/master/directory", "📇 Directory"],
           ["#/master/roles", "🔐 Roles"], ["#/master/videos", "🎞️ Videos"], ["#/master/content", "💬 Content"], ["#/master/audit", "🧾 Audit log"]]
          .map(([h, t]) => `<a class="adm-tab ${h === "#/master/videos" ? "active" : ""}" href="${h}" data-go="${h}">${t}</a>`).join("")}
      </nav>
      <div class="toolbar">
        <select class="input" id="vf" style="max-width:200px" aria-label="Filter by status">
          ${["all", "published", "pending", "draft", "rejected"].map(s => `<option value="${s}" ${f === s ? "selected" : ""}>${s === "all" ? "All statuses" : s}</option>`).join("")}
        </select>
      </div>
      ${MiniDash.table([
        { label: "Video", render: v => `<div style="display:flex;align-items:center;gap:12px">${v.thumbImg ? `<img src="${esc(v.thumbImg)}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover">` : `<span style="font-size:22px">${esc(v.thumb || "🎬")}</span>`}${MiniDash.videoRow(v)}</div>` },
        { label: "Status", render: v => MiniUI.statusBadge(v.status) },
        { label: "Views", render: v => esc(String(v.views || 0)) },
        { label: "Creator", render: v => esc((db.users.find(u => u.id === v.creatorId) || {}).name || "unknown") },
        { label: "Actions", render: v => `<div class="row-actions">
          ${v.status !== "published" ? `<button class="adm-act" data-vst="published:${esc(v.id)}" title="Approve / publish" aria-label="Publish ${esc(v.title)}">✅</button>` : ""}
          ${v.status !== "rejected" ? `<button class="adm-act" data-vst="rejected:${esc(v.id)}" title="Reject (moderation override)" aria-label="Reject ${esc(v.title)}">❌</button>` : ""}
          ${v.status === "published" ? `<button class="adm-act" data-vst="draft:${esc(v.id)}" title="Unpublish" aria-label="Unpublish ${esc(v.title)}">⬇️</button>` : ""}
          <button class="adm-act" data-vedit="${esc(v.id)}" title="Edit title, description, category and thumbnail" aria-label="Edit ${esc(v.title)}">✏️</button>
          <button class="adm-act" data-vdel="${esc(v.id)}" title="Delete video" aria-label="Delete ${esc(v.title)}">🗑️</button>
        </div>` }
      ], list, "No videos match this filter.")}`;

    b.querySelector("#vf").addEventListener("change", e => { window.__mVidStatus = e.target.value; MiniRouter.render(); });

    // Status changes made here are moderation overrides and always audited.
    b.querySelectorAll("[data-vst]").forEach(x => x.onclick = async () => {
      const [status, id] = x.getAttribute("data-vst").split(":");
      const v = db.videos.find(y => y.id === id);
      if (!v) return;
      const ok = await MiniUI.confirmDialog(`Set "${v.title}" to ${status}? This is recorded as a Super Admin moderation override.`);
      if (!ok) return;
      const prev = v.status;
      v.status = status;
      if (status === "published") v.publishedAt = Date.now();
      M.logChange("moderation_override", `"${v.title}": ${prev} → ${status} (Super Admin override)`);
      if (v.creatorId) MiniDB.notify(v.creatorId, `Your video "${v.title}" was set to ${status} by the platform owner.`);
      MiniDB.save();
      MiniUI.toast("Video updated ✅");
      MiniRouter.render();
    });

    b.querySelectorAll("[data-vedit]").forEach(x => x.onclick = () => {
      const v = db.videos.find(y => y.id === x.getAttribute("data-vedit"));
      if (!v) return;
      MiniUI.modal("Edit video", `
        <div class="field"><label for="ve-t">Title</label><input class="input" id="ve-t" value="${esc(v.title)}"></div>
        <div class="field"><label for="ve-d">Description</label><textarea class="input" id="ve-d">${esc(v.desc || "")}</textarea></div>
        <div class="field"><label for="ve-c">Category</label><select class="input" id="ve-c">${MiniDB.CATEGORIES.map(c => `<option value="${c.id}" ${v.category === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
        <div class="field"><label for="ve-h">Hashtags (comma separated)</label><input class="input" id="ve-h" value="${esc((v.hashtags || []).join(", "))}"></div>
        <div class="field"><label for="ve-th">Thumbnail emoji</label><input class="input" id="ve-th" value="${esc(v.thumb || "🎬")}" maxlength="4"></div>
        <div class="field"><label for="ve-ti">Thumbnail image URL</label><input class="input" id="ve-ti" type="url" value="${esc(v.thumbImg || "")}"></div>`,
        [{ label: "Cancel", value: false, cls: "btn-ghost" }, { label: "Save video", value: true, cls: "btn-mint" }]).then(saveIt => {
          if (!saveIt) return;
          const title = document.getElementById("ve-t").value.trim();
          if (!title) return MiniUI.toast("Title cannot be empty.", "error");
          const before = { title: v.title, category: v.category };
          v.title = title;
          v.desc = document.getElementById("ve-d").value.trim();
          v.category = document.getElementById("ve-c").value;
          v.hashtags = document.getElementById("ve-h").value.split(",").map(s => s.trim()).filter(Boolean);
          v.thumb = document.getElementById("ve-th").value || "🎬";
          v.thumbImg = document.getElementById("ve-ti").value.trim();
          M.logChange("video_edited", `"${before.title}" → "${v.title}" (${before.category} → ${v.category})`);
          MiniDB.save();
          MiniUI.toast("Video saved ✅");
          MiniRouter.render();
        });
    });

    b.querySelectorAll("[data-vdel]").forEach(x => x.onclick = async () => {
      const v = db.videos.find(y => y.id === x.getAttribute("data-vdel"));
      if (!v) return;
      const ok = await MiniUI.confirmDialog(`Permanently delete "${v.title}"? This cannot be undone.`);
      if (!ok) return;
      db.videos = db.videos.filter(y => y.id !== v.id);
      M.logChange("video_deleted", v.title);
      MiniDB.save();
      MiniUI.toast("Video deleted 🗑️");
      MiniRouter.render();
    });
  });

  // ---------- PLATFORM CONTENT: COMMENTS, REPORTS, NOTIFICATIONS ----------
  M.page("master/content", "Platform content", "Comments, reports and notifications across the whole platform", (b) => {
    const db = MiniDB.get();
    const nameOf = id => (db.users.find(u => u.id === id) || {}).name || "Unknown user";
    b.innerHTML = `
      <nav class="adm-tabs" aria-label="Super Admin sections">
        ${[["#/master/dashboard", "📊 Overview"], ["#/master/users", "👥 Users"], ["#/master/directory", "📇 Directory"],
           ["#/master/roles", "🔐 Roles"], ["#/master/videos", "🎞️ Videos"], ["#/master/content", "💬 Content"], ["#/master/audit", "🧾 Audit log"]]
          .map(([h, t]) => `<a class="adm-tab ${h === "#/master/content" ? "active" : ""}" href="${h}" data-go="${h}">${t}</a>`).join("")}
      </nav>
      <h2 class="section-title">💬 Comments (${db.comments.length})</h2>
      ${MiniDash.table([
        { label: "Author", render: c => esc(nameOf(c.userId)) },
        { label: "Message", render: c => `<strong>${esc(c.text)}</strong>` },
        { label: "Status", render: c => c.approved ? MiniUI.statusBadge("approved") : `<span class="badge badge-warn">awaiting review</span>` },
        { label: "Actions", render: c => `<div class="row-actions">
          ${c.approved ? `<button class="btn btn-sm btn-ghost" data-cun="${esc(c.id)}">Unapprove</button>` : `<button class="btn btn-sm btn-mint" data-cok="${esc(c.id)}">Approve</button>`}
          <button class="btn btn-sm btn-danger" data-cdel="${esc(c.id)}">Delete</button></div>` }
      ], db.comments.slice(0, 30), "No comments yet.")}
      <h2 class="section-title">🚩 Reports (${db.reports.length})</h2>
      ${MiniDash.table([
        { label: "Report", render: r => esc(r.message || r.type || "Report") },
        { label: "Status", render: r => MiniUI.statusBadge(r.status || "open") },
        { label: "Date", render: r => MiniUI.fmtDate(r.at) },
        { label: "Actions", render: r => r.status !== "closed" ? `<button class="btn btn-sm btn-mint" data-rcl="${esc(r.id)}">Close report</button>` : "—" }
      ], db.reports.slice(0, 30), "No reports yet.")}
      <h2 class="section-title">🔔 Recent notifications</h2>
      ${MiniDash.table([
        { label: "To", render: n => esc(nameOf(n.userId)) },
        { label: "Message", render: n => esc(n.message) },
        { label: "Date", render: n => MiniUI.fmtDate(n.at) }
      ], db.notifications.slice(0, 15), "No notifications yet.")}`;

    const save = () => { MiniDB.save(); MiniRouter.render(); };
    b.querySelectorAll("[data-cok]").forEach(x => x.onclick = () => {
      const c = db.comments.find(y => y.id === x.dataset.cok);
      if (c) { c.approved = true; M.logChange("comment_approved", c.text); MiniUI.toast("Comment approved ✅"); save(); }
    });
    b.querySelectorAll("[data-cun]").forEach(x => x.onclick = () => {
      const c = db.comments.find(y => y.id === x.dataset.cun);
      if (c) { c.approved = false; M.logChange("comment_unapproved", c.text); MiniUI.toast("Comment hidden."); save(); }
    });
    b.querySelectorAll("[data-cdel]").forEach(x => x.onclick = async () => {
      const ok = await MiniUI.confirmDialog("Delete this comment permanently?");
      if (!ok) return;
      db.comments = db.comments.filter(y => y.id !== x.dataset.cdel);
      M.logChange("comment_deleted", "comment removed by Super Admin");
      MiniUI.toast("Comment deleted 🗑️");
      save();
    });
    b.querySelectorAll("[data-rcl]").forEach(x => x.onclick = () => {
      const r = db.reports.find(y => y.id === x.dataset.rcl);
      if (r) { r.status = "closed"; M.logChange("report_closed", r.message || r.type); MiniUI.toast("Report closed ✅"); save(); }
    });
  });

  // ---------- AUDIT LOG VIEWER (immutable, search + filter) ----------
  M.page("master/audit", "Security & audit log", "Every administrative action, with search and filters", (b) => {
    const db = MiniDB.get();
    const q = (window.__mAuditQ || "").toLowerCase();
    const af = window.__mAuditAction || "all";
    const actions = Array.from(new Set(db.audit.map(a => a.action))).sort();
    const list = db.audit.filter(a =>
      (!q || (a.detail || "").toLowerCase().includes(q) || (a.actorId || "").toLowerCase().includes(q) || a.action.toLowerCase().includes(q)) &&
      (af === "all" || a.action === af)
    );
    const pg = MiniUI.paginate(list, (window.__pages || {}).maudit || 1, 20);
    window.__pages = window.__pages || {}; window.__pages.maudit = pg.page;
    b.innerHTML = `
      <nav class="adm-tabs" aria-label="Super Admin sections">
        ${[["#/master/dashboard", "📊 Overview"], ["#/master/users", "👥 Users"], ["#/master/directory", "📇 Directory"],
           ["#/master/roles", "🔐 Roles"], ["#/master/videos", "🎞️ Videos"], ["#/master/content", "💬 Content"], ["#/master/audit", "🧾 Audit log"]]
          .map(([h, t]) => `<a class="adm-tab ${h === "#/master/audit" ? "active" : ""}" href="${h}" data-go="${h}">${t}</a>`).join("")}
      </nav>
      <div class="toolbar">
        <input class="input" id="aq" placeholder="Search action, detail or actor…" value="${esc(window.__mAuditQ || "")}" aria-label="Search audit log">
        <select class="input" id="aa" style="max-width:220px" aria-label="Filter by action">
          <option value="all">All actions</option>
          ${actions.map(a => `<option value="${esc(a)}" ${af === a ? "selected" : ""}>${esc(a)}</option>`).join("")}
        </select>
      </div>
      ${MiniDash.table([
        { label: "When", render: a => MiniUI.fmtDate(a.at) },
        { label: "Action", render: a => `<span class="badge badge-info">${esc(a.action)}</span>` },
        { label: "Detail", render: a => esc(a.detail || "—") },
        { label: "Actor", render: a => { const u = db.users.find(x => x.id === a.actorId); return esc(u ? u.name + " (" + u.id + ")" : a.actorId || "system"); } }
      ], pg.slice, "No audit entries match your search.")}
      ${MiniUI.pagerHtml(pg.page, pg.total, "maudit")}
      <p class="hint" style="margin-top:10px">🔒 This log is append-only: entries record the actor, the affected account and the before → after status of every change.</p>`;
    b.querySelector("#aq").addEventListener("input", e => { window.__mAuditQ = e.target.value; window.__pages.maudit = 1; MiniRouter.render(); });
    b.querySelector("#aa").addEventListener("change", e => { window.__mAuditAction = e.target.value; window.__pages.maudit = 1; MiniRouter.render(); });
  });
})();