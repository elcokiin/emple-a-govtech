(() => {
  const EDGES = [
    // Entradas -> Capa 1 (Simulacro y Evaluador)
    {
      id: "e-serv-ciu",
      from: "in-servidor",
      to: "l1-ciudadano",
      tone: "gold",
      dur: 2.5,
      delay: 0.1,
    },
    {
      id: "e-caso-ciu",
      from: "in-caso",
      to: "l1-ciudadano",
      tone: "emerald",
      dur: 2.7,
      delay: 0.5,
    },
    {
      id: "e-caso-eval",
      from: "in-caso",
      to: "l1-evaluador",
      tone: "emerald",
      dur: 2.9,
      delay: 0.85,
    },
    {
      id: "e-emo-ciu",
      from: "in-emocion",
      to: "l1-ciudadano",
      tone: "coral",
      dur: 2.6,
      delay: 0.35,
    },
    {
      id: "e-emo-eval",
      from: "in-emocion",
      to: "l1-evaluador",
      tone: "coral",
      dur: 2.8,
      delay: 0.7,
    },
    {
      id: "e-alerta-eval",
      from: "in-alertas",
      to: "l1-evaluador",
      tone: "sky",
      dur: 3.0,
      delay: 1.05,
    },

    // Capa 1 -> Capa 2 (Juez)
    {
      id: "e-ciu-juez",
      from: "l1-ciudadano",
      to: "l2-juez",
      tone: "white",
      dur: 2.2,
      delay: 0.3,
    },
    {
      id: "e-eval-juez",
      from: "l1-evaluador",
      to: "l2-juez",
      tone: "gold",
      dur: 2.4,
      delay: 0.75,
    },

    // Capa 2 -> Capa 3 (Entrega de retroalimentación)
    {
      id: "e-juez-fort",
      from: "l2-juez",
      to: "out-fortaleza",
      tone: "emerald",
      dur: 2.4,
      delay: 0.15,
    },
    {
      id: "e-juez-mej",
      from: "l2-juez",
      to: "out-mejoras",
      tone: "gold",
      dur: 2.6,
      delay: 0.55,
    },
    {
      id: "e-juez-modos",
      from: "l2-juez",
      to: "out-modos",
      tone: "violet",
      dur: 2.9,
      delay: 0.95,
    },
    {
      id: "e-juez-priv",
      from: "l2-juez",
      to: "out-privado",
      tone: "sky",
      dur: 2.5,
      delay: 0.4,
    },
    {
      id: "e-juez-mentora",
      from: "l2-juez",
      to: "out-mentora",
      tone: "coral",
      dur: 3.1,
      delay: 1.15,
    },
  ];

  const SCENARIOS = {
    all: {
      badge: "Simulador y Juez",
      title: "Práctica segura · Juicio estructurado y devolución privada sin nota",
      desc: "El ciudadano simulado reacciona en vivo; al cerrar, el evaluador y el juez cruzan conductas del Manual V3 para entregar 1 fortaleza y hasta 2 mejoras privadas.",
      nodes: null,
      edges: null,
    },
    voz: {
      badge: "Práctica por voz",
      title: "Chat o Voz (ElevenLabs) + Caso V3 → Ciudadano IA → Pulso emocional en vivo",
      desc: "La voz se transcribe y sintetiza al vuelo sin almacenar grabaciones. El servidor observa el ánimo del ciudadano en tiempo real y recibe pistas privadas de Sofía.",
      nodes: ["in-servidor", "in-caso", "in-emocion", "l1-ciudadano", "l2-juez", "out-privado"],
      edges: ["e-serv-ciu", "e-caso-ciu", "e-emo-ciu", "e-ciu-juez", "e-juez-priv"],
    },
    juicio: {
      badge: "Juicio y devolución",
      title: "Transcripción → Evaluador IA → Juez (@govtech/juez) → 1 Fortaleza + 1–2 Mejoras",
      desc: "El evaluador propone evidencia literal por criterio y el juez aplica las 6 conductas del Manual V3 para mostrar al servidor una devolución clara, privada y sin calificación numérica.",
      nodes: [
        "in-servidor",
        "in-caso",
        "l1-ciudadano",
        "l1-evaluador",
        "l2-juez",
        "out-fortaleza",
        "out-mejoras",
        "out-privado",
      ],
      edges: [
        "e-serv-ciu",
        "e-caso-ciu",
        "e-caso-eval",
        "e-ciu-juez",
        "e-eval-juez",
        "e-juez-fort",
        "e-juez-mej",
        "e-juez-priv",
      ],
    },
    tenso: {
      badge: "Negativa o tensión",
      title: "Pulso emocional (≥ 3) + Protocolo V3 → Juez → Trato digno y «no» bien explicado",
      desc: "Si el ciudadano llega a tensión alta o el caso exige decir «no», el juez verifica calma, explicación del motivo, alternativas y cita exacta del Manual V3.",
      nodes: [
        "in-caso",
        "in-emocion",
        "l1-ciudadano",
        "l1-evaluador",
        "l2-juez",
        "out-fortaleza",
        "out-mejoras",
        "out-privado",
      ],
      edges: [
        "e-caso-ciu",
        "e-caso-eval",
        "e-emo-ciu",
        "e-emo-eval",
        "e-ciu-juez",
        "e-eval-juez",
        "e-juez-fort",
        "e-juez-mej",
        "e-juez-priv",
      ],
    },
    mentora: {
      badge: "Revisión y mentora",
      title: "Guardas de sesión → Evaluador + Juez → Modos seguros y Cola de mentora",
      desc: "Si la práctica es corta, hay ≥ 4 respuestas dudosas, manipulación o datos personales, el juez activa un modo seguro y aísla la nota numérica solo para acompañamiento de mentora.",
      nodes: ["in-alertas", "l1-evaluador", "l2-juez", "out-modos", "out-mentora"],
      edges: ["e-alerta-eval", "e-eval-juez", "e-juez-modos", "e-juez-mentora"],
    },
  };

  const TONE_COLORS = {
    white: "#ffffff",
    emerald: "#34d399",
    gold: "#f5c451",
    sky: "#38bdf8",
    coral: "#fb7185",
    violet: "#a78bfa",
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const canvas = document.getElementById("canvas");
  const svg = document.getElementById("wires");
  const pills = Array.from(document.querySelectorAll(".pill"));
  const interactiveNodes = Array.from(document.querySelectorAll("[data-id]"));
  const inspectorBadge = document.getElementById("inspector-badge");
  const inspectorTitle = document.getElementById("inspector-title");
  const inspectorDesc = document.getElementById("inspector-desc");

  let activeScenario = "all";
  let selectedNodeId = null;

  function anchorPoint(el, side, containerRect) {
    const target = el.querySelector(".icon-box") || el;
    const rect = target.getBoundingClientRect();
    const x = side === "right" ? rect.right - containerRect.left : rect.left - containerRect.left;
    const y = rect.top + rect.height / 2 - containerRect.top;
    return { x, y };
  }

  function bezierPath(a, b) {
    const dx = Math.max(40, (b.x - a.x) * 0.48);
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${(a.x + dx).toFixed(1)} ${a.y.toFixed(1)}, ${(b.x - dx).toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }

  function renderWires() {
    if (!canvas || !svg) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    svg.setAttribute("viewBox", `0 0 ${rect.width.toFixed(1)} ${rect.height.toFixed(1)}`);
    svg.innerHTML = "";

    const defs = document.createElementNS(SVG_NS, "defs");
    const glowFilter = document.createElementNS(SVG_NS, "filter");
    glowFilter.setAttribute("id", "beam-glow");
    glowFilter.setAttribute("x", "-30%");
    glowFilter.setAttribute("y", "-30%");
    glowFilter.setAttribute("width", "160%");
    glowFilter.setAttribute("height", "160%");
    const blur = document.createElementNS(SVG_NS, "feGaussianBlur");
    blur.setAttribute("stdDeviation", "2.2");
    blur.setAttribute("result", "coloredBlur");
    const merge = document.createElementNS(SVG_NS, "feMerge");
    const m1 = document.createElementNS(SVG_NS, "feMergeNode");
    m1.setAttribute("in", "coloredBlur");
    const m2 = document.createElementNS(SVG_NS, "feMergeNode");
    m2.setAttribute("in", "SourceGraphic");
    merge.append(m1, m2);
    glowFilter.append(blur, merge);
    defs.append(glowFilter);
    svg.append(defs);

    const nodeMap = new Map();
    for (const el of interactiveNodes) {
      nodeMap.set(el.dataset.id, el);
    }

    for (const edge of EDGES) {
      const fromEl = nodeMap.get(edge.from);
      const toEl = nodeMap.get(edge.to);
      if (!fromEl || !toEl) continue;

      const p1 = anchorPoint(fromEl, "right", rect);
      const p2 = anchorPoint(toEl, "left", rect);
      const d = bezierPath(p1, p2);

      const base = document.createElementNS(SVG_NS, "path");
      base.setAttribute("d", d);
      base.setAttribute("class", "wire-base");
      base.dataset.edgeId = edge.id;
      svg.append(base);

      const beam = document.createElementNS(SVG_NS, "path");
      beam.setAttribute("d", d);
      beam.setAttribute("class", "wire-beam");
      beam.setAttribute("stroke", TONE_COLORS[edge.tone] || "#ffffff");
      beam.setAttribute("filter", "url(#beam-glow)");
      beam.dataset.edgeId = edge.id;
      svg.append(beam);

      const length = Math.max(80, Math.round(beam.getTotalLength()));
      const seg = Math.min(72, Math.max(36, Math.round(length * 0.28)));
      beam.setAttribute("stroke-dasharray", `${seg} ${length + seg}`);
      beam.style.setProperty("--dash-start", `${length + seg}`);
      beam.style.setProperty("--dash-end", `${-seg}`);
      beam.style.setProperty("--dur", `${edge.dur}s`);
      beam.style.setProperty("--delay", `${edge.delay}s`);
    }

    applyHighlight();
  }

  function applyHighlight() {
    const scenario = SCENARIOS[activeScenario] || SCENARIOS.all;
    let activeNodeSet = scenario.nodes ? new Set(scenario.nodes) : null;
    let activeEdgeSet = scenario.edges ? new Set(scenario.edges) : null;

    if (selectedNodeId) {
      const connectedEdges = EDGES.filter(
        (e) => e.from === selectedNodeId || e.to === selectedNodeId,
      );
      activeEdgeSet = new Set(connectedEdges.map((e) => e.id));
      activeNodeSet = new Set([selectedNodeId]);
      for (const e of connectedEdges) {
        activeNodeSet.add(e.from);
        activeNodeSet.add(e.to);
      }
    }

    for (const el of interactiveNodes) {
      const id = el.dataset.id;
      const isSelected = id === selectedNodeId;
      const isActive = !activeNodeSet || activeNodeSet.has(id);
      el.classList.toggle("is-selected", isSelected);
      el.classList.toggle("is-active", Boolean(activeNodeSet && isActive));
      el.classList.toggle("is-dim", Boolean(activeNodeSet && !isActive));
    }

    const basePaths = svg.querySelectorAll(".wire-base");
    const beamPaths = svg.querySelectorAll(".wire-beam");

    for (const p of basePaths) {
      const id = p.dataset.edgeId;
      const on = !activeEdgeSet || activeEdgeSet.has(id);
      p.classList.toggle("is-active", Boolean(activeEdgeSet && on));
      p.classList.toggle("is-dim", Boolean(activeEdgeSet && !on));
    }

    for (const p of beamPaths) {
      const id = p.dataset.edgeId;
      const on = !activeEdgeSet || activeEdgeSet.has(id);
      p.classList.toggle("is-active", on);
    }

    if (selectedNodeId) {
      const el = interactiveNodes.find((n) => n.dataset.id === selectedNodeId);
      if (el) {
        inspectorBadge.textContent = "Detalle del nodo";
        inspectorTitle.textContent = el.dataset.title || "";
        inspectorDesc.textContent = el.dataset.desc || "";
      }
    } else {
      inspectorBadge.textContent = scenario.badge;
      inspectorTitle.textContent = scenario.title;
      inspectorDesc.textContent = scenario.desc;
    }
  }

  for (const pill of pills) {
    pill.addEventListener("click", () => {
      activeScenario = pill.dataset.scenario || "all";
      selectedNodeId = null;
      for (const other of pills) {
        const current = other === pill;
        other.classList.toggle("is-active", current);
        other.setAttribute("aria-selected", current ? "true" : "false");
      }
      applyHighlight();
    });
  }

  for (const node of interactiveNodes) {
    node.addEventListener("click", () => {
      const id = node.dataset.id;
      selectedNodeId = selectedNodeId === id ? null : id;
      applyHighlight();
    });
  }

  const ro = new ResizeObserver(() => {
    window.requestAnimationFrame(renderWires);
  });
  if (canvas) {
    ro.observe(canvas);
  }
  window.addEventListener("load", renderWires);
  renderWires();
})();
