// Result charts, from the paper's main table and its RB-vs-RLVR curve (Gemma-4-31B, SEC-bench).
// Each chart is drawn at the width of its container, so its text keeps its size on small screens.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  // Colours come from the page's CSS variables, so the charts follow its light or dark theme.
  let RB, RLVR, GREY, INK, GRID, REF;
  function palette() {
    const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    [RB, RLVR, GREY, INK, GRID, REF] = ["--c-rb", "--c-rlvr", "--c-base", "--fg", "--c-grid", "--c-ref"].map(v);
  }
  const BENCH = ["SEC-bench", "CyberGym-E2E", "PatchBench"];
  const METHODS = ["Base harness", "EvoRepair", "ContraFix", "RLVR", "WSP", "RB"];
  const MAIN = {
    "Gemma-4-31B": [[45.5, 40.2, 5.3], [50.5, 53.7, 15.1], [64.3, 41.5, 20.8], [57.5, 53.7, 17.0], [59.8, 48.8, 17.9], [77.7, 70.7, 18.5]],
    "Gemma-4-E4B": [[4.8, 4.9, 0.0], [6.0, 12.2, 3.8], [33.5, 24.4, 5.7], [4.5, 2.4, 1.9], [11.8, 12.2, 4.7], [40.8, 17.1, 10.4]],
  };
  // Benchmarks where the best method is significantly higher than every other one (paired 95% CI excludes zero).
  const SIG = { "Gemma-4-31B": [true, false, false], "Gemma-4-E4B": [true, false, false] };
  const GAINS = { // [base, RB, paired gain in pp]; every gain significant
    "Gemma-4-31B": [[45.5, 77.7, 32.2], [40.2, 70.7, 30.5], [5.3, 18.5, 13.0]],
    "Gemma-4-E4B": [[4.8, 40.8, 36.1], [4.9, 17.1, 12.2], [0.0, 10.4, 10.6]],
    "GPT-OSS-120B": [[59.5, 91.8, 32.2], [58.7, 73.9, 15.2], [16.0, 28.3, 12.3]],
  };
  const CURVE = { // training episodes -> SEC-bench success rate (%)
    RB: [[0, 45.5], [48, 50.7], [190, 77.7]],
    RLVR: [[0, 41.0], [384, 57.5], [640, 64.0], [1408, 78.0], [1536, 74.5]],
  };

  const tip = document.createElement("div");
  tip.className = "ch-tip";
  document.body.appendChild(tip);
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const text = (parent, x, y, s, attrs = {}) => { const t = el("text", { x, y, ...attrs }, parent); t.textContent = s; return t; };
  const hover = (node, html) => {
    node.addEventListener("mousemove", (e) => {
      tip.innerHTML = html; tip.style.opacity = 1;
      tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = e.clientY + 14 + "px";
    });
    node.addEventListener("mouseleave", () => (tip.style.opacity = 0));
  };
  const svgOf = (W, H, label) => el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": label });

  // 1. Success rate of every method, one panel per model, one benchmark at a time.
  let bench = 0;
  function methods(body, width) {
    const tabs = body.parentNode.querySelector(".ch-tabs");
    if (!tabs.children.length) BENCH.forEach((name, i) => {
      const t = document.createElement("button");
      t.type = "button"; t.textContent = name;
      t.addEventListener("click", () => { bench = i; draw(); });
      tabs.appendChild(t);
    });
    [...tabs.children].forEach((t, i) => t.classList.toggle("ch-on", i === bench));
    const cols = width > 640 ? 2 : 1, W = (width - (cols - 1) * 28) / cols;
    for (const [model, rows] of Object.entries(MAIN)) {
      const rowH = 30, L = 100, R = 44, H = METHODS.length * rowH + 30;
      const max = Math.max(80, ...rows.map((r) => r[bench]));
      const x = (v) => L + (W - L - R) * v / max;
      const svg = svgOf(W, H, `${model}, ${BENCH[bench]} success rate by method`);
      text(svg, 0, 14, model, { class: "ch-title" });
      for (let v = 0; v <= max; v += 20) el("line", { x1: x(v), x2: x(v), y1: 24, y2: H - 2, stroke: GRID }, svg);
      const best = Math.max(...rows.map((r) => r[bench]));
      rows.forEach((r, i) => {
        const y = 26 + i * rowH, v = r[bench], isRB = METHODS[i] === "RB";
        text(svg, L - 10, y + 17, METHODS[i], { "text-anchor": "end", class: isRB ? "ch-lab ch-strong" : "ch-lab" });
        el("rect", { x: L, y: y + 5, width: Math.max(2, x(v) - L), height: 18, rx: 4, fill: isRB ? RB : GREY,
          class: "ch-bar", style: `transition-delay:${i * 60}ms` }, svg);
        const sig = v === best && SIG[model][bench];
        text(svg, x(v) + 6, y + 18, v.toFixed(1) + (sig ? "*" : ""), { class: isRB || v === best ? "ch-val ch-strong" : "ch-val" });
        hover(el("rect", { x: 0, y, width: W, height: rowH, fill: "transparent" }, svg),
          `<b>${METHODS[i]}</b> · ${model}<br>${BENCH[bench]}: <b>${v.toFixed(1)}%</b>` +
          (sig ? "<br>significantly higher than every other method" : ""));
      });
      body.appendChild(svg);
    }
  }

  // 2. Base harness -> RB: one panel per benchmark, one pair of bars per model, the gain above the RB bar.
  function gains(body, width) {
    const cols = width > 720 ? 3 : 1, gapX = 28, W = Math.floor((width - (cols - 1) * gapX) / cols) - 1;
    const H = 270, L = 34, T = 40, B = 44, models = Object.keys(GAINS);
    const y = (v) => T + (H - T - B) * (1 - v / 100);
    const slot = (W - L) / models.length, bw = Math.min(26, slot / 3.2);
    BENCH.forEach((bench, b) => {
      const svg = svgOf(W, H, `${bench}: success rate of the base harness and of RB for each model`);
      text(svg, L, 14, bench, { class: "ch-title" });
      for (let v = 0; v <= 100; v += 25) {
        el("line", { x1: L, x2: W, y1: y(v), y2: y(v), stroke: GRID }, svg);
        text(svg, L - 6, y(v) + 4, v + "%", { "text-anchor": "end", class: "ch-axis" });
      }
      models.forEach((model, i) => {
        const [a, c, d] = GAINS[model][b], cx = L + slot * (i + 0.5);
        el("rect", { x: cx - bw - 1, y: y(a), width: bw, height: Math.max(1, y(0) - y(a)), rx: 3, fill: GREY,
          class: "ch-bar ch-up", style: `transition-delay:${(b * 3 + i) * 50}ms` }, svg);
        el("rect", { x: cx + 1, y: y(c), width: bw, height: y(0) - y(c), rx: 3, fill: RB,
          class: "ch-bar ch-up", style: `transition-delay:${(b * 3 + i) * 50 + 120}ms` }, svg);
        text(svg, cx + 1 + bw / 2, y(c) - 7, `+${d.toFixed(1)}`, { "text-anchor": "middle", class: "ch-val ch-strong ch-fade" });
        const [n1, n2] = model.split(/-(?=[^-]+$)/);
        text(svg, cx, H - B + 16, n1, { "text-anchor": "middle", class: "ch-axis" });
        text(svg, cx, H - B + 30, n2, { "text-anchor": "middle", class: "ch-axis" });
        hover(el("rect", { x: cx - slot / 2, y: T - 20, width: slot, height: H - T - B + 20, fill: "transparent" }, svg),
          `<b>${model}</b> · ${bench}<br>base harness ${a.toFixed(1)}% → <b>RB ${c.toFixed(1)}%</b><br>gain +${d.toFixed(1)} pp`);
      });
      body.appendChild(svg);
    });
  }

  // 3. SEC-bench success rate against training episodes (log scale), Gemma-4-31B.
  function curve(body, W) {
    const H = W > 520 ? 360 : 300, L = 44, R = 48, T = 24, B = 44;
    const lx = (e) => Math.log10(e + 10);
    const x = (e) => L + (W - L - R) * (lx(e) - lx(0)) / (lx(2000) - lx(0));
    const y = (v) => T + (H - T - B) * (1 - (v - 30) / 60);
    const svg = svgOf(W, H, "SEC-bench success rate against training episodes, RB and RLVR on Gemma-4-31B");
    for (let v = 30; v <= 90; v += 10) {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: GRID }, svg);
      text(svg, L - 8, y(v) + 4, v + "%", { "text-anchor": "end", class: "ch-axis" });
    }
    for (const e of [0, 100, 1000]) text(svg, x(e), H - B + 20, e.toLocaleString("en"), { "text-anchor": "middle", class: "ch-axis" });
    text(svg, (L + W - R) / 2, H - 6, "training episodes (log scale)", { "text-anchor": "middle", class: "ch-axis" });
    for (const [name, v, dash] of [["ContraFix", 64.3, ""], ["EvoRepair", 50.5, "5 4"]]) {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: REF, "stroke-dasharray": dash, "stroke-width": 1.5 }, svg);
      text(svg, W - R, y(v) - 6, `${name} ${v}%`, { "text-anchor": "end", class: "ch-lab ch-muted" });
    }
    const defs = el("defs", {}, svg);
    const m = el("marker", { id: "ch-arr", viewBox: "0 0 10 10", refX: 5, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0 0L10 5L0 10z", fill: INK }, m);
    const ay = y(77.7) - 16;
    el("line", { x1: x(190) + 6, x2: x(1408) - 6, y1: ay, y2: ay, stroke: INK, "stroke-width": 1.2, "marker-end": "url(#ch-arr)", "marker-start": "url(#ch-arr)", class: "ch-fade" }, svg);
    text(svg, (x(190) + x(1408)) / 2, ay - 8, W > 520 ? "7.4× fewer episodes" : "7.4× fewer", { "text-anchor": "middle", class: "ch-val ch-strong ch-fade" });
    for (const [name, pts, color] of [["RLVR", CURVE.RLVR, RLVR], ["RB", CURVE.RB, RB]]) {
      const d = pts.map(([e, v], i) => `${i ? "L" : "M"}${x(e).toFixed(1)} ${y(v).toFixed(1)}`).join("");
      el("path", { d, fill: "none", stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round", pathLength: 1, class: "ch-line" }, svg);
      pts.forEach(([e, v]) => {
        el("circle", { cx: x(e), cy: y(v), r: 5, fill: color, stroke: getComputedStyle(document.documentElement).getPropertyValue("--card").trim(), "stroke-width": 2, class: "ch-pop" }, svg);
        hover(el("circle", { cx: x(e), cy: y(v), r: 14, fill: "transparent" }, svg),
          `<b>${name}</b>, ${e ? e.toLocaleString("en") + " training episodes" : "base harness"}<br>SEC-bench: <b>${v}%</b>`);
      });
      const [le, lv] = pts[pts.length - 1];
      text(svg, x(le) + 9, y(lv) + 18, name, { class: "ch-lab ch-strong" });
    }
    body.appendChild(svg);
  }

  const charts = [["ch-methods", methods], ["ch-gains", gains], ["ch-curve", curve]]
    .map(([id, fn]) => [document.getElementById(id), fn]).filter(([root]) => root);
  function draw() {
    palette();
    for (const [root, fn] of charts) {
      const body = root.querySelector(".ch-body");
      body.innerHTML = "";
      fn(body, Math.max(300, body.clientWidth));
    }
  }
  draw();
  let last = innerWidth;
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
  addEventListener("resize", () => { if (Math.abs(innerWidth - last) > 30) { last = innerWidth; draw(); } });
  for (const [root] of charts) {
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { root.classList.add("ch-in"); o.disconnect(); } },
      { threshold: 0.2 }).observe(root);
  }
})();
