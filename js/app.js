/* App bootstrap: loader, 3D background, global click handling, and the router start. */
(function () {
  function startBackground() {
    const canvas = document.getElementById("bg3d");
    if (!canvas || !window.THREE || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (canvas.dataset.started) return;
    canvas.dataset.started = "1";
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.z = 8;
    const colors = [0xc9b8f5, 0x9fd8f5, 0xb5ecd6, 0xffd7bf, 0xffec9e];
    const shapes = [];
    for (let i = 0; i < 14; i++) {
      const geo = i % 2 ? new THREE.SphereGeometry(0.35, 24, 24) : new THREE.IcosahedronGeometry(0.4, 0);
      const mat = new THREE.MeshPhongMaterial({ color: colors[i % colors.length], shininess: 60, transparent: true, opacity: 0.8 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 4);
      m.userData.speed = 0.002 + Math.random() * 0.004;
      scene.add(m);
      shapes.push(m);
    }
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const light = new THREE.DirectionalLight(0xffffff, 0.6);
    light.position.set(3, 5, 5);
    scene.add(light);

    function resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener("resize", resize);

    (function tick() {
      shapes.forEach(s => { s.rotation.y += s.userData.speed * 4; s.position.y += Math.sin(Date.now() * 0.001 + s.id) * 0.0015; });
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    })();
  }

  // Delegated clicks: video cards, pagination, and any element with data-go.
  document.addEventListener("click", e => {
    const open = e.target.closest("[data-open]");
    if (open) {
      const id = open.getAttribute("data-open");
      const list = (window.__playlist || []).length ? window.__playlist : MiniDB.get().videos.filter(v => v.status === "published");
      MiniPlayer.open(list, id);
      return;
    }
    const pg = e.target.closest("[data-pg]");
    if (pg && !pg.disabled) {
      const [prefix, page] = pg.getAttribute("data-pg").split(":");
      window.__pages = window.__pages || {};
      window.__pages[prefix] = Number(page);
      MiniRouter.render();
      return;
    }
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); MiniRouter.go(go.getAttribute("data-go")); }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("[data-open]")) e.target.click();
  });

  // Three.js is an ES module, so it may arrive after this script runs.
  window.addEventListener("minitok-three-ready", startBackground);

  window.addEventListener("load", () => {
    MiniDB.get();
    MiniRouter.render();
    startBackground();
    setTimeout(() => document.getElementById("loader").classList.add("hide"), 700);
  });
})();