/* Chart.js helpers shared by the dashboards. Creates charts safely and destroys old ones on re-render. */
(function () {
  const registry = {};
  const palette = ["#c9b8f5", "#9fd8f5", "#b5ecd6", "#ffd7bf", "#ffec9e", "#f7b6d2", "#a8d8ff"];

  function draw(id, config) {
    if (!window.Chart) return null;
    const el = document.getElementById(id);
    if (!el) return null;
    if (registry[id]) registry[id].destroy();
    registry[id] = new Chart(el.getContext("2d"), config);
    return registry[id];
  }

  function lastDays(n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      out.push({ key: d.toDateString(), label: d.toLocaleDateString(undefined, { weekday: "short" }) });
    }
    return out;
  }

  function dailyViews(id, days) {
    days = days || 7;
    const db = MiniDB.get();
    const labels = lastDays(days);
    const data = labels.map(d => db.history.filter(h => new Date(h.at).toDateString() === d.key).length);
    return draw(id, {
      type: "line",
      data: { labels: labels.map(l => l.label), datasets: [{ label: "Views", data, borderColor: "#9fd8f5", backgroundColor: "rgba(159,216,245,.25)", fill: true, tension: .35 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
  }

  function categoryBars(id) {
    const db = MiniDB.get();
    const counts = MiniDB.CATEGORIES.map(c => db.videos.filter(v => v.category === c.id && v.status === "published").reduce((a, v) => a + (v.views || 0), 0));
    return draw(id, {
      type: "bar",
      data: { labels: MiniDB.CATEGORIES.map(c => c.name), datasets: [{ label: "Views", data: counts, backgroundColor: palette }] },
      options: { plugins: { legend: { display: false } }, indexAxis: "y" }
    });
  }

  function doughnut(id, labels, data) {
    return draw(id, {
      type: "doughnut",
      data: { labels, datasets: [{ data, backgroundColor: palette }] },
      options: { plugins: { legend: { position: "bottom" } } }
    });
  }

  function bar(id, labels, data, label) {
    return draw(id, {
      type: "bar",
      data: { labels, datasets: [{ label: label || "Value", data, backgroundColor: palette }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  }

  window.MiniCharts = { dailyViews, categoryBars, doughnut, bar, palette };
})();