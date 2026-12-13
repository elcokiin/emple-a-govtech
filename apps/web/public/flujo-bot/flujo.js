(() => {
  const EDGES = [
    // Entradas -> Capa 1
    {
      id: "e-wa-priv",
      from: "in-whatsapp",
      to: "l1-privacidad",
      tone: "emerald",
      dur: 2.6,
      delay: 0.1,
    },
    { id: "e-voz-priv", from: "in-voz", to: "l1-privacidad", tone: "gold", dur: 2.9, delay: 0.6 },
    {
      id: "e-voz-cons",
      from: "in-voz",
      to: "l1-consentimiento",
      tone: "gold",
      dur: 2.7,
      delay: 0.25,
    },
    {
      id: "e-cli-priv",
      from: "in-clientes",
      to: "l1-privacidad",
      tone: "coral",
      dur: 2.8,
      delay: 0.9,
    },
    { id: "e-web-priv", from: "in-web", to: "l1-privacidad", tone: "sky", dur: 3.0, delay: 1.2 },

    // Capa 1 -> Capa 2
    { id: "e-priv-jev", from: "l1-privacidad", to: "l2-jev", tone: "white", dur: 2.2, delay: 0.4 },
    {
      id: "e-cons-jev",
      from: "l1-consentimiento",
      to: "l2-jev",
      tone: "gold",
      dur: 2.5,
      delay: 0.8,
    },

    // Capa 2 -> Capa 3 (Fuentes y Salida)
    { id: "e-jev-cat", from: "l2-jev", to: "out-catalogo", tone: "emerald", dur: 2.5, delay: 0.2 },
    { id: "e-jev-croma", from: "l2-jev", to: "out-croma", tone: "sky", dur: 2.7, delay: 0.7 },
    { id: "e-jev-web", from: "l2-jev", to: "out-web", tone: "violet", dur: 3.1, delay: 1.1 },
    {
      id: "e-jev-foundry",
      from: "l2-jev",
      to: "out-foundry",
      tone: "white",
      dur: 2.4,
      delay: 0.45,
    },
    {
      id: "e-jev-metrics",
      from: "l2-jev",
      to: "out-metricas",
      tone: "gold",
      dur: 2.9,
      delay: 0.95,
    },
  ];

  const SCENARIOS = {
    all: {
      badge: "Flujo multicapa",
      title: "Cero datos personales hacia la IA · Mínimo privilegio por turno",
      desc: "Cada mensaje pasa por firma y redacción de datos personales, luego el enrutador activa solo las fuentes oficiales necesarias para ese turno.",
      nodes: null,
      edges: null,
    },
    tramite: {
      badge: "Consulta de trámite",
      title: "WhatsApp → Privacidad → Jev → Datos Oficiales (Croma) + Azure AI Foundry",
      desc: "Se ocultan datos personales, Jev detecta consulta de trámite externo (p ≥ 0,50) y consulta fuentes oficiales estructuradas (SUIT, DANE, Bogotá) sin abrir datos privados.",
      nodes: ["in-whatsapp", "l1-privacidad", "l2-jev", "out-croma", "out-web", "out-foundry"],
      edges: ["e-wa-priv", "e-priv-jev", "e-jev-croma", "e-jev-web", "e-jev-foundry"],
    },
    protocolo: {
      badge: "Protocolo oficial",
      title: "WhatsApp → Privacidad → Jev → Catálogo Institucional (MCP) + Azure AI Foundry",
      desc: "Para dudas sobre cómo atender o responder, Jev abre únicamente el catálogo publicado en modo solo lectura y responde en máximo 4 oraciones con cita y fecha.",
      nodes: ["in-whatsapp", "l1-privacidad", "l2-jev", "out-catalogo", "out-foundry"],
      edges: ["e-wa-priv", "e-priv-jev", "e-jev-cat", "e-jev-foundry"],
    },
    catarsis: {
      badge: "Catarsis por voz",
      title: "Nota de voz → Privacidad y Consentimiento → Jev → Indicadores agregados (≥ 5)",
      desc: "El audio no se guarda. Se ocultan datos personales, se verifica seguridad inmediata sin IA y solo con autorización expresa alimenta cifras agregadas por entidad.",
      nodes: ["in-voz", "l1-privacidad", "l1-consentimiento", "l2-jev", "out-metricas"],
      edges: ["e-voz-priv", "e-voz-cons", "e-priv-jev", "e-cons-jev", "e-jev-metrics"],
    },
    mcp: {
      badge: "Claude y ChatGPT",
      title: "Claude / ChatGPT → Acceso controlado → Catálogo Institucional (MCP)",
      desc: "Los clientes externos autorizados consultan protocolos, microcursos y guías vigentes a través del servidor MCP sin acceder nunca a datos privados de servidores.",
      nodes: ["in-clientes", "l1-privacidad", "l2-jev", "out-catalogo"],
      edges: ["e-cli-priv", "e-priv-jev", "e-jev-cat"],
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
