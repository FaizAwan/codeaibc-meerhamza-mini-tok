/* Games Zone engine part 2: Memory Matching, Jigsaw Puzzle and Kids Drawing Pad.
   Uses the shared shell from games-zone.js (window.MiniGamesZone). */
(function () {
  const Z = window.MiniGamesZone;
  const esc = MiniUI.esc;

  // ================= MEMORY MATCHING (zone version: difficulty grid sizes) =================
  Z.register("memory", (stage, api) => {
    const SETS = { easy: 6, medium: 8, hard: 12 };
    const EMOJI = ["🐰", "🦊", "🐻", "🐼", "🐸", "🐙", "🦄", "🐢", "🐝", "🦋", "🐳", "🦉"];
    const pairs = SETS[api.diff] || 6;
    const cols = pairs <= 6 ? 4 : pairs <= 8 ? 4 : 6;
    const deck = EMOJI.slice(0, pairs).concat(EMOJI.slice(0, pairs)).sort(() => Math.random() - 0.5);
    let first = null, lock = false, moves = 0, found = 0;

    stage.innerHTML = `
      <p class="hint" style="text-align:center">Find all ${pairs} pairs. Fewer moves = more stars!</p>
      <div class="mm-grid" id="zmm" style="grid-template-columns:repeat(${cols},1fr)" aria-label="Memory board"></div>`;
    const grid = stage.querySelector("#zmm");
    grid.innerHTML = deck.map((e, i) =>
      `<button class="mm-card" data-e="${e}" aria-label="Hidden card"><span class="mm-face">❓</span><span class="mm-face mm-back">${e}</span></button>`).join("");

    grid.querySelectorAll(".mm-card").forEach(card => {
      card.onclick = () => {
        if (lock || api.isPaused() || card.classList.contains("open") || card.classList.contains("done")) return;
        api.sfx("click");
        card.classList.add("open");
        if (!first) { first = card; return; }
        moves++;
        if (first.dataset.e === card.dataset.e) {
          first.classList.add("done"); card.classList.add("done");
          first = null; found++;
          api.setScore(found);
          api.sfx("good");
          if (found === pairs) {
            const perfect = pairs * 2;
            const stars = moves <= perfect + 2 ? 3 : moves <= perfect + 6 ? 2 : 1;
            api.end(true, stars, moves, `You found every pair in <strong>${moves}</strong> moves!`);
          }
        } else {
          lock = true;
          api.sfx("bad");
          const a = first;
          setTimeout(() => { a.classList.remove("open"); card.classList.remove("open"); first = null; lock = false; }, 700);
        }
      };
    });
  });

  // ================= JIGSAW PUZZLE =================
  Z.register("jigsaw", (stage, api) => {
    const N = api.diff === "easy" ? 3 : api.diff === "medium" ? 4 : 5;
    const SIZE = 300;

    // Generate a colourful picture on an offscreen canvas (no external images needed).
    function makePicture() {
      const c = document.createElement("canvas");
      c.width = SIZE; c.height = SIZE;
      const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, SIZE, SIZE);
      g.addColorStop(0, "#9fd8f5"); g.addColorStop(.5, "#c8f4ee"); g.addColorStop(1, "#ffd3d3");
      x.fillStyle = g; x.fillRect(0, 0, SIZE, SIZE);
      x.fillStyle = "#2fbf71"; x.fillRect(0, SIZE * .72, SIZE, SIZE * .28); // grass
      x.fillStyle = "#ffb703"; x.beginPath(); x.arc(SIZE * .78, SIZE * .2, 34, 0, 7); x.fill(); // sun
      const trees = [["🌳", .2], ["🌳", .38], ["🏠", .62]];
      x.font = "64px serif"; x.textAlign = "center";
      trees.forEach(([e, px]) => x.fillText(e, SIZE * px, SIZE * .78));
      x.font = "110px serif";
      x.fillText("🐰", SIZE * .5, SIZE * .62);
      return c.toDataURL("image/png");
    }

    const img = makePicture();
    const total = N * N;
    let order = Array.from({ length: total }, (_, i) => i);
    // Shuffle (keep at least a few tiles out of place).
    do { order.sort(() => Math.random() - .5); } while (order.every((v, i) => v === i));
    let selected = -1, solved = false, moves = 0;

    stage.innerHTML = `
      <p class="hint" style="text-align:center">Drag a tile onto another to swap them — or tap two tiles. ${N}×${N} board.</p>
      <div class="jz-board" id="jz" style="grid-template-columns:repeat(${N},1fr)" aria-label="Jigsaw board"></div>
      <p class="hint" style="text-align:center" id="jz-moves" aria-live="polite">Moves: 0</p>`;
    const board = stage.querySelector("#jz");

    function bg(tileVal) {
      const col = tileVal % N, row = Math.floor(tileVal / N);
      return `background-image:url(${img});background-size:${N * 100}% ${N * 100}%;background-position:${(col * 100) / (N - 1)}% ${(row * 100) / (N - 1)}%`;
    }

    function draw() {
      board.innerHTML = order.map((v, i) =>
        `<button class="jz-tile ${i === selected ? "sel" : ""}" data-i="${i}" style="${bg(v)}" aria-label="Puzzle tile ${i + 1}${i === selected ? ", selected" : ""}"></button>`).join("");
      bind();
    }

    function swap(a, b) {
      [order[a], order[b]] = [order[b], order[a]];
      moves++;
      stage.querySelector("#jz-moves").textContent = "Moves: " + moves;
      api.sfx("click");
      selected = -1;
      draw();
      if (order.every((v, i) => v === i)) {
        solved = true;
        const stars = api.diff === "easy" ? (moves <= N * N * 2 ? 3 : 2) : moves <= N * N * 3 ? 3 : 2;
        api.end(true, stars, Math.max(0, total * 4 - moves), `You solved the ${N}×${N} puzzle in <strong>${moves}</strong> moves!`);
      }
    }

    function bind() {
      const tiles = Array.from(board.querySelectorAll(".jz-tile"));
      tiles.forEach(tile => {
        const i = Number(tile.dataset.i);
        // Click / keyboard select-then-swap.
        tile.onclick = () => {
          if (solved || api.isPaused()) return;
          if (selected < 0) { selected = i; draw(); }
          else if (selected === i) { selected = -1; draw(); }
          else swap(selected, i);
        };
        // Pointer drag-and-drop swap.
        tile.addEventListener("pointerdown", e => {
          if (solved || api.isPaused()) return;
          tile.classList.add("dragging");
          tile.setPointerCapture(e.pointerId);
        });
        tile.addEventListener("pointerup", e => {
          tile.classList.remove("dragging");
          const target = document.elementFromPoint(e.clientX, e.clientY);
          const t2 = target && target.closest ? target.closest(".jz-tile") : null;
          if (t2 && t2 !== tile && !solved && !api.isPaused()) swap(Number(tile.dataset.i), Number(t2.dataset.i));
        });
      });
    }
    draw();
  });

  // ================= KIDS DRAWING PAD =================
  Z.register("drawpad", (stage, api) => {
    const COLORS = ["#2b2350", "#ff6b6b", "#14b8a6", "#ffb703", "#7b61d9", "#2fbf71", "#e5484d", "#ffffff"];
    const SIZES = [4, 10, 22];
    let color = COLORS[1], size = SIZES[1], erasing = false, drawing = false, last = null;

    stage.innerHTML = `
      <canvas class="dp-canvas" id="dp" width="600" height="400" aria-label="Drawing canvas. Use a finger, mouse or stylus to draw."></canvas>
      <div class="dp-tools" role="toolbar" aria-label="Drawing tools">
        ${COLORS.map(c => `<button class="dp-swatch ${c === color ? "on" : ""}" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join("")}
        <span style="width:8px"></span>
        ${SIZES.map(s => `<button class="dp-size ${s === size ? "on" : ""}" data-s="${s}" aria-label="Brush size ${s}">${s === 4 ? "•" : s === 10 ? "⬤" : "⬤"}</button>`).join("")}
        <button class="dp-size" id="dp-eraser" aria-label="Eraser" aria-pressed="false">🧽</button>
        <button class="dp-size" id="dp-clear" aria-label="Clear canvas">🗑️</button>
        <button class="btn btn-mint btn-sm" id="dp-done">✅ I'm done!</button>
      </div>
      <h3 style="text-align:center">🖼️ My gallery</h3>
      <div class="dp-gallery" id="dp-gal"></div>`;

    const canvas = stage.querySelector("#dp");
    const cx = canvas.getContext("2d");
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, canvas.width, canvas.height);
    cx.lineCap = "round"; cx.lineJoin = "round";

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    }
    canvas.addEventListener("pointerdown", e => {
      if (api.isPaused()) return;
      drawing = true;
      last = pos(e);
      canvas.setPointerCapture(e.pointerId);
      dot(last);
    });
    canvas.addEventListener("pointermove", e => {
      if (!drawing || api.isPaused()) return;
      const p = pos(e);
      cx.strokeStyle = erasing ? "#ffffff" : color;
      cx.lineWidth = erasing ? size * 3 : size;
      cx.beginPath(); cx.moveTo(last.x, last.y); cx.lineTo(p.x, p.y); cx.stroke();
      last = p;
    });
    canvas.addEventListener("pointerup", () => { drawing = false; last = null; });
    function dot(p) {
      cx.fillStyle = erasing ? "#ffffff" : color;
      cx.beginPath(); cx.arc(p.x, p.y, (erasing ? size * 3 : size) / 2, 0, 7); cx.fill();
    }

    stage.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
      color = b.dataset.c; erasing = false;
      stage.querySelector("#dp-eraser").setAttribute("aria-pressed", "false");
      stage.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === b));
    });
    stage.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
      size = Number(b.dataset.s);
      stage.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b));
    });
    stage.querySelector("#dp-eraser").onclick = () => {
      erasing = !erasing;
      stage.querySelector("#dp-eraser").setAttribute("aria-pressed", String(erasing));
      stage.querySelector("#dp-eraser").classList.toggle("on", erasing);
    };
    stage.querySelector("#dp-clear").onclick = async () => {
      const ok = await MiniUI.confirmDialog("Clear the whole drawing?");
      if (!ok) return;
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const db = MiniDB.get();
    const child = (window.MiniGames.myChild)(MiniAuth.currentUser());
    db.gameGallery = db.gameGallery || [];

    function drawGallery() {
      const gal = stage.querySelector("#dp-gal");
      const mine = db.gameGallery.filter(g => g.childId === child.id);
      gal.innerHTML = mine.length
        ? mine.map(g => `<div><img src="${g.data}" alt="Saved drawing" loading="lazy"><button class="dp-del" data-del="${g.id}" aria-label="Delete drawing">🗑️ remove</button></div>`).join("")
        : `<p class="hint">Draw something and press "I'm done!" to save it here.</p>`;
      gal.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
        const ok = await MiniUI.confirmDialog("Delete this drawing from the gallery?");
        if (!ok) return;
        db.gameGallery = db.gameGallery.filter(g => g.id !== b.dataset.del);
        MiniDB.save();
        drawGallery();
      });
    }
    drawGallery();

    function saveDrawing() {
      // Downscale to keep localStorage small; keep at most 8 drawings per child.
      const small = document.createElement("canvas");
      small.width = 300; small.height = 200;
      small.getContext("2d").drawImage(canvas, 0, 0, 300, 200);
      const mine = db.gameGallery.filter(g => g.childId === child.id);
      if (mine.length >= 8) db.gameGallery = db.gameGallery.filter(g => g.childId !== child.id || !mine.slice(0, 1).includes(g));
      db.gameGallery.unshift({ id: MiniDB.uid("dr"), childId: child.id, data: small.toDataURL("image/jpeg", 0.7), at: Date.now() });
      db.gameGallery = db.gameGallery.slice(0, 40);
      MiniDB.save();
      drawGallery();
      MiniUI.toast("Saved to your gallery 🖼️");
    }

    stage.querySelector("#dp-done").onclick = () => {
      saveDrawing();
      api.end(true, 3, 0, "What a wonderful artwork! 🎨");
    };
  });
})();