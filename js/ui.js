/* Shared UI helpers: toasts, modals, escaping, pagination, confirm dialogs. */
(function () {
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(msg, type) {
    const wrap = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " error" : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function modal(title, bodyHtml, actions) {
    return new Promise(resolve => {
      const root = document.getElementById("modal-root");
      root.innerHTML = `
        <div class="modal-backdrop" role="dialog" aria-modal="true">
          <div class="modal">
            <h3>${esc(title)}</h3>
            <div class="modal-body">${bodyHtml}</div>
            <div class="modal-actions" id="modal-actions"></div>
          </div>
        </div>`;
      const act = document.getElementById("modal-actions");
      const close = val => { root.innerHTML = ""; resolve(val); };
      (actions || [{ label: "OK", value: true, cls: "btn-sky" }]).forEach(a => {
        const b = document.createElement("button");
        b.className = "btn " + (a.cls || "");
        b.textContent = a.label;
        b.onclick = () => close(a.value);
        act.appendChild(b);
      });
    });
  }

  function confirmDialog(message) {
    return modal("Are you sure?", `<p>${esc(message)}</p>`, [
      { label: "Cancel", value: false, cls: "btn-ghost" },
      { label: "Yes, continue", value: true, cls: "btn-danger" }
    ]);
  }

  function paginate(items, page, perPage) {
    const total = Math.max(1, Math.ceil(items.length / perPage));
    const p = Math.min(Math.max(1, page), total);
    return { slice: items.slice((p - 1) * perPage, p * perPage), page: p, total };
  }

  function pagerHtml(page, total, prefix) {
    if (total <= 1) return "";
    let h = `<div class="pager">`;
    h += `<button class="btn btn-sm btn-ghost" data-pg="${prefix}:${page - 1}" ${page <= 1 ? "disabled" : ""}>‹ Prev</button>`;
    h += `<span class="hint">Page ${page} of ${total}</span>`;
    h += `<button class="btn btn-sm btn-ghost" data-pg="${prefix}:${page + 1}" ${page >= total ? "disabled" : ""}>Next ›</button></div>`;
    return h;
  }

  function fmtDate(t) {
    return new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function fmtMin(sec) { return Math.round(sec / 60) + " min"; }

  function statusBadge(s) {
    const map = { published: "badge", pending: "badge badge-warn", draft: "badge badge-info", rejected: "badge badge-bad", removed: "badge badge-bad", submitted: "badge badge-warn", approved: "badge" };
    return `<span class="${map[s] || "badge"}">${esc(s)}</span>`;
  }

  // Thumbnail image if the video has one, otherwise the emoji. Used by every video card.
  function thumbHtml(v) {
    if (v.thumbImg) {
      return `<img src="${esc(v.thumbImg)}" alt="${esc(v.title)} thumbnail" loading="lazy" onerror="this.remove()">`;
    }
    return `<span>${esc(v.thumb || "🎬")}</span>`;
  }

  function videoCard(v) {
    return `<div class="video-card" data-open="${esc(v.id)}" tabindex="0" role="button" aria-label="Play ${esc(v.title)}">
      <div class="thumb">${thumbHtml(v)}<span class="badge" style="position:absolute;top:8px;left:8px">${v.age}+</span></div>
      <div class="video-meta"><h4>${esc(v.title)}</h4><p>${esc(MiniDB.catName(v.category))} · ${v.views || 0} views</p></div>
    </div>`;
  }

  window.MiniUI = { esc, toast, modal, confirmDialog, paginate, pagerHtml, fmtDate, fmtMin, statusBadge, videoCard, thumbHtml };
})();