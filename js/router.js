/* Hash-based router with role guards. Each page module registers itself with MiniRouter.route(). */
(function () {
  const routes = [];
  const app = () => document.getElementById("app");

  function route(pattern, opts, render) {
    routes.push({ pattern, opts: opts || {}, render });
  }

  function match(hash) {
    const path = (hash || "#/").replace(/^#/, "").replace(/^\/+/, "").replace(/\/+$/, "");
    for (const r of routes) {
      const names = [];
      const re = new RegExp("^" + r.pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return "([^/]+)"; }) + "$");
      const m = path.match(re);
      if (m) {
        const params = {};
        names.forEach((n, i) => params[n] = decodeURIComponent(m[i + 1]));
        return { route: r, params, path };
      }
    }
    return null;
  }

  function go(hash) {
    if (location.hash !== hash) location.hash = hash;
    else render();
  }

  // Shown for any unknown URL. Logged-in users get a button back to their own dashboard.
  function notFound(root) {
    const user = MiniAuth.currentUser();
    const home = user ? MiniAuth.homeFor(user.role) : "#/";
    root.innerHTML = `<div class="container-kid empty">
      <div class="big">🧭</div><h2>Page not found</h2>
      <p>This page does not exist. Let's get you back home.</p>
      <a class="btn btn-sky" href="${home}" data-go="${home}">🏠 ${user ? "My dashboard" : "Back to home"}</a></div>`;
  }

  function render() {
    const root = app();
    if (!root) return;

    // Public pages are indexable; admin pages switch this to noindex when they render.
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.appendChild(robots);
    }
    robots.setAttribute("content", "index, follow");

    // Track last activity for the signed-in user (throttled to once per minute).
    const u = MiniAuth.currentUser();
    if (u) {
      const acc = MiniDB.get().users.find(x => x.id === u.id);
      if (acc && (!acc.lastActivity || Date.now() - acc.lastActivity > 60000)) {
        acc.lastActivity = Date.now();
        MiniDB.save();
      }
    }

    const hit = match(location.hash);
    if (!hit) { notFound(root); return; }
    const { route: r, params } = hit;
    const user = MiniAuth.currentUser();
    if (r.opts.guest && user) { location.hash = MiniAuth.homeFor(user.role); return; }
    if (r.opts.perm && !MiniAuth.can(r.opts.perm)) {
      if (!user) { location.hash = "#/login"; return; }
      MiniUI.toast("You do not have access to that page.", "error");
      location.hash = MiniAuth.homeFor(user.role);
      return;
    }
    root.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "page";
    root.appendChild(wrap);
    try {
      r.render(wrap, params);
    } catch (err) {
      console.error("[MiniTok] Page render failed for", location.hash, err);
      wrap.innerHTML = `<div class="container-kid empty"><div class="big">🙈</div>
        <p>Something went wrong on this page.</p>
        <a class="btn btn-sky" href="#/" data-go="#/">🏠 Back to home</a></div>`;
    }
    window.scrollTo(0, 0);
    const current = "#" + (location.hash.slice(1) || "/");
    document.querySelectorAll("[data-nav]").forEach(a => {
      a.classList.toggle("active", a.getAttribute("href") === current);
    });
  }

  window.addEventListener("hashchange", render);
  window.MiniRouter = { route, go, render, match };
})();