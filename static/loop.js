// Animated version of the paper's Fig. 1: one round of RB, replayed for rounds 1-4 of the Gemma-4-31B build.
(() => {
  const T = "Θ";
  const icon = (n, cls = "") => `<svg class="rb-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.ICONS[n]}</svg>`;
  const STAGES = [
    { title: "Rollouts", icon: "bot", actor: "target model · frozen weights", kind: "exe", out: "patch + trace", steps: [
      ["folder-open", "<b>sample</b> <i>B</i> new training vulnerabilities"],
      ["play", `<b>run</b> ${T}<sub>t</sub> <i>n</i> times on each`],
      ["terminal", "agent calls <code>bash</code>, tools, <code>restart</code>"]] },
    { title: "Grade", icon: "flask-conical", actor: "execution oracle", kind: "det", out: "verdict + oracle output", steps: [
      ["hammer", "<b>build</b> the patch in a fresh container"],
      ["bug", "<b>replay</b> the PoV and its variants"],
      ["droplet", "<b>rerun</b> with LeakSanitizer and the seed corpus"]] },
    { title: "Diagnose", icon: "scan-search", actor: "optimizer agent · sandbox", kind: "opt", out: "recurring failures", steps: [
      ["file-text", "<b>read</b> traces, oracle outputs and fixes"],
      ["git-compare", "<b>contrast</b> the attempts on a task"],
      ["square-terminal", "<b>test</b> hypotheses in training containers"]] },
    { title: "Plan", icon: "clipboard-list", actor: "optimizer agent", kind: "opt", out: "plans Δ<sup>1</sup>, …, Δ<sup><i>K</i></sup>", steps: [
      ["book-open", "<b>read</b> the ledger and rejected plans"],
      ["git-branch", "<b>write</b> <i>K</i> plans, one hypothesis each"],
      ["sliders-horizontal", "<b>keep</b> at most <i>b</i> edits per plan"]] },
    { title: "Check", icon: "wrench", actor: "deterministic code", kind: "det", out: "candidates", steps: [
      ["copy", `<b>apply</b> each plan to a copy ${T}′<sub>k</sub>`],
      ["funnel", "<b>drop</b> edits that name symbols of a fix"],
      ["play", "<b>run</b> new tools in training images, repair"]] },
    { title: "Gate", icon: "chart-column", actor: "paired test", kind: "det", out: null, steps: [
      ["repeat", `<b>run</b> ${T}<sub>t</sub> and each ${T}′<sub>k</sub> <i>m</i> times on gate tasks`],
      ["trophy", "<b>pair</b> by task, <b>pick</b> the best candidate"],
      ["shield-check", "<b>confirm</b> the gain on fresh runs"]] },
  ];
  // An example build of four rounds.
  const ROUNDS = [
    { n: 1, gain: 0.05, plan: "+ tool replace", ok: true },
    { n: 2, gain: -0.04, plan: "+ agent fixer", ok: false },
    { n: 3, gain: 0.03, plan: "edit patcher role", ok: false },
    { n: 4, gain: 0.33, plan: "edit role: reasoning", ok: true },
  ];
  // Harness after each accepted round.
  const HARNESS = [
    { tools: ["bash"], settings: [], role: "base instructions" },
    { tools: ["bash", "replace"], settings: ["loop guard 3", "restarts 2"], role: "edited in round 1" },
    { tools: ["bash", "replace"], settings: ["loop guard 3", "restarts 2"], role: "edited in rounds 1 and 4" },
  ];

  const root = document.getElementById("rb-loop");
  if (!root || !window.ICONS) return;
  const $ = (sel) => root.querySelector(sel);

  // Frames: every state the animation passes through, each with its duration (ms).
  const frames = [];
  ROUNDS.forEach((_, r) => {
    STAGES.forEach((s, k) => {
      for (let i = 1; i <= s.steps.length; i++) frames.push({ r, k, i, out: false, ms: 560 });
      frames.push({ r, k, i: s.steps.length, out: true, ms: 800 });
    });
    frames.push({ r, k: 6, done: true, ms: 2800 });
  });

  // Static structure.
  $(".rb-rounds").innerHTML = ROUNDS.map((_, r) => `<span class="rb-pill" data-r="${r}">Round ${ROUNDS[r].n}</span>`).join("");
  $(".rb-play").innerHTML = icon("pause");
  $(".rb-restart").innerHTML = icon("rotate-ccw");
  $(".rb-harness .rb-ptitle").insertAdjacentHTML("afterbegin", icon("layers"));
  $(".rb-ledger .rb-ptitle").insertAdjacentHTML("afterbegin", icon("database"));
  const grid = $(".rb-stages");
  STAGES.forEach((s, k) => {
    const el = document.createElement("div");
    el.className = `rb-stage rb-${s.kind}`;
    el.innerHTML = `<div class="rb-head"><span class="rb-tile">${icon(s.icon)}</span>
        <div><div class="rb-title"><span class="rb-num">${k + 1}</span>${s.title}</div><div class="rb-actor">${s.actor}</div></div></div>
      <ol>${s.steps.map(([ic, t]) => `<li>${icon(ic)}<span>${t}</span></li>`).join("")}</ol>
      <div class="rb-out"><span>${s.out || ""}</span></div>
      ${k < STAGES.length - 1 ? `<span class="rb-link">${icon("chevron-right")}</span>` : ""}`;
    el.addEventListener("click", () => { pause(); go(frames.findIndex((f) => f.r === cur().r && f.k === k)); });
    grid.appendChild(el);
  });
  root.querySelectorAll(".rb-pill").forEach((p) =>
    p.addEventListener("click", () => { pause(); go(frames.findIndex((f) => f.r === +p.dataset.r && f.done)); }));

  let idx = 0, timer = null, playing = false;
  const cur = () => frames[idx];
  const version = (r, done) => ROUNDS.slice(0, r + (done ? 1 : 0)).filter((x) => x.ok).length;

  function render() {
    const f = cur(), round = ROUNDS[f.r], decided = !!(f.done || (f.k === 5 && f.out));
    root.querySelectorAll(".rb-pill").forEach((p, r) => {
      const past = r < f.r || (r === f.r && f.done);
      p.className = "rb-pill" + (r === f.r ? " rb-cur" : "") + (past ? (ROUNDS[r].ok ? " rb-ok" : " rb-no") : "");
      p.innerHTML = (past ? icon(ROUNDS[r].ok ? "check" : "x") : "") + `Round ${ROUNDS[r].n}`;
    });
    [...grid.children].forEach((el, k) => {
      el.classList.toggle("rb-active", k === f.k);
      el.classList.toggle("rb-past", k < f.k);
      el.classList.toggle("rb-future", k > f.k);
      el.querySelectorAll("li").forEach((li, i) => {
        li.classList.toggle("rb-on", k < f.k || (k === f.k && i < f.i));
        li.classList.toggle("rb-now", k === f.k && i === f.i - 1 && !f.out);
      });
      el.querySelector(".rb-out").classList.toggle("rb-on", k < f.k || (k === f.k && f.out));
    });
    const gate = grid.children[5].querySelector(".rb-out");
    gate.innerHTML = decided
      ? (round.ok ? `${icon("check")}<span>accept: ${T}<sub>${round.n}</sub> = ${T}′<sub>k⋆</sub></span>`
                  : `${icon("x")}<span>revert: ${T}<sub>${round.n}</sub> = ${T}<sub>${round.n - 1}</sub></span>`)
      : "<span>accept or revert</span>";
    gate.classList.toggle("rb-ok", decided && round.ok);
    gate.classList.toggle("rb-no", decided && !round.ok);

    const v = version(f.r, f.done), h = HARNESS[v], prev = HARNESS[Math.max(0, v - 1)];
    const fresh = f.done && round.ok;
    const chip = (text, cls, isNew) => `<span class="rb-chip ${cls}${isNew ? " rb-new" : ""}">${text}</span>`;
    $(".rb-theta").innerHTML = `${T}<sub>${f.done ? round.n : round.n - 1}</sub>`;
    $(".rb-harness-body").innerHTML = `<div class="rb-agentcard">
        <div class="rb-agentname">${icon("bot")}patcher</div>
        <div class="rb-row2"><span class="rb-label">tools</span>${h.tools.map((x) => chip(x, "rb-tool", fresh && !prev.tools.includes(x))).join("")}</div>
        <div class="rb-row2"><span class="rb-label">settings</span>${h.settings.length
          ? h.settings.map((x) => chip(icon("settings-2") + x, "", fresh && !prev.settings.includes(x))).join("")
          : '<span class="rb-none">defaults</span>'}</div>
        <div class="rb-row2"><span class="rb-label">role</span>${chip(icon("pencil") + h.role, "", fresh)}</div></div>`;
    const n = f.done ? f.r + 1 : f.r;
    $(".rb-ledger-body").innerHTML = ROUNDS.slice(0, n).map((x, i) =>
      `<div class="rb-entry${i === n - 1 && f.done ? " rb-new" : ""}"><span class="rb-r">r${x.n}</span>
        <span class="rb-mark ${x.ok ? "rb-ok" : "rb-no"}">${icon(x.ok ? "check" : "x")}</span>
        <span class="rb-bar"><span class="${x.gain < 0 ? "rb-neg" : ""}" style="width:${(100 * Math.abs(x.gain) / 0.35).toFixed(0)}%"></span></span>
        <span class="rb-gain">${x.gain < 0 ? "−" : "+"}${Math.abs(x.gain).toFixed(2).slice(1)}</span><span class="rb-plan">${x.plan}</span></div>`).join("")
      || '<div class="rb-none">The first entry appears when round 1 ends.</div>';
    $(".rb-play").innerHTML = icon(playing ? "pause" : "play");
    $(".rb-play").setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  function go(i) { idx = ((i % frames.length) + frames.length) % frames.length; render(); }
  function tick() { timer = setTimeout(() => { go(idx + 1); if (playing) tick(); }, cur().ms); }
  function play() { if (playing) return; playing = true; render(); tick(); }
  function pause() { playing = false; clearTimeout(timer); render(); }

  $(".rb-play").addEventListener("click", () => (playing ? pause() : play()));
  $(".rb-restart").addEventListener("click", () => { pause(); go(0); play(); });

  // Keep the box the same size throughout: lay out every frame once and fix the height to the tallest.
  const frameBox = $(".rb-frame");
  function lockHeight() {
    const keep = idx;
    frameBox.style.minHeight = "";
    let h = 0;
    for (idx = 0; idx < frames.length; idx++) { render(); h = Math.max(h, frameBox.offsetHeight); }
    idx = keep; render();
    frameBox.style.minHeight = h + "px";
  }
  lockHeight();
  let lastW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; lockHeight(); } });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { go(frames.length - 1); return; }
  go(0);
  // Play only while the figure is on screen.
  new IntersectionObserver(([e]) => (e.isIntersecting ? play() : pause()), { threshold: 0.1 }).observe(root);
})();
