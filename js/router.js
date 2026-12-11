/* Hash-based router with role guards. Each page module registers itself with MiniRouter.route(). */
(function () {
  const routes = [];
  const app = () => document.getElementById("app");

  function route(pattern, opts, render) {
    routes.push({ pattern, opts: opts || {}, render });
  }

  function match(hash) {
    const path = (hash || "#/").replace(/^#/, "") || "/";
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

  function render() {
    const hit = match(location.hash);
    const root = app();
    if (!hit) {
      root.innerHTML = `<div class="container-kid empty"><div class="big">🧭</div><h2>Page not found</h2><p><a class="btn" href="#/">Back to home</a></p></div>`;
      return;
    }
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
      console.error(err);
      wrap.innerHTML = `<div class="container-kid empty"><div class="big">🙈</div><p>Something went wrong on this page.</p></div>`;
    }
    window.scrollTo(0, 0);
    document.querySelectorAll("[data-nav]").forEach(a => {
      a.classList.toggle("active", a.getAttribute("href") === "#" + (r.pattern === "" ? "/" : location.hash.slice(1)));
    });
  }

  window.addEventListener("hashchange", render);
  window.MiniRouter = { route, go, render, match };
})();