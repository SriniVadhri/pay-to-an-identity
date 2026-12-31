(function () {
  const { fmtMoney, resolveUPA, scoreRails, buildNegotiation, handleAssistantPrompt } = window.UPA_ENGINE;

  const STORAGE_KEY = "upa_app_state_v2";

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return JSON.parse(JSON.stringify(window.UPA_DATA));
  }

  let state = loadState();
  let activeView = "dashboard";
  let payForm = {
    upa: "bob@supplier.com",
    amount: "1200",
    purpose: "Invoice / B2B",
    note: "Q4 supply invoice #418",
    goal: state.policy.defaultGoal
  };
  let pipeline = null; // { resolution, amount, purpose, note, goal, rails, selectedRailName, negotiation, stage, executedReceipt }
  let activityFilter = { q: "", dir: "all", rail: "all" };
  let dirFilter = { q: "", kind: "All" };
  let rateState = { amount: 1500, corridor: "INR" };
  let chatMessages = [
    {
      sender: "assistant",
      text: "Hi Alex — I'm your **Pay Assistant**. Give me any email, handle, phone number, or invoice and I'll coordinate with the payee's agent and our Routing Agent to settle on the optimal rail."
    }
  ];

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // ================= Icons =================
  const ICONS = {
    dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>`,
    assistant: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10.5l-5.1 3.7L16.8 20 12 16.4 7.2 20l1.9-5.8L4 10.5l6.1-1.7z"/></svg>`,
    pay: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>`,
    bills: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>`,
    agents: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><path d="M8 16h.01M16 16h.01"/></svg>`,
    directory: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    insights: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="7" rx="1"/><rect x="12" y="6" width="3" height="11" rx="1"/><rect x="17" y="13" width="3" height="4" rx="1"/></svg>`,
    rates: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c0-1.1-1.1-2-2.5-2s-2.5.9-2.5 2 1.1 2 2.5 2 2.5.9 2.5 2-1.1 2-2.5 2-2.5-.9-2.5-2"/><path d="M12 6v1.5M12 16.5V18"/></svg>`,
    profile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    request: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7L7 17"/><path d="M17 17H7V7"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`,
    qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M20 20h.01M14 20h3"/></svg>`,
    shield: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#035388" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    chevron: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`
  };

  const VIEW_META = {
    dashboard: { title: "Dashboard", subtitle: "Welcome back. Pay anyone via Venmo, Zelle, bank, card or stablecoin." },
    assistant: { title: "Pay Assistant", subtitle: "Conversational agent-to-agent payment copilot." },
    pay: { title: "Pay to an ID", subtitle: "Enter any Universal Payment Address — agents negotiate the optimal rail live." },
    bills: { title: "Bills & Connections", subtitle: "Synced invoices from your inbox and accounting tools." },
    agents: { title: "Agents", subtitle: "Configure your Payer Agent policy, review approvals, and inspect live logs." },
    directory: { title: "UPA Directory", subtitle: "Resolve handles or register a new Universal Payment Address." },
    activity: { title: "Activity", subtitle: "Complete settlement ledger with cryptographic UPA receipts." },
    insights: { title: "Routing Insights", subtitle: "Live rail optimization performance and savings telemetry." },
    rates: { title: "Rate Card", subtitle: "Transparent multi-rail fee, FX spread, and speed comparison." },
    profile: { title: "Profile", subtitle: "Verified identity, linked funding instruments, and workspace controls." }
  };

  // ================= Toast & Modal =================
  function toast(msg) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, bodyHtml, onMount, extraClass = "") {
    const root = document.getElementById("modal-root");
    root.hidden = false;
    root.innerHTML = `
      <div class="modal-card ${extraClass}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head">
          <h3 class="modal-title">${esc(title)}</h3>
          <button class="icon-btn" id="modal-close-btn" aria-label="Close">✕</button>
        </div>
        <div>${bodyHtml}</div>
      </div>
    `;
    root.querySelector("#modal-close-btn").onclick = closeModal;
    root.onclick = (e) => { if (e.target === root) closeModal(); };
    if (onMount) onMount(root);
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    const vid = root.querySelector("video");
    if (vid) { try { vid.pause(); } catch (_) {} }
    root.hidden = true;
    root.innerHTML = "";
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function formatMdBold(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`(.+?)`/g, '<code class="mono" style="font-size:12px;background:#eceae4;padding:1px 5px;border-radius:4px;">$1</code>');
  }

  // ================= Core Payment Execution =================
  function executePayment({ record, amount, rail, note, billId }) {
    const netOut = +(amount - (rail.discount || 0) + (rail.totalCost || 0)).toFixed(2);
    state.user.balance = +(state.user.balance - netOut).toFixed(2);
    state.user.spentToday = +(state.user.spentToday + amount).toFixed(2);

    const traceId = "UPA-" + Math.random().toString(16).slice(2, 6).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);
    const tx = {
      id: "tx_" + Date.now(),
      name: record.name,
      upa: record.upa,
      initials: record.initials,
      color: record.color || "#035388",
      note: note || "UPA Payment",
      amount: -netOut,
      rail: rail.name,
      fee: rail.totalCost || 0,
      saved: rail.savings || 0,
      discount: rail.discount || 0,
      speed: rail.speed || "Instant",
      date: "Just now",
      traceId,
      status: "Settled"
    };
    state.activity.unshift(tx);

    const nowTime = new Date().toTimeString().slice(0, 5);
    state.agentLogs.unshift({
      time: nowTime,
      agent: "Orchestrator",
      text: `Settled ${fmtMoney(netOut)} to ${record.upa} via ${rail.name} (${rail.speed}). Saved ${fmtMoney(rail.savings || 0)} vs. legacy rails · ${traceId}.`
    });

    if (billId) {
      const b = state.bills.find((x) => x.id === billId);
      if (b) b.status = "Paid";
    }

    saveState();
    return tx;
  }

  // ================= Navigation & Shell Rendering =================
  function navigate(view, opts = {}) {
    activeView = view;
    if (opts.prefillUPA) {
      payForm.upa = opts.prefillUPA;
      if (opts.prefillAmount != null) payForm.amount = String(opts.prefillAmount);
      if (opts.prefillNote != null) payForm.note = opts.prefillNote;
      payForm.goal = state.policy.defaultGoal;
      pipeline = null;
    }
    closeMobileDrawer();
    renderAll();
    if (opts.autoResolve && view === "pay") {
      runPipeline();
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function closeMobileDrawer() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("drawer-backdrop").hidden = true;
  }

  function renderSidebar() {
    const openBills = state.bills.filter((b) => b.status === "Open").length;
    const pendingAppr = state.approvals.length;

    const groups = [
      {
        label: "Core",
        items: [
          { id: "dashboard", label: "Dashboard", icon: "dashboard" },
          { id: "assistant", label: "Pay Assistant", icon: "assistant" },
          { id: "pay", label: "Pay to an ID", icon: "pay" },
          { id: "activity", label: "Activity", icon: "activity" }
        ]
      },
      {
        label: "Agent & Payables",
        items: [
          { id: "bills", label: "Bills & Connections", icon: "bills", badge: openBills ? String(openBills) : "", badgeClass: "green" },
          { id: "agents", label: "Agents", icon: "agents", badge: pendingAppr ? String(pendingAppr) : "" }
        ]
      },
      {
        label: "Network & Pricing",
        items: [
          { id: "directory", label: "UPA Directory", icon: "directory" },
          { id: "insights", label: "Routing Insights", icon: "insights" },
          { id: "rates", label: "Rate Card", icon: "rates" },
          { id: "profile", label: "Profile", icon: "profile" }
        ]
      }
    ];

    document.getElementById("sidebar-nav").innerHTML = groups
      .map(
        (g) => `
      <div>
        <div class="nav-group-label">${g.label}</div>
        <div class="nav-list">
          ${g.items
            .map(
              (item) => `
            <button class="nav-item ${activeView === item.id ? "active" : ""}" data-nav="${item.id}">
              <span class="nav-item-left">${ICONS[item.icon]}<span>${item.label}</span></span>
              ${item.badge ? `<span class="nav-badge ${item.badgeClass || ""}">${item.badge}</span>` : ""}
            </button>
          `
            )
            .join("")}
        </div>
      </div>
    `
      )
      .join("");

    const pct = Math.min(100, Math.round((state.user.spentToday / state.policy.dailyLimit) * 100));
    document.getElementById("sidebar-agent-widget").innerHTML = `
      <div class="agent-widget-head">
        <span class="agent-widget-label"><span class="pulse-dot"></span>PAYER AGENT</span>
        <span class="agent-goal-pill">${esc(state.policy.defaultGoal)}</span>
      </div>
      <div class="agent-widget-meta">
        <div>Auto-approve under <strong class="tabular">${fmtMoney(state.policy.autoApproveUnder)}</strong></div>
        <div>Spent today <strong class="tabular">${fmtMoney(state.user.spentToday)}</strong> of ${fmtMoney(state.policy.dailyLimit)}</div>
      </div>
      <div class="spend-bar"><div class="spend-bar-fill" style="width:${pct}%"></div></div>
    `;

    // Mobile bottom bar (5 core tabs)
    const mobTabs = [
      { id: "dashboard", label: "Home", icon: "dashboard" },
      { id: "pay", label: "Pay ID", icon: "pay" },
      { id: "assistant", label: "Assistant", icon: "assistant" },
      { id: "agents", label: "Agents", icon: "agents" },
      { id: "activity", label: "Activity", icon: "activity" }
    ];
    document.getElementById("mobile-bottom-nav").innerHTML = mobTabs
      .map(
        (t) => `
      <button class="mob-tab ${activeView === t.id ? "active" : ""}" data-nav="${t.id}">
        <span style="width:20px;height:20px;display:grid;place-items:center;">${ICONS[t.icon]}</span>
        <span>${t.label}</span>
      </button>
    `
      )
      .join("");
  }

  function renderTopbar() {
    const meta = VIEW_META[activeView] || VIEW_META.dashboard;
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    const dashBtn = document.getElementById("mode-dashboard");
    const asstBtn = document.getElementById("mode-assistant");
    dashBtn.classList.toggle("active", activeView !== "assistant");
    asstBtn.classList.toggle("active", activeView === "assistant");
  }

  // ================= VIEW 1: DASHBOARD =================
  function renderDashboard() {
    const people = state.directory.filter((d) => d.kind === "Person" || d.kind === "Cross-border").slice(0, 6);
    const businesses = state.directory.filter((d) => d.kind === "Business").slice(0, 3);
    const recent = state.activity.slice(0, 5);
    const pendingCount = state.approvals.length;
    const totalSaved = state.activity.reduce((s, t) => s + (t.saved || 0), 0);
    const instantCount = state.activity.filter((t) => /instant|sec/i.test(t.speed)).length;
    const instantPct = Math.round((instantCount / Math.max(1, state.activity.length)) * 100);
    const showTour = !localStorage.getItem("upa_tour_dismissed");

    return `
      ${
        showTour
          ? `
      <section class="tour-strip">
        <div class="tour-strip-left">
          <span class="badge badge-brand">Interactive UPA Demo</span>
          <span>New here? Watch the <strong>executive briefing</strong> or test a live agent-to-agent payment negotiation.</span>
        </div>
        <div class="tour-strip-actions">
          <button class="btn btn-soft btn-sm" id="tour-watch-btn">▶ Watch Intro</button>
          <button class="btn btn-primary btn-sm" id="tour-demo-btn">⚡ Try $1,200 Agent Demo</button>
          <button class="icon-btn" id="tour-dismiss-btn" style="width:28px;height:28px;font-size:12px;" title="Dismiss">✕</button>
        </div>
      </section>`
          : ""
      }

      <!-- Hero Balance Card -->
      <section class="hero-card">
        <div class="hero-top">
          <div>
            <div class="hero-eyebrow">
              <span>Available Balance</span>
              <span style="opacity:.45">•</span>
              <span>${esc(state.user.idvStatus)}</span>
            </div>
            <div class="hero-balance tabular">${fmtMoney(state.user.balance)}</div>
            <div class="hero-handle-row">
              <button class="hero-handle-pill" id="copy-upa-btn" title="Copy Universal Payment Address">
                <span>${esc(state.user.handle)} · UPA <strong>${esc(state.user.upa)}</strong></span>
                ${ICONS.copy}
              </button>
              <button class="hero-handle-pill" id="open-qr-btn">
                <span style="width:14px;height:14px;display:inline-flex;">${ICONS.qr}</span>
                <span>Show QR</span>
              </button>
            </div>
          </div>
          <div class="hero-actions">
            <button class="hero-cta-primary" data-nav="pay">
              <span style="width:15px;height:15px;display:inline-flex;">${ICONS.pay}</span>
              Pay to an ID
            </button>
            <button class="hero-cta-ghost" id="hero-intro-btn">▶ Intro (1:49)</button>
            <button class="hero-cta-ghost" id="hero-topup-btn">+ Top Up</button>
          </div>
        </div>

        <div class="hero-metrics tabular">
          <button class="hero-metric" data-nav="insights">
            <div class="hero-metric-label">Saved vs. Legacy Rails</div>
            <div class="hero-metric-val">${fmtMoney(totalSaved)} <span style="font-size:11.5px;font-weight:500;color:#bae6fd;">live</span></div>
          </button>
          <button class="hero-metric" data-nav="insights">
            <div class="hero-metric-label">Instant Finality Rate</div>
            <div class="hero-metric-val">${instantPct}% <span style="font-size:11.5px;font-weight:500;color:#bae6fd;">&lt;15s</span></div>
          </button>
          <button class="hero-metric" data-nav="agents">
            <div class="hero-metric-label">Payer Agent Policy</div>
            <div class="hero-metric-val">${esc(state.policy.defaultGoal)} <span style="font-size:11.5px;font-weight:500;color:#bae6fd;">· Auto &lt; ${fmtMoney(state.policy.autoApproveUnder)}</span></div>
          </button>
        </div>
      </section>

      ${
        pendingCount > 0
          ? `
      <div class="approval-banner">
        <div class="approval-banner-left">
          <span class="badge badge-warn">${pendingCount} pending</span>
          <span>Your Payer Agent negotiated <strong>${pendingCount} payment${pendingCount > 1 ? "s" : ""}</strong> awaiting your approval (above ${fmtMoney(state.policy.autoApproveUnder)} limit).</span>
        </div>
        <button class="btn btn-primary btn-sm" data-nav="agents">Review Approvals ›</button>
      </div>`
          : ""
      }

      <!-- Quick Actions (6 balanced tiles) -->
      <section class="quick-grid">
        <button class="quick-tile" data-nav="pay">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.pay}</span></span>
          <span class="quick-label">Pay to an ID</span>
        </button>
        <button class="quick-tile" data-nav="assistant">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.assistant}</span></span>
          <span class="quick-label">Pay Assistant</span>
        </button>
        <button class="quick-tile" id="qa-request-btn">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.request}</span></span>
          <span class="quick-label">Request</span>
        </button>
        <button class="quick-tile" id="qa-topup-btn">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.plus}</span></span>
          <span class="quick-label">Top Up</span>
        </button>
        <button class="quick-tile" data-nav="bills">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.bills}</span></span>
          <span class="quick-label">Bills (${state.bills.filter((b) => b.status === "Open").length})</span>
        </button>
        <button class="quick-tile" data-nav="directory">
          <span class="quick-icon"><span style="width:19px;height:19px;display:grid;place-items:center;">${ICONS.directory}</span></span>
          <span class="quick-label">Directory</span>
        </button>
      </section>

      <!-- Send to Identities -->
      <section>
        <div class="section-head">
          <h2 class="section-title">Send to Identities</h2>
          <button class="link-btn" data-nav="directory">See all ›</button>
        </div>
        <div class="identity-strip">
          ${people
            .map(
              (p) => `
            <button class="identity-pill" data-pay-upa="${esc(p.upa)}">
              <div class="id-avatar" style="background:${p.color}">
                ${esc(p.initials)}
                ${p.hasAgent ? `<span class="id-agent-ring" title="Payee Agent enabled">✦</span>` : ""}
              </div>
              <span class="id-name">${esc(p.shortName)}</span>
              <span class="id-meta">${esc(p.tag.split("·")[0].trim())}</span>
            </button>
          `
            )
            .join("")}
          <button class="identity-pill dashed" data-nav="directory">
            <div class="id-avatar" style="background:#e9e7e2;color:#686662;">+</div>
            <span class="id-name">Register</span>
            <span class="id-meta">New UPA</span>
          </button>
        </div>
      </section>

      <!-- Pay a Business + Recent Activity -->
      <div class="two-col">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Pay a Business</h2>
            <button class="link-btn" data-nav="directory">See all ›</button>
          </div>
          <div class="list-stack">
            ${businesses
              .map(
                (b) => `
              <button class="list-row" data-pay-upa="${esc(b.upa)}">
                <span class="list-row-left">
                  <span class="id-avatar square" style="background:${b.color};width:40px;height:40px;font-size:13px;">${esc(b.initials)}</span>
                  <span>
                    <span class="list-row-title">${esc(b.name)} ${b.verified ? ICONS.shield : ""}</span>
                    <span class="list-row-sub">${esc(b.tag)}</span>
                  </span>
                </span>
                <span style="color:var(--ink-muted)">${ICONS.chevron}</span>
              </button>
            `
              )
              .join("")}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Activity</h2>
            <button class="link-btn" data-nav="activity">See all ›</button>
          </div>
          <div class="list-stack">
            ${recent
              .map(
                (tx) => `
              <button class="list-row" data-tx-id="${esc(tx.id)}">
                <span class="list-row-left">
                  <span class="id-avatar" style="background:${tx.color};width:38px;height:38px;font-size:12.5px;">${esc(tx.initials)}</span>
                  <span>
                    <span class="list-row-title">${esc(tx.name)}</span>
                    <span class="list-row-sub">${esc(tx.note)} · ${esc(tx.date)}</span>
                  </span>
                </span>
                <span class="list-row-right">
                  <div class="${tx.amount < 0 ? "amount-neg" : "amount-pos"} tabular">${fmtMoney(tx.amount, true)}</div>
                  <div class="rail-sub">${esc(tx.rail)}</div>
                </span>
              </button>
            `
              )
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  // ================= VIEW 2: PAY ASSISTANT =================
  function renderAssistant() {
    const suggestions = [
      "Pay Bob $1,200 fastest",
      "Cheapest way to pay Priya $1,500 in India",
      "Send Ana $420 to Mexico",
      "Check my open bills",
      "What is my daily spend limit?"
    ];
    return `
      <section class="chat-shell">
        <div class="chat-messages" id="chat-messages">
          ${chatMessages
            .map(
              (m, idx) => `
            <div class="chat-bubble ${m.sender}">
              <div>${formatMdBold(m.text)}</div>
              ${
                m.quote
                  ? `
                <div class="chat-quote-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div>
                      <strong>${esc(m.quote.record.name)}</strong>
                      <span class="mono" style="font-size:11.5px;color:var(--ink-secondary);margin-left:6px;">${esc(m.quote.record.upa)}</span>
                    </div>
                    <span class="badge badge-brand">${esc(m.quote.rail.name)} · ${m.quote.rail.score}/100</span>
                  </div>
                  <div class="rail-metrics tabular">
                    <span>Amount: <strong>${fmtMoney(m.quote.amount)}</strong></span>
                    <span>Rail cost: <strong>${fmtMoney(m.quote.rail.totalCost)}</strong></span>
                    ${m.quote.rail.discount > 0 ? `<span style="color:var(--credit);">Discount: <strong>-${fmtMoney(m.quote.rail.discount)}</strong></span>` : ""}
                    <span>Speed: <strong>${esc(m.quote.rail.speed)}</strong></span>
                  </div>
                  <div style="display:flex;gap:8px;margin-top:4px;flex-wrap:wrap;">
                    ${
                      m.executed
                        ? `<span class="badge badge-green">✓ Settled · ${esc(m.executed.traceId)}</span>`
                        : `<button class="btn btn-primary btn-sm" data-chat-exec="${idx}">Execute via ${esc(m.quote.rail.name)}</button>
                           <button class="btn btn-secondary btn-sm" data-chat-inspect="${idx}">Inspect Full Pipeline</button>`
                    }
                  </div>
                </div>`
                  : ""
              }
            </div>
          `
            )
            .join("")}
        </div>
        <div class="chat-composer">
          <div class="preset-row" style="margin-top:0;">
            ${suggestions.map((s) => `<button class="preset-chip" data-chat-chip="${esc(s)}">${esc(s)}</button>`).join("")}
          </div>
          <form id="chat-form" class="chat-input-row">
            <input id="chat-input" class="input" type="text" placeholder="Message Pay Assistant UPA... (e.g., Pay Bob $350 for invoice)" autocomplete="off" />
            <button type="submit" class="btn btn-primary">Send</button>
          </form>
        </div>
      </section>
    `;
  }

  // ================= VIEW 3: PAY TO AN ID (CORE PIPELINE) =================
  function renderPayToId() {
    const presets = [
      { label: "bob@supplier.com · $1,200 invoice", upa: "bob@supplier.com", amount: "1200", purpose: "Invoice / B2B", note: "Q4 supply invoice #418" },
      { label: "priya@designstudio.in · $1,500 India", upa: "priya@designstudio.in", amount: "1500", purpose: "Cross-border Contractor", note: "Design system milestone" },
      { label: "Priya's Skydo account · $2,400", upa: "skydo:priya-design-in", amount: "2400", purpose: "Invoice / B2B", note: "Retainer payout" },
      { label: "ana@studio.mx · $420 Mexico", upa: "ana@studio.mx", amount: "420", purpose: "Cross-border Contractor", note: "Illustration pack" },
      { label: "newvendor@unregistered.io · $325", upa: "newvendor@unregistered.io", amount: "325", purpose: "Personal / Escrow", note: "First-time claim link payout" }
    ];

    let pipelineHtml = "";
    if (pipeline) {
      const { resolution, amount, goal, rails, selectedRailName, negotiation, executedReceipt } = pipeline;
      const rec = resolution.record;
      const sel = rails.find((r) => r.name === selectedRailName) || rails[0];
      const autoApprove = amount < state.policy.autoApproveUnder;
      const withinLimit = state.user.spentToday + amount <= state.policy.dailyLimit;
      const sufficientFunds = state.user.balance >= sel.netPayable;

      const fxInfo = state.rateCard.fxRates[rec.currency];
      const fxLine =
        rec.currency !== "USD" && fxInfo
          ? ` · Recipient receives ≈ ${fxInfo.symbol}${((amount - sel.fxCost) * fxInfo.rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${rec.currency}`
          : "";

      pipelineHtml = `
        <div class="pipeline-wrap">
          <!-- Live Animated A2A Protocol Visualizer -->
          <div class="a2a-visual">
            <div class="a2a-visual-head">
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="pulse-dot"></span>
                <strong style="font-size:13px;letter-spacing:.03em;text-transform:uppercase;color:#7dd3fc;">Live Agent-to-Agent Protocol</strong>
              </div>
              <span class="mono" style="font-size:11.5px;color:#e0f2fe;background:rgba(255,255,255,0.12);padding:3px 9px;border-radius:999px;">Negotiated in 142ms · Selected ${esc(sel.name)}</span>
            </div>
            <div class="a2a-nodes">
              <div class="a2a-node">
                <div class="a2a-node-tag" style="color:#38bdf8;">Payer Agent</div>
                <div class="a2a-node-title">${esc(state.user.upa)}</div>
                <div class="a2a-node-sub">${esc(goal)} · ${fmtMoney(amount)}</div>
              </div>
              <div class="a2a-link"></div>
              <div class="a2a-node" style="border-color:rgba(56,189,248,0.48);background:rgba(14,165,233,0.16);">
                <div class="a2a-node-tag" style="color:#fbbf24;">Routing Agent</div>
                <div class="a2a-node-title">${esc(sel.name)} (${sel.score}/100)</div>
                <div class="a2a-node-sub">${fmtMoney(sel.totalCost)} cost · ${esc(sel.speed)}</div>
              </div>
              <div class="a2a-link delay"></div>
              <div class="a2a-node">
                <div class="a2a-node-tag" style="color:#93c5fd;">${rec.hasAgent ? "Payee Agent" : "UPA Escrow"}</div>
                <div class="a2a-node-title">${esc(rec.upa)}</div>
                <div class="a2a-node-sub">${rec.earlyPayDiscountPct > 0 ? rec.earlyPayDiscountPct + "% instant rebate" : esc(rec.country + " / " + rec.currency)}</div>
              </div>
            </div>
          </div>

          <!-- Stage 1: Resolved UPA -->
          <div class="stage-card">
            <div class="stage-head">
              <div class="stage-title-wrap">
                <span class="stage-num">1</span>
                <h3 class="stage-title">Resolved UPA Identity</h3>
              </div>
              <span class="badge ${resolution.found ? "badge-green" : "badge-warn"}">
                ${resolution.found ? "Verified UPA Record" : "Unregistered · Escrow Claim Link"}
              </span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="id-avatar" style="background:${rec.color}">${esc(rec.initials)}</div>
                <div>
                  <div style="font-weight:700;font-size:15px;">${esc(rec.name)} <span class="mono" style="font-weight:500;font-size:12px;color:var(--ink-secondary);">${esc(rec.upa)}</span></div>
                  <div style="font-size:12.5px;color:var(--ink-secondary);">${esc(rec.country)} (${esc(rec.currency)}) · ${rec.hasAgent ? "Payee runs autonomous agent" : "Static directory profile"}</div>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${rec.instruments.map((inst) => `<span class="badge">${esc(inst)}</span>`).join("")}
              </div>
            </div>
            <p style="margin:10px 0 0;font-size:12.5px;color:var(--ink-secondary);">${esc(rec.notes)}</p>
          </div>

          <!-- Stage 2: Agent Negotiation -->
          <div class="stage-card">
            <div class="stage-head">
              <div class="stage-title-wrap">
                <span class="stage-num">2</span>
                <h3 class="stage-title">Agent-to-Agent Negotiation</h3>
              </div>
              <span class="badge badge-brand">Live A2A Protocol · 142ms</span>
            </div>
            <div class="negotiation-log">
              ${negotiation
                .map(
                  (m) => `
                <div class="neg-msg ${m.kind}">
                  <div>
                    <div class="neg-role">${esc(m.role)}</div>
                    <div>${esc(m.text)}</div>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>

          <!-- Stage 3: Routing Agent Scores -->
          <div class="stage-card">
            <div class="stage-head">
              <div class="stage-title-wrap">
                <span class="stage-num">3</span>
                <h3 class="stage-title">Routing Agent Rail Scores</h3>
              </div>
              <span class="badge">Objective: ${esc(goal)} · Click any rail to override</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${rails
                .map(
                  (r, idx) => `
                <div class="rail-option ${r.name === sel.name ? "selected" : ""}" data-select-rail="${esc(r.name)}">
                  <div class="rail-option-top">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:14px;">${esc(r.name)}</strong>
                      <span class="badge">${esc(r.category)}</span>
                      ${idx === 0 ? `<span class="badge badge-green">Recommended</span>` : ""}
                      ${r.discount > 0 ? `<span class="badge badge-brand">-${fmtMoney(r.discount)} early-pay rebate</span>` : ""}
                    </div>
                    <div class="tabular" style="font-weight:700;color:var(--brand);font-size:14px;">Score ${r.score}/100</div>
                  </div>
                  <div class="rail-score-track"><div class="rail-score-bar" style="width:${r.score}%"></div></div>
                  <div class="rail-metrics tabular">
                    <span>Rail fee: <strong>${fmtMoney(r.fee)}</strong></span>
                    <span>FX spread: <strong>${fmtMoney(r.fxCost)}</strong></span>
                    <span>Speed: <strong>${esc(r.speed)}</strong></span>
                    <span>Reliability: <strong>${r.reliability}%</strong></span>
                    <span style="color:var(--credit);">Saves <strong>${fmtMoney(r.savings)}</strong> vs. legacy</span>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>

          <!-- Stage 4: Orchestration Checks & Execute -->
          <div class="stage-card">
            <div class="stage-head">
              <div class="stage-title-wrap">
                <span class="stage-num">4</span>
                <h3 class="stage-title">Orchestration Checks & Settlement Summary</h3>
              </div>
              <span class="badge ${autoApprove ? "badge-green" : "badge-warn"}">
                ${autoApprove ? "Eligible for Auto-Approve" : "Human Confirmation Required"}
              </span>
            </div>
            <div class="check-grid">
              <div class="check-item">${ICONS.check}<span>IDV & Sanctions Screening: <strong>Cleared</strong></span></div>
              <div class="check-item">${ICONS.check}<span>Daily Spend Limit: <strong>${withinLimit ? "Within limit" : "Exceeds daily limit"}</strong></span></div>
              <div class="check-item">${ICONS.check}<span>Liquidity Check: <strong>${sufficientFunds ? "Funded (" + fmtMoney(state.user.balance) + ")" : "Low balance"}</strong></span></div>
              <div class="check-item">${ICONS.check}<span>Policy Gate: <strong>${autoApprove ? "Under " + fmtMoney(state.policy.autoApproveUnder) : "Above " + fmtMoney(state.policy.autoApproveUnder) + " threshold"}</strong></span></div>
            </div>

            ${
              sel.savings > 0 && !executedReceipt
                ? `
              <div class="savings-callout tabular">
                <span><strong>Routing Advantage:</strong> Paying via <strong>${esc(sel.name)}</strong> saves <strong>${fmtMoney(sel.savings)}</strong> vs. legacy wire/card rails${fxLine}.</span>
                <span class="badge badge-green">${esc(sel.speed)} finality</span>
              </div>`
                : ""
            }

            ${
              executedReceipt
                ? `
              <!-- Stage 5: Receipt -->
              <div class="receipt-banner">
                <div>
                  <div style="font-size:12px;opacity:.82;text-transform:uppercase;letter-spacing:.05em;font-weight:700;">✓ Stage 5 · Execution Receipt</div>
                  <div style="font-size:22px;font-weight:700;margin-top:3px;" class="tabular">${fmtMoney(Math.abs(executedReceipt.amount))} settled via ${esc(executedReceipt.rail)}</div>
                  <div style="font-size:12.5px;opacity:.9;margin-top:4px;">Trace <span class="mono">${esc(executedReceipt.traceId)}</span> · Outcome logged and fed back into Routing Insights.</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="hero-cta-primary" id="new-payment-btn">New payment</button>
                  <button class="hero-cta-ghost" data-nav="activity">View activity</button>
                </div>
              </div>
            `
                : `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--border);">
                <div class="tabular">
                  <div style="font-size:12px;color:var(--ink-secondary);">Total debit (${esc(sel.name)})</div>
                  <div style="font-size:24px;font-weight:700;">${fmtMoney(sel.netPayable)} ${sel.discount > 0 ? `<span style="font-size:12.5px;color:var(--credit);font-weight:600;">(includes -${fmtMoney(sel.discount)} rebate)</span>` : ""}</div>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                  ${
                    !autoApprove
                      ? `<button class="btn btn-secondary" id="queue-approval-btn">Send to Approvals Queue</button>`
                      : ""
                  }
                  <button class="btn btn-primary" id="execute-payment-btn" ${!sufficientFunds ? "disabled" : ""}>
                    ${autoApprove ? "Auto-Execute Now" : "Approve & Execute"} (${fmtMoney(sel.netPayable)})
                  </button>
                </div>
              </div>
            `
            }
          </div>
        </div>
      `;
    }

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Payment Instruction</h2>
            <p class="card-desc">Type any email, phone, handle, or UPA — no bank routing numbers required.</p>
          </div>
        </div>
        <form id="pay-id-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="pay-upa">Pay to (Universal Payment Address, email, phone, or handle)</label>
            <input id="pay-upa" class="input" type="text" value="${esc(payForm.upa)}" placeholder="e.g. bob@supplier.com, priya@designstudio.in, @michaelchen" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="pay-amount">Amount (USD)</label>
            <input id="pay-amount" class="input tabular" type="number" step="0.01" min="1" value="${esc(payForm.amount)}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="pay-goal">Payer goal for this payment</label>
            <select id="pay-goal" class="select">
              ${["Balanced", "Lowest Cost", "Fastest", "Rewards"].map((g) => `<option value="${g}" ${payForm.goal === g ? "selected" : ""}>${g}</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="pay-purpose">Purpose</label>
            <select id="pay-purpose" class="select">
              ${["Invoice / B2B", "Cross-border Contractor", "Personal / P2P", "Merchant Checkout", "Personal / Escrow"].map((p) => `<option value="${p}" ${payForm.purpose === p ? "selected" : ""}>${p}</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="pay-note">Note / Invoice reference</label>
            <input id="pay-note" class="input" type="text" value="${esc(payForm.note)}" placeholder="Optional memo" />
          </div>
          <div class="form-field full" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <span style="font-size:12px;color:var(--ink-secondary);">Try a live scenario:</span>
            <button type="submit" class="btn btn-primary">Resolve & Route →</button>
          </div>
        </form>
        <div class="preset-row">
          ${presets
            .map(
              (p, i) => `<button type="button" class="preset-chip" data-preset="${i}">${esc(p.label)}</button>`
            )
            .join("")}
        </div>
      </section>
      ${pipelineHtml}
    `;
  }

  function runPipeline() {
    const amt = Math.max(1, parseFloat(payForm.amount) || 100);
    const resolution = resolveUPA(payForm.upa, state.directory);
    const rails = scoreRails({
      record: resolution.record,
      amount: amt,
      goal: payForm.goal,
      policy: state.policy,
      gasUsd: state.rateCard.gasUsd
    });
    const negotiation = buildNegotiation({
      found: resolution.found,
      record: resolution.record,
      amount: amt,
      goal: payForm.goal,
      policy: state.policy,
      rankedRails: rails
    });
    pipeline = {
      resolution,
      amount: amt,
      purpose: payForm.purpose,
      note: payForm.note,
      goal: payForm.goal,
      rails,
      selectedRailName: rails[0].name,
      negotiation,
      executedReceipt: null
    };
    renderMain();
  }

  // ================= VIEW 4: BILLS & CONNECTIONS =================
  function renderBills() {
    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Connected Sources</h2>
            <p class="card-desc">Connect your inbox and accounting tools so your Payer Agent discovers bills automatically.</p>
          </div>
        </div>
        <div class="two-col">
          ${state.connections
            .map(
              (c) => `
            <div style="border:1px solid var(--border);border-radius:12px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="id-avatar square" style="background:${c.color};width:38px;height:38px;">${esc(c.letter)}</div>
                <div>
                  <div style="font-weight:700;font-size:13.5px;">${esc(c.name)}</div>
                  <div style="font-size:12px;color:var(--ink-secondary);">${esc(c.desc)}</div>
                </div>
              </div>
              ${
                c.connected
                  ? `<button class="btn btn-soft btn-sm" data-toggle-conn="${c.id}">Connected ✓</button>`
                  : `<button class="btn btn-secondary btn-sm" data-toggle-conn="${c.id}">Connect</button>`
              }
            </div>
          `
            )
            .join("")}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Bills & Invoices</h2>
            <p class="card-desc">Each invoice is pre-matched to a verified Universal Payment Address.</p>
          </div>
          <span class="badge badge-brand">${state.bills.filter((b) => b.status === "Open").length} open</span>
        </div>
        <div class="list-stack">
          ${state.bills
            .map(
              (b) => `
            <div class="list-row" style="cursor:default;">
              <div class="list-row-left">
                <div class="id-avatar square" style="background:var(--surface-tint);color:var(--brand);width:40px;height:40px;">${ICONS.bills}</div>
                <div>
                  <div class="list-row-title">
                    ${esc(b.vendor)}
                    <span class="badge">${esc(b.invoiceNo)}</span>
                    <span class="badge ${b.status === "Paid" ? "badge-green" : "badge-warn"}">${esc(b.status)}</span>
                  </div>
                  <div class="list-row-sub">${esc(b.source)} · ${esc(b.due)} · <span style="color:var(--brand);font-weight:600;">${esc(b.discountText)}</span></div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="tabular" style="font-weight:700;font-size:15px;">${fmtMoney(b.amount)}</div>
                ${
                  b.status === "Open"
                    ? `<button class="btn btn-primary btn-sm" data-pay-bill="${b.id}">Pay with Agent</button>`
                    : `<span class="badge badge-green">Settled</span>`
                }
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </section>
    `;
  }

  // ================= VIEW 5: AGENTS =================
  function renderAgents() {
    return `
      <div class="two-col-weighted">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Payer Agent Policy</h2>
              <p class="card-desc">Guardrails governing every autonomous negotiation and settlement.</p>
            </div>
            <span class="badge badge-green">Active</span>
          </div>
          <div class="form-grid">
            <div class="form-field full">
              <label class="form-label" for="pol-goal">Default optimization goal</label>
              <select id="pol-goal" class="select">
                ${["Balanced", "Lowest Cost", "Fastest", "Rewards"].map((g) => `<option value="${g}" ${state.policy.defaultGoal === g ? "selected" : ""}>${g}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="pol-auto">Auto-approve under (USD)</label>
              <input id="pol-auto" class="input tabular" type="number" min="0" step="50" value="${state.policy.autoApproveUnder}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pol-daily">Daily spend limit (USD)</label>
              <input id="pol-daily" class="input tabular" type="number" min="100" step="100" value="${state.policy.dailyLimit}" />
            </div>
          </div>
          <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:8px;">
            <div class="switch-row">
              <div>
                <div style="font-weight:600;font-size:13.5px;">Allow stablecoin rails (USDC on Base)</div>
                <div style="font-size:12px;color:var(--ink-secondary);">Enables 2-second 24/7 programmable settlement & low-FX cross-border routes.</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="pol-usdc" ${state.policy.allowStablecoin ? "checked" : ""} />
                <span class="switch-slider"></span>
              </label>
            </div>
            <div class="switch-row">
              <div>
                <div style="font-weight:600;font-size:13.5px;">Negotiate early-pay discounts</div>
                <div style="font-size:12px;color:var(--ink-secondary);">Automatically request instant-settlement rebates from payee agents.</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="pol-disc" ${state.policy.negotiateDiscounts ? "checked" : ""} />
                <span class="switch-slider"></span>
              </label>
            </div>
          </div>
          <div style="margin-top:12px;display:flex;justify-content:flex-end;">
            <button class="btn btn-primary" id="save-policy-btn">Save Agent Policy</button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Needs Your Approval</h2>
              <p class="card-desc">Negotiated payments exceeding ${fmtMoney(state.policy.autoApproveUnder)}.</p>
            </div>
            <span class="badge ${state.approvals.length ? "badge-warn" : "badge-green"}">${state.approvals.length} queued</span>
          </div>
          ${
            state.approvals.length === 0
              ? `<p style="color:var(--ink-secondary);font-size:13px;margin:8px 0;">All clear — no pending agent approvals.</p>`
              : `<div style="display:flex;flex-direction:column;gap:12px;">
                  ${state.approvals
                    .map(
                      (a) => `
                    <div style="border:1px solid var(--border);border-radius:12px;padding:14px;background:var(--surface-subtle);">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                        <div>
                          <div style="font-weight:700;">${esc(a.payeeName)} <span class="mono" style="font-size:11.5px;color:var(--ink-secondary);font-weight:400;">${esc(a.upa)}</span></div>
                          <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">${esc(a.note)} · ${esc(a.createdAt)}</div>
                        </div>
                        <div class="tabular" style="text-align:right;">
                          <div style="font-weight:700;font-size:16px;">${fmtMoney(a.netAmount)}</div>
                          <div style="font-size:11.5px;color:var(--credit);">Saves ${fmtMoney(a.savings)}</div>
                        </div>
                      </div>
                      <p style="font-size:12px;color:var(--ink-secondary);margin:8px 0 10px;">${esc(a.reason)}</p>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                        <span class="badge badge-brand">Rail: ${esc(a.rail)} (${fmtMoney(a.fee)} fee)</span>
                        <div style="display:flex;gap:8px;">
                          <button class="btn btn-danger-soft btn-sm" data-reject-appr="${a.id}">Reject</button>
                          <button class="btn btn-primary btn-sm" data-approve-appr="${a.id}">Approve & Settle</button>
                        </div>
                      </div>
                    </div>
                  `
                    )
                    .join("")}
                </div>`
          }
        </section>
      </div>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Live Agent Log</h2>
          <span class="badge">${state.agentLogs.length} events</span>
        </div>
        <div class="negotiation-log">
          ${state.agentLogs
            .slice(0, 8)
            .map(
              (l) => `
            <div class="neg-msg ${l.agent.includes("Routing") ? "router" : "payer"}">
              <div style="width:100%;display:flex;justify-content:space-between;gap:12px;">
                <div><span class="neg-role">${esc(l.agent)}</span><div>${esc(l.text)}</div></div>
                <span class="mono" style="font-size:11.5px;color:var(--ink-muted);flex-shrink:0;">${esc(l.time)}</span>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </section>
    `;
  }

  // ================= VIEW 6: UPA DIRECTORY =================
  function renderDirectory() {
    const q = dirFilter.q.trim().toLowerCase();
    const filtered = state.directory.filter((d) => {
      const matchKind = dirFilter.kind === "All" || (dirFilter.kind === "Agent" ? d.hasAgent : d.kind === dirFilter.kind);
      const matchQ = !q || d.name.toLowerCase().includes(q) || d.upa.toLowerCase().includes(q) || d.tag.toLowerCase().includes(q);
      return matchKind && matchQ;
    });

    return `
      <div class="two-col-weighted">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Search the UPA Directory</h2>
              <p class="card-desc">${state.directory.length} verified identities across bank, wallet, card, and stablecoin.</p>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
            <input id="dir-search" class="input" style="flex:1;min-width:180px;" type="text" placeholder="Search handle, name, or corridor..." value="${esc(dirFilter.q)}" />
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${["All", "Person", "Business", "Cross-border", "Agent"]
                .map(
                  (k) => `<button class="btn btn-sm ${dirFilter.kind === k ? "btn-primary" : "btn-secondary"}" data-dir-kind="${k}">${k === "Agent" ? "Has Agent" : k}</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="list-stack">
            ${filtered
              .map(
                (d) => `
              <div class="list-row" style="cursor:default;">
                <div class="list-row-left">
                  <div class="id-avatar ${d.kind === "Business" ? "square" : ""}" style="background:${d.color};width:40px;height:40px;font-size:13px;">${esc(d.initials)}</div>
                  <div>
                    <div class="list-row-title">
                      ${esc(d.name)} ${d.verified ? ICONS.shield : ""}
                      ${d.hasAgent ? `<span class="badge badge-brand">Agent</span>` : ""}
                    </div>
                    <div class="list-row-sub mono" style="font-size:11.5px;">${esc(d.upa)} · ${esc(d.country)}/${esc(d.currency)}</div>
                    <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                      ${d.instruments.slice(0, 4).map((inst) => `<span class="badge" style="font-size:10.5px;padding:1px 7px;">${esc(inst)}</span>`).join("")}
                    </div>
                  </div>
                </div>
                <button class="btn btn-soft btn-sm" data-pay-upa="${esc(d.upa)}">Pay</button>
              </div>
            `
              )
              .join("")}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Register a Universal Payment Address</h2>
              <p class="card-desc">One handle maps to every instrument you accept.</p>
            </div>
          </div>
          <form id="register-upa-form" class="form-grid">
            <div class="form-field full">
              <label class="form-label" for="reg-upa">Address (email, handle, phone, or UPA)</label>
              <input id="reg-upa" class="input" required placeholder="e.g. billing@acme.io" />
            </div>
            <div class="form-field full">
              <label class="form-label" for="reg-name">Display name</label>
              <input id="reg-name" class="input" required placeholder="e.g. Acme Robotics" />
            </div>
            <div class="form-field">
              <label class="form-label" for="reg-country">Country / currency</label>
              <select id="reg-country" class="select">
                <option value="US|USD">United States (USD)</option>
                <option value="IN|INR">India (INR)</option>
                <option value="MX|MXN">Mexico (MXN)</option>
                <option value="EU|EUR">European Union (EUR)</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="reg-discount">Early-pay discount (%)</label>
              <input id="reg-discount" class="input tabular" type="number" min="0" max="5" step="0.5" value="1.0" />
            </div>
            <div class="form-field full">
              <label class="form-label" for="reg-inst">Linked instruments (comma-separated)</label>
              <input id="reg-inst" class="input" value="FedNow, ACH Same-Day, USDC (Base)" />
            </div>
            <div class="form-field full">
              <div class="switch-row" style="padding:4px 0;">
                <span style="font-size:13px;font-weight:600;">Payee runs its own autonomous agent</span>
                <label class="switch">
                  <input type="checkbox" id="reg-agent" checked />
                  <span class="switch-slider"></span>
                </label>
              </div>
            </div>
            <div class="form-field full">
              <button type="submit" class="btn btn-primary" style="width:100%;">Register Address</button>
            </div>
          </form>
        </section>
      </div>
    `;
  }

  // ================= VIEW 7: ACTIVITY =================
  function renderActivity() {
    const q = activityFilter.q.trim().toLowerCase();
    const rails = ["all", ...new Set(state.activity.map((t) => t.rail))];
    const rows = state.activity.filter((t) => {
      const matchQ = !q || t.name.toLowerCase().includes(q) || t.note.toLowerCase().includes(q) || t.rail.toLowerCase().includes(q) || t.traceId.toLowerCase().includes(q);
      const matchDir = activityFilter.dir === "all" || (activityFilter.dir === "sent" ? t.amount < 0 : t.amount > 0);
      const matchRail = activityFilter.rail === "all" || t.rail === activityFilter.rail;
      return matchQ && matchDir && matchRail;
    });

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Settlement Ledger</h2>
            <p class="card-desc">Click any transaction to inspect its cryptographic UPA receipt and rail savings.</p>
          </div>
          <span class="badge">${rows.length} transactions</span>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <input id="act-search" class="input" style="flex:1;min-width:200px;" placeholder="Filter by recipient, note, rail, or trace ID..." value="${esc(activityFilter.q)}" />
          <select id="act-dir" class="select" style="width:auto;">
            <option value="all" ${activityFilter.dir === "all" ? "selected" : ""}>All directions</option>
            <option value="sent" ${activityFilter.dir === "sent" ? "selected" : ""}>Sent</option>
            <option value="received" ${activityFilter.dir === "received" ? "selected" : ""}>Received</option>
          </select>
          <select id="act-rail" class="select" style="width:auto;">
            ${rails.map((r) => `<option value="${esc(r)}" ${activityFilter.rail === r ? "selected" : ""}>${r === "all" ? "All rails" : esc(r)}</option>`).join("")}
          </select>
        </div>
        <div class="list-stack">
          ${rows
            .map(
              (tx) => `
            <button class="list-row" data-tx-id="${esc(tx.id)}">
              <span class="list-row-left">
                <span class="id-avatar" style="background:${tx.color};width:40px;height:40px;font-size:13px;">${esc(tx.initials)}</span>
                <span>
                  <span class="list-row-title">${esc(tx.name)} <span class="badge">${esc(tx.rail)}</span></span>
                  <span class="list-row-sub">${esc(tx.note)} · ${esc(tx.date)} · <span class="mono">${esc(tx.traceId)}</span></span>
                </span>
              </span>
              <span class="list-row-right tabular">
                <div class="${tx.amount < 0 ? "amount-neg" : "amount-pos"}">${fmtMoney(tx.amount, true)}</div>
                <div class="rail-sub" style="color:var(--credit);">Saved ${fmtMoney(tx.saved || 0)} · ${esc(tx.speed)}</div>
              </span>
            </button>
          `
            )
            .join("")}
        </div>
      </section>
    `;
  }

  // ================= VIEW 8: ROUTING INSIGHTS =================
  function renderInsights() {
    const totalVol = state.activity.reduce((s, t) => s + Math.abs(t.amount), 0);
    const totalSaved = state.activity.reduce((s, t) => s + (t.saved || 0), 0);
    const totalFees = state.activity.reduce((s, t) => s + (t.fee || 0), 0);
    const instantCount = state.activity.filter((t) => /instant|sec/i.test(t.speed)).length;
    const instantPct = Math.round((instantCount / Math.max(1, state.activity.length)) * 100);

    // Group volume by rail
    const railMap = {};
    state.activity.forEach((t) => {
      railMap[t.rail] = (railMap[t.rail] || 0) + Math.abs(t.amount);
    });
    const railBars = Object.entries(railMap).sort((a, b) => b[1] - a[1]);
    const maxRailVol = Math.max(1, ...railBars.map((x) => x[1]));

    return `
      <section class="kpi-grid tabular">
        <div class="kpi-card">
          <div class="kpi-label">Routed Volume</div>
          <div class="kpi-value">${fmtMoney(totalVol)}</div>
          <div class="kpi-sub">${state.activity.length} settled payments</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Savings vs. Legacy</div>
          <div class="kpi-value" style="color:var(--brand);">${fmtMoney(totalSaved)}</div>
          <div class="kpi-sub">Avg ${fmtMoney(totalSaved / Math.max(1, state.activity.length))} saved / tx</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Effective Rail Cost</div>
          <div class="kpi-value">${((totalFees / Math.max(1, totalVol)) * 100).toFixed(2)}%</div>
          <div class="kpi-sub">${fmtMoney(totalFees)} total fees paid</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Instant Finality Rate</div>
          <div class="kpi-value">${instantPct}%</div>
          <div class="kpi-sub">Sub-15s settlement share</div>
        </div>
      </section>

      <div class="two-col">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Volume by Selected Rail</h2>
              <p class="card-desc">Live distribution updated after every executed payment.</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${railBars
              .map(
                ([name, vol]) => `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px;">
                  <strong>${esc(name)}</strong>
                  <span class="tabular">${fmtMoney(vol)} (${Math.round((vol / totalVol) * 100)}%)</span>
                </div>
                <div class="rail-score-track" style="height:9px;">
                  <div class="rail-score-bar" style="width:${Math.round((vol / maxRailVol) * 100)}%"></div>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Closed-Loop Learning Engine</h2>
              <p class="card-desc">Every executed payment updates rail reliability, latency, and FX telemetry.</p>
            </div>
            <span class="badge badge-green">Live</span>
          </div>
          <div class="negotiation-log">
            <div class="neg-msg payer">
              <div><div class="neg-role">Domestic B2B Insight</div><div>Routing Agent unlocked <strong>1.5% early-pay discounts</strong> by shifting invoices from ACH to FedNow (&lt;5s finality).</div></div>
            </div>
            <div class="neg-msg router">
              <div><div class="neg-role">Cross-Border FX Telemetry</div><div>US → INR corridor saved <strong>71% vs. SWIFT</strong> using Skydo zero-FX-markup local settlement and Base USDC.</div></div>
            </div>
            <div class="neg-msg payee">
              <div><div class="neg-role">Agent Acceptance Rate</div><div><strong>${Math.round((state.directory.filter((d) => d.hasAgent).length / state.directory.length) * 100)}%</strong> of directory identities support direct agent-to-agent negotiation.</div></div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ================= VIEW 9: RATE CARD =================
  function renderRates() {
    const amt = Math.max(10, Number(rateState.amount) || 1500);
    const fx = state.rateCard.fxRates[rateState.corridor];
    const isCross = rateState.corridor !== "USD";

    const rows = state.rateCard.rails
      .filter((r) => (isCross ? !r.domesticOnly : !r.crossBorderOnly))
      .map((r) => {
        const fixed = r.name.includes("USDC") ? state.rateCard.gasUsd : r.fixed;
        const fee = +(fixed + amt * r.pct).toFixed(2);
        const fxCost = isCross ? +(amt * (r.fxBps / 10000)).toFixed(2) : 0;
        const total = +(fee + fxCost).toFixed(2);
        const recipientGets = (amt - fxCost) * fx.rate;
        return { ...r, fee, fxCost, total, recipientGets };
      })
      .sort((a, b) => a.total - b.total);

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">What It Costs to Send One Payment</h2>
            <p class="card-desc">Compare live rail fees, FX spreads, and speed across domestic and cross-border corridors.</p>
          </div>
          <button class="btn btn-soft btn-sm" id="refresh-gas-btn">↻ Refresh gas & FX estimates</button>
        </div>

        <div class="form-grid" style="margin-bottom:18px;">
          <div class="form-field">
            <label class="form-label" for="rc-amount">Example payment (USD)</label>
            <input id="rc-amount" class="input tabular" type="number" min="10" step="50" value="${amt}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rc-corridor">Corridor</label>
            <select id="rc-corridor" class="select">
              ${Object.entries(state.rateCard.fxRates)
                .map(([k, v]) => `<option value="${k}" ${rateState.corridor === k ? "selected" : ""}>${esc(v.label)}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table tabular">
            <thead>
              <tr>
                <th>Rail</th>
                <th>Payer Fee</th>
                <th>FX Spread</th>
                <th>Total Cost on ${fmtMoney(amt)}</th>
                <th>Recipient Receives</th>
                <th>Settlement Speed</th>
                <th>Best For</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (r, i) => `
                <tr class="${i === 0 ? "best-row" : ""}">
                  <td>
                    <strong>${esc(r.name)}</strong>
                    ${i === 0 ? `<span class="badge badge-green" style="margin-left:6px;">Lowest cost</span>` : ""}
                    <div style="font-size:11.5px;color:var(--ink-secondary);">${esc(r.category)}</div>
                  </td>
                  <td>${fmtMoney(r.fee)}</td>
                  <td>${isCross ? fmtMoney(r.fxCost) + ` <span style="font-size:11px;color:var(--ink-muted);">(${r.fxBps} bps)</span>` : "—"}</td>
                  <td><strong>${fmtMoney(r.total)}</strong></td>
                  <td>${esc(fx.symbol)}${r.recipientGets.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td>${esc(r.speed)}</td>
                  <td style="color:var(--ink-secondary);">${esc(r.bestFor)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <p style="margin:14px 0 0;font-size:12px;color:var(--ink-muted);">
          FX spread applies only to cross-border corridors. Live Base gas estimate: <strong>${fmtMoney(state.rateCard.gasUsd)}</strong> · Mid-market ${rateState.corridor} rate: <strong>${fx.rate}</strong>.
        </p>
      </section>
    `;
  }

  // ================= VIEW 10: PROFILE =================
  function renderProfile() {
    return `
      <div class="two-col">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Verified Identity</h2>
            <span class="badge badge-green">${esc(state.user.idvStatus)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
            <div class="id-avatar" style="width:56px;height:56px;font-size:18px;background:var(--brand);">${esc(state.user.initials)}</div>
            <div>
              <div style="font-size:18px;font-weight:700;">${esc(state.user.name)}</div>
              <div class="mono" style="font-size:13px;color:var(--brand);font-weight:600;">${esc(state.user.upa)}</div>
              <div style="font-size:12px;color:var(--ink-secondary);">Handle ${esc(state.user.handle)} · KYC / KYB Verified</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" id="prof-copy-upa">Copy UPA Handle</button>
            <button class="btn btn-secondary btn-sm" id="prof-qr-btn">Show Receive QR</button>
            <button class="btn btn-danger-soft btn-sm" id="reset-demo-btn">Reset Demo Data</button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Linked Funding Instruments</h2>
              <p class="card-desc">Bank, card, wallet, and stablecoin rails available to your Payer Agent.</p>
            </div>
          </div>
          <div class="list-stack">
            ${state.user.instruments
              .map(
                (inst) => `
              <div class="list-row" style="cursor:default;">
                <div>
                  <div class="list-row-title">${esc(inst.name)} ${inst.default ? `<span class="badge badge-brand">Primary</span>` : ""}</div>
                  <div class="list-row-sub">${esc(inst.detail)}</div>
                </div>
                <div class="tabular" style="font-weight:600;font-size:13px;">${esc(inst.balance)}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  // ================= Modals (Top Up, Request, QR, Receipt, Consent) =================
  function showTopUpModal() {
    openModal(
      "Top Up UPA Balance",
      `
        <p style="margin:0 0 14px;color:var(--ink-secondary);font-size:13px;">Instant simulated liquidity transfer from Chase Premier Checking (•••• 4821).</p>
        <form id="topup-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="topup-amt">Amount (USD)</label>
            <input id="topup-amt" class="input tabular" type="number" min="10" step="50" value="1000" required />
          </div>
          <div class="form-field full" style="flex-direction:row;justify-content:flex-end;gap:8px;">
            <button type="button" class="btn btn-secondary" id="topup-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Add Funds</button>
          </div>
        </form>
      `,
      (root) => {
        root.querySelector("#topup-cancel").onclick = closeModal;
        root.querySelector("#topup-form").onsubmit = (e) => {
          e.preventDefault();
          const val = parseFloat(root.querySelector("#topup-amt").value) || 0;
          if (val <= 0) return;
          state.user.balance = +(state.user.balance + val).toFixed(2);
          state.activity.unshift({
            id: "tx_" + Date.now(),
            name: "Chase Premier Checking",
            upa: "alex@upay.id",
            initials: "CH",
            color: "#035388",
            note: "Balance Top Up",
            amount: val,
            rail: "FedNow",
            fee: 0,
            saved: 0,
            speed: "Instant",
            date: "Just now",
            traceId: "UPA-TOP-" + Math.floor(1000 + Math.random() * 9000),
            status: "Settled"
          });
          saveState();
          closeModal();
          renderAll();
          toast(`Added ${fmtMoney(val)} to your UPA balance.`);
        };
      }
    );
  }

  function showRequestModal() {
    openModal(
      "Request Payment to Your UPA",
      `
        <p style="margin:0 0 14px;color:var(--ink-secondary);font-size:13px;">Anyone can pay <strong class="mono">${esc(state.user.upa)}</strong> via their preferred rail — your agent receives it in USD.</p>
        <form id="req-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="req-from">From (email or handle)</label>
            <input id="req-from" class="input" placeholder="e.g. @michaelchen" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="req-amt">Amount (USD)</label>
            <input id="req-amt" class="input tabular" type="number" min="1" value="125" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="req-note">For</label>
            <input id="req-note" class="input" value="Team lunch split" />
          </div>
          <div class="form-field full" style="flex-direction:row;justify-content:flex-end;gap:8px;">
            <button type="button" class="btn btn-secondary" id="req-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Send UPA Request</button>
          </div>
        </form>
      `,
      (root) => {
        root.querySelector("#req-cancel").onclick = closeModal;
        root.querySelector("#req-form").onsubmit = (e) => {
          e.preventDefault();
          const from = root.querySelector("#req-from").value.trim();
          const amt = parseFloat(root.querySelector("#req-amt").value) || 0;
          closeModal();
          toast(`Payment request for ${fmtMoney(amt)} sent to ${from}.`);
        };
      }
    );
  }

  function showQRModal() {
    // Crisp deterministic SVG QR-like visual for alex@upay.id
    openModal(
      "Receive via Universal Payment Address",
      `
        <div style="text-align:center;padding:8px 0 4px;">
          <div style="display:inline-grid;place-items:center;padding:18px;border:1px solid var(--border);border-radius:16px;background:#fff;margin-bottom:14px;">
            <svg width="168" height="168" viewBox="0 0 21 21" fill="#012a4a">
              <rect x="0" y="0" width="7" height="7" rx="1.2"/><rect x="1.5" y="1.5" width="4" height="4" fill="#fff"/><rect x="2.5" y="2.5" width="2" height="2"/>
              <rect x="14" y="0" width="7" height="7" rx="1.2"/><rect x="15.5" y="1.5" width="4" height="4" fill="#fff"/><rect x="16.5" y="2.5" width="2" height="2"/>
              <rect x="0" y="14" width="7" height="7" rx="1.2"/><rect x="1.5" y="15.5" width="4" height="4" fill="#fff"/><rect x="2.5" y="16.5" width="2" height="2"/>
              <rect x="9" y="1" width="2" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="9" y="6" width="3" height="2"/>
              <rect x="1" y="9" width="2" height="3"/><rect x="5" y="9" width="3" height="2"/><rect x="9" y="9" width="3" height="3" fill="#035388"/>
              <rect x="14" y="9" width="2" height="3"/><rect x="18" y="9" width="3" height="2"/><rect x="9" y="14" width="2" height="3"/>
              <rect x="13" y="13" width="3" height="2"/><rect x="17" y="15" width="4" height="2"/><rect x="12" y="17" width="3" height="4"/>
              <rect x="17" y="19" width="4" height="2"/>
            </svg>
          </div>
          <div style="font-size:17px;font-weight:700;">${esc(state.user.name)}</div>
          <div class="mono" style="font-size:14px;color:var(--brand);font-weight:600;margin:4px 0 10px;">${esc(state.user.upa)}</div>
          <p style="font-size:12.5px;color:var(--ink-secondary);margin:0 0 16px;">Scan to pay with Venmo, Zelle, FedNow, Card, or USDC — automatically routed to your preferred rail.</p>
          <button class="btn btn-primary" id="qr-copy-btn">Copy Payment Link</button>
        </div>
      `,
      (root) => {
        root.querySelector("#qr-copy-btn").onclick = () => {
          navigator.clipboard?.writeText("https://upay.id/alex").catch(() => {});
          toast("Copied UPA link: upay.id/alex");
        };
      }
    );
  }

  function showReceiptModal(txId) {
    const tx = state.activity.find((t) => t.id === txId);
    if (!tx) return;
    openModal(
      "UPA Settlement Receipt",
      `
        <div class="receipt-banner" style="margin-bottom:16px;">
          <div>
            <div style="font-size:11.5px;opacity:.8;text-transform:uppercase;letter-spacing:.05em;">${esc(tx.status)} · ${esc(tx.rail)}</div>
            <div style="font-size:28px;font-weight:700;" class="tabular">${fmtMoney(tx.amount, true)}</div>
            <div style="font-size:12.5px;opacity:.9;">${esc(tx.name)} (${esc(tx.upa)})</div>
          </div>
        </div>
        <div class="list-stack" style="font-size:13px;">
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Memo</span><strong>${esc(tx.note)}</strong></div>
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Trace ID</span><strong class="mono">${esc(tx.traceId)}</strong></div>
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Settlement Speed</span><strong>${esc(tx.speed)}</strong></div>
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Rail Fee</span><strong class="tabular">${fmtMoney(tx.fee || 0)}</strong></div>
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Savings vs. Legacy</span><strong class="tabular" style="color:var(--credit);">${fmtMoney(tx.saved || 0)}</strong></div>
          <div class="list-row" style="cursor:default;"><span style="color:var(--ink-secondary);">Timestamp</span><strong>${esc(tx.date)}</strong></div>
        </div>
      `
    );
  }

  function showIntroVideoModal() {
    const chapters = [
      { label: "01 · Liquidity Problem", time: 0, display: "0:00" },
      { label: "02 · UPA Architecture", time: 16.9, display: "0:17" },
      { label: "03 · Agent Negotiation", time: 31.8, display: "0:32" },
      { label: "04 · Corridor Economics", time: 51.7, display: "0:52" },
      { label: "05 · Governance", time: 69.5, display: "1:09" },
      { label: "06 · Telemetry", time: 86.8, display: "1:27" }
    ];
    openModal(
      "Pay to an Identity — Introduction",
      `
        <video id="intro-theater-video" class="theater-player" src="pay-to-an-identity-promo.mp4" poster="intro-thumb.png" controls autoplay playsinline></video>
        <div class="chapter-strip" id="intro-chapters">
          ${chapters
            .map(
              (ch, i) => `
            <button type="button" class="chapter-btn ${i === 0 ? "active" : ""}" data-seek="${ch.time}">
              <span class="chapter-time">${ch.display}</span>
              <span>${esc(ch.label)}</span>
            </button>
          `
            )
            .join("")}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;flex-wrap:wrap;">
          <span style="font-size:12.5px;color:var(--ink-secondary);">UPA · Universal Payment Address · Concept by Srini Vadhri</span>
          <button type="button" class="btn btn-primary btn-sm" id="intro-try-pay-btn">Try Pay to an ID →</button>
        </div>
      `,
      (root) => {
        const video = root.querySelector("#intro-theater-video");
        const btns = Array.from(root.querySelectorAll("[data-seek]"));
        btns.forEach((btn) => {
          btn.onclick = () => {
            video.currentTime = Number(btn.dataset.seek);
            video.play().catch(() => {});
          };
        });
        video.addEventListener("timeupdate", () => {
          const ct = video.currentTime;
          let activeIdx = 0;
          chapters.forEach((ch, idx) => {
            if (ct >= ch.time - 0.15) activeIdx = idx;
          });
          btns.forEach((b, idx) => b.classList.toggle("active", idx === activeIdx));
        });
        root.querySelector("#intro-try-pay-btn").onclick = () => {
          closeModal();
          navigate("pay", { autoResolve: true });
        };
      },
      "modal-video"
    );
  }

  function showConnectionModal(connId) {
    const c = state.connections.find((x) => x.id === connId);
    if (!c) return;
    if (c.connected) {
      c.connected = false;
      saveState();
      renderMain();
      toast(`Disconnected ${c.name}.`);
      return;
    }
    openModal(
      `Connect ${c.name}`,
      `
        <p style="margin:0 0 10px;font-size:13.5px;"><strong>Pay to an Identity</strong> is asking for scoped read-only access to discover open invoices and sync payment receipts with <strong>${esc(c.name)}</strong>.</p>
        <div style="background:var(--surface-tint);border:1px solid #c2ddf2;border-radius:10px;padding:12px;font-size:12.5px;color:var(--brand-deep);margin-bottom:16px;">
          We never see your password. Payments always follow your Payer Agent policy and auto-approve guardrails.
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button class="btn btn-secondary" id="conn-cancel">Cancel</button>
          <button class="btn btn-primary" id="conn-allow">Allow Connection</button>
        </div>
      `,
      (root) => {
        root.querySelector("#conn-cancel").onclick = closeModal;
        root.querySelector("#conn-allow").onclick = () => {
          c.connected = true;
          saveState();
          closeModal();
          renderMain();
          toast(`Connected ${c.name} successfully.`);
        };
      }
    );
  }

  // ================= Render Main & Bind Events =================
  function renderMain() {
    const main = document.getElementById("main-content");
    const renderers = {
      dashboard: renderDashboard,
      assistant: renderAssistant,
      pay: renderPayToId,
      bills: renderBills,
      agents: renderAgents,
      directory: renderDirectory,
      activity: renderActivity,
      insights: renderInsights,
      rates: renderRates,
      profile: renderProfile
    };
    main.innerHTML = (renderers[activeView] || renderDashboard)();
    bindViewEvents();
  }

  function renderAll() {
    renderSidebar();
    renderTopbar();
    renderMain();
  }

  function bindViewEvents() {
    const main = document.getElementById("main-content");

    // Quick pay identity clicks
    main.querySelectorAll("[data-pay-upa]").forEach((btn) => {
      btn.onclick = () => {
        navigate("pay", { prefillUPA: btn.dataset.payUpa, prefillAmount: 250, prefillNote: "UPA instant transfer", autoResolve: true });
      };
    });

    // Receipt clicks
    main.querySelectorAll("[data-tx-id]").forEach((btn) => {
      btn.onclick = () => showReceiptModal(btn.dataset.txId);
    });

    // Dashboard actions
    const tourWatch = document.getElementById("tour-watch-btn");
    if (tourWatch) tourWatch.onclick = showIntroVideoModal;
    const tourDemo = document.getElementById("tour-demo-btn");
    if (tourDemo) tourDemo.onclick = () => navigate("pay", { prefillUPA: "bob@supplier.com", prefillAmount: 1200, prefillNote: "Q4 supply invoice #418", autoResolve: true });
    const tourDismiss = document.getElementById("tour-dismiss-btn");
    if (tourDismiss) tourDismiss.onclick = () => { localStorage.setItem("upa_tour_dismissed", "1"); renderMain(); };
    const heroIntro = document.getElementById("hero-intro-btn");
    if (heroIntro) heroIntro.onclick = showIntroVideoModal;
    const copyBtn = document.getElementById("copy-upa-btn");
    if (copyBtn) copyBtn.onclick = () => { navigator.clipboard?.writeText(state.user.upa).catch(() => {}); toast("Copied " + state.user.upa); };
    const qrBtn = document.getElementById("open-qr-btn");
    if (qrBtn) qrBtn.onclick = showQRModal;
    const topBtn = document.getElementById("hero-topup-btn");
    if (topBtn) topBtn.onclick = showTopUpModal;
    const qaTop = document.getElementById("qa-topup-btn");
    if (qaTop) qaTop.onclick = showTopUpModal;
    const qaReq = document.getElementById("qa-request-btn");
    if (qaReq) qaReq.onclick = showRequestModal;

    // Pay to an ID form & presets
    const payIdForm = document.getElementById("pay-id-form");
    if (payIdForm) {
      payIdForm.onsubmit = (e) => {
        e.preventDefault();
        payForm.upa = document.getElementById("pay-upa").value.trim();
        payForm.amount = document.getElementById("pay-amount").value;
        payForm.goal = document.getElementById("pay-goal").value;
        payForm.purpose = document.getElementById("pay-purpose").value;
        payForm.note = document.getElementById("pay-note").value;
        runPipeline();
      };
      const presets = [
        { upa: "bob@supplier.com", amount: "1200", purpose: "Invoice / B2B", note: "Q4 supply invoice #418" },
        { upa: "priya@designstudio.in", amount: "1500", purpose: "Cross-border Contractor", note: "Design system milestone" },
        { upa: "skydo:priya-design-in", amount: "2400", purpose: "Invoice / B2B", note: "Retainer payout" },
        { upa: "ana@studio.mx", amount: "420", purpose: "Cross-border Contractor", note: "Illustration pack" },
        { upa: "newvendor@unregistered.io", amount: "325", purpose: "Personal / Escrow", note: "First-time claim link payout" }
      ];
      main.querySelectorAll("[data-preset]").forEach((chip) => {
        chip.onclick = () => {
          const p = presets[Number(chip.dataset.preset)];
          payForm = { ...payForm, ...p };
          runPipeline();
        };
      });
      main.querySelectorAll("[data-select-rail]").forEach((card) => {
        card.onclick = () => {
          if (!pipeline || pipeline.executedReceipt) return;
          pipeline.selectedRailName = card.dataset.selectRail;
          renderMain();
        };
      });
      const execBtn = document.getElementById("execute-payment-btn");
      if (execBtn) {
        execBtn.onclick = () => {
          const sel = pipeline.rails.find((r) => r.name === pipeline.selectedRailName) || pipeline.rails[0];
          const tx = executePayment({ record: pipeline.resolution.record, amount: pipeline.amount, rail: sel, note: pipeline.note });
          pipeline.executedReceipt = tx;
          renderAll();
          toast(`Settled ${fmtMoney(Math.abs(tx.amount))} via ${tx.rail}!`);
        };
      }
      const qBtn = document.getElementById("queue-approval-btn");
      if (qBtn) {
        qBtn.onclick = () => {
          const sel = pipeline.rails.find((r) => r.name === pipeline.selectedRailName) || pipeline.rails[0];
          state.approvals.unshift({
            id: "appr_" + Date.now(),
            payeeName: pipeline.resolution.record.name,
            upa: pipeline.resolution.record.upa,
            amount: pipeline.amount,
            netAmount: sel.netPayable,
            rail: sel.name,
            fee: sel.totalCost,
            savings: sel.savings,
            reason: `Queued from Pay to an ID pipeline (${pipeline.goal} goal).`,
            createdAt: "Just now",
            note: pipeline.note || "UPA Payment"
          });
          saveState();
          renderAll();
          toast("Queued payment in Agents → Approvals.");
        };
      }
      const newPayBtn = document.getElementById("new-payment-btn");
      if (newPayBtn) newPayBtn.onclick = () => { pipeline = null; renderMain(); };
    }

    // Pay Assistant Chat
    const chatForm = document.getElementById("chat-form");
    if (chatForm) {
      const box = document.getElementById("chat-messages");
      box.scrollTop = box.scrollHeight;
      const sendMsg = (txt) => {
        if (!txt.trim()) return;
        chatMessages.push({ sender: "user", text: txt.trim() });
        const res = handleAssistantPrompt(txt, state);
        chatMessages.push({ sender: "assistant", text: res.reply, quote: res.quote || null });
        renderMain();
      };
      chatForm.onsubmit = (e) => {
        e.preventDefault();
        const inp = document.getElementById("chat-input");
        sendMsg(inp.value);
      };
      main.querySelectorAll("[data-chat-chip]").forEach((c) => {
        c.onclick = () => sendMsg(c.dataset.chatChip);
      });
      main.querySelectorAll("[data-chat-exec]").forEach((btn) => {
        btn.onclick = () => {
          const m = chatMessages[Number(btn.dataset.chatExec)];
          if (!m || !m.quote || m.executed) return;
          const tx = executePayment({
            record: m.quote.record,
            amount: m.quote.amount,
            rail: m.quote.rail,
            note: m.quote.note,
            billId: m.quote.billId
          });
          m.executed = tx;
          renderAll();
          toast(`Settled via ${tx.rail} (${tx.traceId})`);
        };
      });
      main.querySelectorAll("[data-chat-inspect]").forEach((btn) => {
        btn.onclick = () => {
          const m = chatMessages[Number(btn.dataset.chatInspect)];
          if (!m || !m.quote) return;
          navigate("pay", { prefillUPA: m.quote.record.upa, prefillAmount: m.quote.amount, prefillNote: m.quote.note, autoResolve: true });
        };
      });
    }

    // Bills & Connections
    main.querySelectorAll("[data-toggle-conn]").forEach((btn) => {
      btn.onclick = () => showConnectionModal(btn.dataset.toggleConn);
    });
    main.querySelectorAll("[data-pay-bill]").forEach((btn) => {
      btn.onclick = () => {
        const b = state.bills.find((x) => x.id === btn.dataset.payBill);
        if (!b) return;
        navigate("pay", { prefillUPA: b.upa, prefillAmount: b.amount, prefillNote: `${b.invoiceNo} · ${b.vendor}`, autoResolve: true });
      };
    });

    // Agents Policy & Approvals
    const savePol = document.getElementById("save-policy-btn");
    if (savePol) {
      savePol.onclick = () => {
        state.policy.defaultGoal = document.getElementById("pol-goal").value;
        state.policy.autoApproveUnder = Math.max(0, Number(document.getElementById("pol-auto").value) || 0);
        state.policy.dailyLimit = Math.max(100, Number(document.getElementById("pol-daily").value) || 5000);
        state.policy.allowStablecoin = document.getElementById("pol-usdc").checked;
        state.policy.negotiateDiscounts = document.getElementById("pol-disc").checked;
        payForm.goal = state.policy.defaultGoal;
        saveState();
        renderAll();
        toast("Payer Agent policy saved.");
      };
    }
    main.querySelectorAll("[data-approve-appr]").forEach((btn) => {
      btn.onclick = () => {
        const idx = state.approvals.findIndex((a) => a.id === btn.dataset.approveAppr);
        if (idx < 0) return;
        const a = state.approvals.splice(idx, 1)[0];
        const res = resolveUPA(a.upa, state.directory);
        executePayment({
          record: res.record,
          amount: a.amount,
          rail: { name: a.rail, totalCost: a.fee, discount: +(a.amount - a.netAmount).toFixed(2), savings: a.savings, speed: "Instant" },
          note: a.note
        });
        renderAll();
        toast(`Approved & settled ${fmtMoney(a.netAmount)} to ${a.payeeName}.`);
      };
    });
    main.querySelectorAll("[data-reject-appr]").forEach((btn) => {
      btn.onclick = () => {
        state.approvals = state.approvals.filter((a) => a.id !== btn.dataset.rejectAppr);
        saveState();
        renderAll();
        toast("Approval rejected.");
      };
    });

    // Directory search & register
    const dirSearch = document.getElementById("dir-search");
    if (dirSearch) {
      dirSearch.oninput = (e) => { dirFilter.q = e.target.value; renderMain(); document.getElementById("dir-search")?.focus(); };
      main.querySelectorAll("[data-dir-kind]").forEach((b) => {
        b.onclick = () => { dirFilter.kind = b.dataset.dirKind; renderMain(); };
      });
    }
    const regForm = document.getElementById("register-upa-form");
    if (regForm) {
      regForm.onsubmit = (e) => {
        e.preventDefault();
        const upa = document.getElementById("reg-upa").value.trim();
        const name = document.getElementById("reg-name").value.trim();
        const [country, currency] = document.getElementById("reg-country").value.split("|");
        const discount = parseFloat(document.getElementById("reg-discount").value) || 0;
        const instruments = document.getElementById("reg-inst").value.split(",").map((s) => s.trim()).filter(Boolean);
        const hasAgent = document.getElementById("reg-agent").checked;
        const initials = (name.match(/\b\w/g) || ["U", "P"]).slice(0, 2).join("").toUpperCase();
        state.directory.unshift({
          id: "upa_" + Date.now(),
          upa,
          name,
          shortName: name.split(" ")[0],
          initials,
          color: "#035388",
          kind: country !== "US" ? "Cross-border" : "Business",
          tag: `${country} · ${instruments.length} options`,
          country,
          currency,
          verified: true,
          hasAgent,
          earlyPayDiscountPct: discount,
          instruments: instruments.length ? instruments : ["FedNow", "ACH Same-Day"],
          preferredRail: instruments[0] || "FedNow",
          notes: discount > 0 ? `Offers ${discount}% early-pay discount for instant settlement.` : "Registered in UPA Directory."
        });
        saveState();
        renderMain();
        toast(`Registered ${upa} in UPA Directory!`);
      };
    }

    // Activity filters
    const actSearch = document.getElementById("act-search");
    if (actSearch) {
      actSearch.oninput = (e) => { activityFilter.q = e.target.value; renderMain(); document.getElementById("act-search")?.focus(); };
      document.getElementById("act-dir").onchange = (e) => { activityFilter.dir = e.target.value; renderMain(); };
      document.getElementById("act-rail").onchange = (e) => { activityFilter.rail = e.target.value; renderMain(); };
    }

    // Rate Card
    const rcAmt = document.getElementById("rc-amount");
    if (rcAmt) {
      rcAmt.oninput = (e) => { rateState.amount = e.target.value; renderMain(); document.getElementById("rc-amount")?.focus(); };
      document.getElementById("rc-corridor").onchange = (e) => { rateState.corridor = e.target.value; renderMain(); };
      document.getElementById("refresh-gas-btn").onclick = () => {
        state.rateCard.gasUsd = +(0.01 + Math.random() * 0.03).toFixed(3);
        state.rateCard.fxRates.INR.rate = +(84.0 + Math.random() * 0.25).toFixed(2);
        state.rateCard.fxRates.MXN.rate = +(20.1 + Math.random() * 0.2).toFixed(2);
        renderMain();
        toast(`Updated Base gas (${fmtMoney(state.rateCard.gasUsd)}) & live FX feeds.`);
      };
    }

    // Profile
    const profCopy = document.getElementById("prof-copy-upa");
    if (profCopy) profCopy.onclick = () => { navigator.clipboard?.writeText(state.user.upa).catch(() => {}); toast("Copied " + state.user.upa); };
    const profQr = document.getElementById("prof-qr-btn");
    if (profQr) profQr.onclick = showQRModal;
    const resetBtn = document.getElementById("reset-demo-btn");
    if (resetBtn) {
      resetBtn.onclick = () => {
        localStorage.removeItem(STORAGE_KEY);
        state = JSON.parse(JSON.stringify(window.UPA_DATA));
        pipeline = null;
        renderAll();
        toast("Demo state reset.");
      };
    }
  }

  // Global delegated nav clicks
  document.addEventListener("click", (e) => {
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      navigate(navEl.dataset.nav);
    }
  });

  document.getElementById("mobile-menu-btn").onclick = () => {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("drawer-backdrop").hidden = false;
  };
  document.getElementById("drawer-backdrop").onclick = closeMobileDrawer;

  function showCommandPalette() {
    openModal(
      "Quick Pay & Navigation",
      `
        <input id="cmd-input" class="input" type="text" placeholder="Type a person (Bob, Priya), view (Rates, Insights), or 'intro'..." autocomplete="off" />
        <div class="cmd-list" id="cmd-list"></div>
      `,
      (root) => {
        const inp = root.querySelector("#cmd-input");
        const list = root.querySelector("#cmd-list");
        const actions = [
          { title: "Watch Executive Briefing (1:49)", sub: "McKinsey-style pitch with neural narration & chapters", badge: "Video", run: () => { closeModal(); showIntroVideoModal(); } },
          { title: "Run Live Demo: Pay Bob $1,200", sub: "FedNow · Unlocks 1.5% early-pay discount", badge: "Demo", run: () => { closeModal(); navigate("pay", { prefillUPA: "bob@supplier.com", prefillAmount: 1200, prefillNote: "Q4 supply invoice #418", autoResolve: true }); } },
          { title: "Run Cross-Border Demo: Priya $1,500 (India)", sub: "Compare USDC Base, Skydo INR & SWIFT", badge: "Cross-border", run: () => { closeModal(); navigate("pay", { prefillUPA: "priya@designstudio.in", prefillAmount: 1500, prefillNote: "Design milestone", autoResolve: true }); } },
          ...Object.entries(VIEW_META).map(([k, v]) => ({
            title: v.title,
            sub: v.subtitle,
            badge: "View",
            run: () => { closeModal(); navigate(k); }
          })),
          ...state.directory.map((d) => ({
            title: `Pay ${d.name} (${d.upa})`,
            sub: `${d.country}/${d.currency} · ${d.instruments.slice(0, 3).join(", ")}`,
            badge: "UPA",
            run: () => { closeModal(); navigate("pay", { prefillUPA: d.upa, prefillAmount: 250, prefillNote: "Quick pay", autoResolve: true }); }
          }))
        ];

        const renderList = (q = "") => {
          const term = q.trim().toLowerCase();
          const items = actions.filter((a) => !term || a.title.toLowerCase().includes(term) || a.sub.toLowerCase().includes(term)).slice(0, 10);
          list.innerHTML = items
            .map(
              (item, idx) => `
            <button type="button" class="cmd-item" data-cmd-idx="${idx}">
              <div>
                <div style="font-weight:600;font-size:13.5px;">${esc(item.title)}</div>
                <div style="font-size:12px;color:var(--ink-secondary);">${esc(item.sub)}</div>
              </div>
              <span class="badge">${esc(item.badge)}</span>
            </button>
          `
            )
            .join("");
          list.querySelectorAll("[data-cmd-idx]").forEach((btn) => {
            btn.onclick = () => items[Number(btn.dataset.cmdIdx)].run();
          });
        };

        renderList("");
        inp.focus();
        inp.oninput = (e) => renderList(e.target.value);
      },
      "modal-cmd"
    );
  }

  function showShareModal() {
    const isFile = location.protocol === "file:";
    const baseUrl = isFile ? "https://srinivadhri.github.io/pay-to-an-identity/" : location.origin + location.pathname;
    const links = [
      { label: "Full Interactive Dashboard", url: baseUrl },
      { label: "Auto-Open Intro Film", url: baseUrl + "#intro" },
      { label: "Live Agent Negotiation ($1,200)", url: baseUrl + "#pay" },
      { label: "Cross-Border Rate Card", url: baseUrl + "#rates" }
    ];
    openModal(
      "Share Pay to an Identity",
      `
        <p style="margin:0 0 12px;font-size:13px;color:var(--ink-secondary);">
          ${isFile ? "Once published to Vercel or Cloudflare Pages, share any deep link below to jump visitors directly to a specific experience:" : "Copy any deep link below to share a guided entry point with partners or stakeholders:"}
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">
          ${links
            .map(
              (l) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-subtle);">
              <div style="min-width:0;">
                <div style="font-weight:600;font-size:13px;">${esc(l.label)}</div>
                <div class="mono" style="font-size:11.5px;color:var(--ink-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(l.url)}</div>
              </div>
              <button type="button" class="btn btn-soft btn-sm" data-copy-link="${esc(l.url)}">Copy</button>
            </div>
          `
            )
            .join("")}
        </div>
        <div style="background:var(--surface-tint);border:1px solid #c2ddf2;border-radius:10px;padding:11px 13px;font-size:12px;color:var(--brand-deep);">
          Includes Open Graph social preview card (<code>og-preview.png</code>), favicon, and cached 1080p intro film streaming via <code>vercel.json</code>.
        </div>
      `,
      (root) => {
        root.querySelectorAll("[data-copy-link]").forEach((btn) => {
          btn.onclick = () => {
            navigator.clipboard?.writeText(btn.dataset.copyLink).catch(() => {});
            toast("Copied share link!");
          };
        });
      }
    );
  }

  const introBtn = document.getElementById("sidebar-intro-video");
  if (introBtn) {
    introBtn.onclick = () => { closeMobileDrawer(); showIntroVideoModal(); };
    const pv = document.getElementById("sidebar-preview-vid");
    if (pv) {
      introBtn.addEventListener("mouseenter", () => { pv.play().catch(() => {}); });
      introBtn.addEventListener("mouseleave", () => { pv.pause(); pv.currentTime = 0; });
    }
  }

  const cmdTrigger = document.getElementById("cmd-trigger-btn");
  if (cmdTrigger) cmdTrigger.onclick = showCommandPalette;
  const shareBtn = document.getElementById("share-demo-btn");
  if (shareBtn) shareBtn.onclick = showShareModal;

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      showCommandPalette();
    }
  });

  // Support URL hash for direct view previews/screenshots (e.g. #pay, #rates, #insights, #intro)
  function syncFromHash() {
    const h = (location.hash || "").replace(/^#/, "");
    if (h === "intro") {
      activeView = "dashboard";
      renderAll();
      showIntroVideoModal();
      return;
    }
    if (h && VIEW_META[h]) {
      activeView = h;
      if (h === "pay" && !pipeline) {
        renderAll();
        runPipeline();
        return;
      }
    }
    renderAll();
  }

  window.addEventListener("hashchange", syncFromHash);
  syncFromHash();
})();
