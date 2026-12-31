(function () {
  function fmtMoney(n, showSign = false) {
    const abs = Math.abs(Number(n) || 0);
    const str = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (showSign) return (n < 0 ? "-$" : "+$") + str;
    return "$" + str;
  }

  function resolveUPA(query, directory) {
    const q = (query || "").trim().toLowerCase();
    if (!q) return null;

    const exact = directory.find(
      (d) =>
        d.upa.toLowerCase() === q ||
        d.name.toLowerCase() === q ||
        d.shortName.toLowerCase() === q ||
        d.id.toLowerCase() === q
    );
    if (exact) return { found: true, record: exact };

    const partial = directory.find(
      (d) =>
        d.upa.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.shortName.toLowerCase().includes(q)
    );
    if (partial) return { found: true, record: partial };

    // Unregistered identity -> Universal Claim Link flow
    const cleanName = q.includes("@") ? q.split("@")[0].replace(/[._-]/g, " ") : q;
    const titleName = cleanName
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(" ");
    const initials = (titleName.match(/\b\w/g) || ["U", "P"]).slice(0, 2).join("").toUpperCase();

    return {
      found: false,
      record: {
        id: "unreg_" + Date.now(),
        upa: query.trim(),
        name: titleName || query.trim(),
        shortName: titleName.split(" ")[0] || "Recipient",
        initials,
        color: "#57534e",
        kind: "Unregistered",
        tag: "Escrow Claim Link",
        country: "US",
        currency: "USD",
        verified: false,
        hasAgent: false,
        earlyPayDiscountPct: 0,
        instruments: ["Claim Link (Bank / Wallet / USDC)", "FedNow", "Venmo"],
        preferredRail: "Claim Link (Bank / Wallet / USDC)",
        notes: "Not yet registered in UPA Directory. Funds lock in smart escrow; recipient claims via any bank, Venmo, Zelle, or USDC in 15 seconds."
      }
    };
  }

  function scoreRails({ record, amount, goal, policy, gasUsd }) {
    const isCrossBorder = record.country !== "US";
    const allowUSDC = policy.allowStablecoin;
    const effectiveGoal = goal || policy.defaultGoal || "Balanced";

    const railSpecs = {
      "FedNow": { category: "Real-Time Bank", fixed: 0.45, pct: 0, fxBps: 0, speed: "4 sec", speedScore: 98, reliability: 99.9, instant: true },
      "RTP": { category: "Real-Time Bank", fixed: 0.40, pct: 0, fxBps: 0, speed: "5 sec", speedScore: 97, reliability: 99.8, instant: true },
      "ACH Same-Day": { category: "Bank Transfer", fixed: 0.25, pct: 0, fxBps: 0, speed: "3–5 hrs", speedScore: 72, reliability: 99.6, instant: false },
      "Venmo": { category: "P2P Wallet", fixed: 0.00, pct: 0, fxBps: 0, speed: "Instant", speedScore: 96, reliability: 99.4, instant: true },
      "Zelle": { category: "Bank P2P", fixed: 0.00, pct: 0, fxBps: 0, speed: "Instant", speedScore: 97, reliability: 99.7, instant: true },
      "Cash App": { category: "P2P Wallet", fixed: 0.00, pct: 0, fxBps: 0, speed: "Instant", speedScore: 95, reliability: 99.3, instant: true },
      "PayPal": { category: "Digital Wallet", fixed: 0.00, pct: 0.005, fxBps: 0, speed: "Instant", speedScore: 94, reliability: 99.5, instant: true },
      "Card": { category: "Card Network", fixed: 0.30, pct: 0.029, fxBps: isCrossBorder ? 150 : 0, speed: "Instant", speedScore: 96, reliability: 99.9, instant: true, rewardsPct: 0.02 },
      "USDC (Base)": { category: "Stablecoin", fixed: gasUsd || 0.02, pct: 0.0005, fxBps: isCrossBorder ? 15 : 0, speed: "2 sec", speedScore: 99, reliability: 99.9, instant: true, isStablecoin: true },
      "Skydo / Local INR": { category: "Cross-Border Local", fixed: 19.00, pct: 0, fxBps: 0, speed: "2–4 hrs", speedScore: 86, reliability: 99.7, instant: false },
      "SPEI Instant": { category: "Local Instant MXN", fixed: 1.50, pct: 0.0025, fxBps: 22, speed: "12 sec", speedScore: 96, reliability: 99.6, instant: true },
      "Wire": { category: "Domestic Wire", fixed: 25.00, pct: 0, fxBps: 0, speed: "Same day", speedScore: 60, reliability: 99.9, instant: false },
      "SWIFT Wire": { category: "Legacy Wire", fixed: 35.00, pct: 0, fxBps: 190, speed: "1–3 days", speedScore: 28, reliability: 98.5, instant: false },
      "Claim Link (Bank / Wallet / USDC)": { category: "Escrow Claim", fixed: 0.00, pct: 0, fxBps: 0, speed: "15 sec claim", speedScore: 94, reliability: 99.8, instant: true }
    };

    let candidates = record.instruments
      .filter((name) => railSpecs[name])
      .filter((name) => allowUSDC || !railSpecs[name].isStablecoin);

    if (!candidates.length) candidates = ["ACH Same-Day", "Card"];

    // Baseline benchmark (wire for cross-border/B2B, card for consumer)
    const benchmarkCost = isCrossBorder
      ? 35.00 + amount * 0.019
      : amount >= 500
      ? 25.00
      : 0.30 + amount * 0.029;

    const scored = candidates.map((name) => {
      const spec = railSpecs[name];
      const baseFee = spec.fixed + amount * spec.pct;
      const fxCost = isCrossBorder ? amount * (spec.fxBps / 10000) : 0;
      const discount =
        policy.negotiateDiscounts && record.earlyPayDiscountPct > 0 && spec.instant
          ? +(amount * (record.earlyPayDiscountPct / 100)).toFixed(2)
          : 0;
      const rewards = spec.rewardsPct ? +(amount * spec.rewardsPct).toFixed(2) : 0;
      const totalCost = +(baseFee + fxCost).toFixed(2);
      const netEffectiveCost = +(totalCost - discount - (effectiveGoal === "Rewards" ? rewards : 0)).toFixed(2);
      const savingsVsBenchmark = Math.max(0, +(benchmarkCost - totalCost + discount).toFixed(2));

      // Compute weighted 0..100 score
      const costRatio = Math.min(1, Math.max(0, (netEffectiveCost + amount * 0.02) / (amount * 0.06 + 30)));
      const costScore = Math.round((1 - costRatio) * 100);
      const prefBonus = name === record.preferredRail ? 6 : 0;
      const discountBonus = discount > 0 ? 10 : 0;
      const rewardBonus = effectiveGoal === "Rewards" && rewards > 0 ? 22 : 0;

      let composite;
      if (effectiveGoal === "Lowest Cost") {
        composite = costScore * 0.68 + spec.speedScore * 0.16 + spec.reliability * 0.16;
      } else if (effectiveGoal === "Fastest") {
        composite = spec.speedScore * 0.64 + costScore * 0.22 + spec.reliability * 0.14;
      } else if (effectiveGoal === "Rewards") {
        composite = costScore * 0.35 + spec.speedScore * 0.25 + spec.reliability * 0.15 + rewardBonus + 12;
      } else {
        // Balanced
        composite = costScore * 0.45 + spec.speedScore * 0.35 + spec.reliability * 0.20;
      }

      const finalScore = Math.min(99, Math.max(42, Math.round(composite + prefBonus + discountBonus)));

      return {
        name,
        category: spec.category,
        fee: +baseFee.toFixed(2),
        fxCost: +fxCost.toFixed(2),
        totalCost,
        discount,
        rewards,
        netPayable: +(amount - discount + totalCost).toFixed(2),
        savings: savingsVsBenchmark,
        speed: spec.speed,
        reliability: spec.reliability,
        score: finalScore,
        isPreferred: name === record.preferredRail,
        isInstant: spec.instant
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored;
  }

  function buildNegotiation({ found, record, amount, goal, policy, rankedRails }) {
    const winner = rankedRails[0];
    const runnerUp = rankedRails[1];
    const msgs = [];

    msgs.push({
      role: "Payer Agent (alex@upay.id)",
      kind: "payer",
      text: `Intent created: pay ${fmtMoney(amount)} to ${record.upa} under "${goal}" policy (${policy.allowStablecoin ? "stablecoins enabled" : "fiat rails only"}).`
    });

    if (!found) {
      msgs.push({
        role: "Directory Resolver",
        kind: "router",
        text: `${record.upa} is not yet in the UPA registry. Spinning up a zero-fee Smart Escrow Claim Link valid for 14 days so the recipient can claim to any bank, wallet, or USDC address.`
      });
    } else if (record.hasAgent) {
      const discountClause =
        record.earlyPayDiscountPct > 0 && policy.negotiateDiscounts
          ? ` Offering ${record.earlyPayDiscountPct}% early-pay rebate (${fmtMoney(amount * record.earlyPayDiscountPct / 100)}) for instant finality (<30s).`
          : "";
      msgs.push({
        role: `Payee Agent (${record.shortName})`,
        kind: "payee",
        text: `Identity verified (${record.country}/${record.currency}). Accepting ${record.instruments.join(", ")}. Preferred rail: ${record.preferredRail}.${discountClause}`
      });
    } else {
      msgs.push({
        role: "Directory Resolver",
        kind: "payee",
        text: `Resolved static UPA profile for ${record.name}. Verified instruments: ${record.instruments.join(", ")}.`
      });
    }

    const scoreGap = runnerUp ? winner.score - runnerUp.score : 0;
    const compareNote = runnerUp
      ? scoreGap > 0
        ? ` Beat ${runnerUp.name} (${fmtMoney(runnerUp.totalCost)} cost, ${runnerUp.speed}) by ${scoreGap} pts.`
        : ` Selected over ${runnerUp.name} (${fmtMoney(runnerUp.totalCost)} cost, ${runnerUp.speed}) via payee preference & reliability.`
      : "";

    msgs.push({
      role: "Routing Agent",
      kind: "router",
      text: `Selected ${winner.name} (score ${winner.score}/100): ${fmtMoney(winner.totalCost)} total rail cost, ${winner.speed} settlement${winner.discount > 0 ? `, unlocking ${fmtMoney(winner.discount)} early-pay discount` : ""}.${compareNote}`
    });

    return msgs;
  }

  function handleAssistantPrompt(text, state) {
    const raw = text.trim();
    const lower = raw.toLowerCase();

    // Check spend limit or balance questions
    if (lower.includes("limit") || lower.includes("balance") || lower.includes("policy")) {
      const remaining = Math.max(0, state.policy.dailyLimit - state.user.spentToday);
      return {
        reply: `Your available balance is **${fmtMoney(state.user.balance)}**. Your Payer Agent is set to **${state.policy.defaultGoal}** mode, auto-approving payments under **${fmtMoney(state.policy.autoApproveUnder)}**, with **${fmtMoney(remaining)}** remaining of your ${fmtMoney(state.policy.dailyLimit)} daily limit.`
      };
    }

    // Check bills question
    if (lower.includes("bill") || lower.includes("invoice")) {
      const openBills = state.bills.filter((b) => b.status === "Open");
      if (!openBills.length) {
        return { reply: "All synced bills and invoices are paid. You're completely caught up." };
      }
      const next = openBills[0];
      const res = resolveUPA(next.upa, state.directory);
      const rails = scoreRails({ record: res.record, amount: next.amount, goal: state.policy.defaultGoal, policy: state.policy, gasUsd: state.rateCard.gasUsd });
      return {
        reply: `You have **${openBills.length} open invoices**. The highest-priority one is **${next.vendor}** (${next.invoiceNo}) for **${fmtMoney(next.amount)}** — ${next.discountText}. Here is the negotiated route:`,
        quote: {
          record: res.record,
          amount: next.amount,
          goal: state.policy.defaultGoal,
          note: `${next.invoiceNo} · ${next.vendor}`,
          rail: rails[0],
          billId: next.id
        }
      };
    }

    // Try extracting amount & recipient from natural language
    const amtMatch = raw.match(/\$?\s*([\d,]+(?:\.\d{1,2})?)/);
    const amount = amtMatch ? parseFloat(amtMatch[1].replace(/,/g, "")) : null;

    let goal = state.policy.defaultGoal;
    if (lower.includes("cheapest") || lower.includes("lowest")) goal = "Lowest Cost";
    else if (lower.includes("fastest") || lower.includes("instant") || lower.includes("urgent")) goal = "Fastest";
    else if (lower.includes("reward") || lower.includes("points") || lower.includes("card")) goal = "Rewards";

    // Find matching directory entry in text
    let matched = state.directory.find(
      (d) =>
        lower.includes(d.shortName.toLowerCase()) ||
        lower.includes(d.name.toLowerCase()) ||
        lower.includes(d.upa.toLowerCase()) ||
        (d.country === "IN" && lower.includes("india")) ||
        (d.country === "MX" && lower.includes("mexico"))
    );

    // Check for any email in prompt
    const emailMatch = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (!matched && emailMatch) {
      matched = resolveUPA(emailMatch[0], state.directory).record;
    }

    if (matched) {
      const payAmt = amount || 250;
      const rails = scoreRails({
        record: matched,
        amount: payAmt,
        goal,
        policy: state.policy,
        gasUsd: state.rateCard.gasUsd
      });
      const best = rails[0];
      const autoOk = payAmt < state.policy.autoApproveUnder;
      return {
        reply: `Resolved **${matched.name}** (\`${matched.upa}\`). Under your **${goal}** objective, the Routing Agent recommends **${best.name}** (${best.speed}, ${fmtMoney(best.totalCost)} fee${best.discount > 0 ? `, minus ${fmtMoney(best.discount)} early-pay discount` : ""}), saving **${fmtMoney(best.savings)}** vs. legacy rails.${autoOk ? " This qualifies for instant auto-execution." : " Because it is above your auto-approve threshold, confirm below to execute."}`,
        quote: {
          record: matched,
          amount: payAmt,
          goal,
          note: `Pay Assistant · ${raw.slice(0, 42)}`,
          rail: best
        }
      };
    }

    return {
      reply: `I can resolve any email, phone, handle, or business UPA and negotiate the optimal rail. Try asking **"Pay Bob $1,200 fastest"**, **"Cheapest way to send $1,500 to Priya in India"**, or **"Check my open bills"**.`
    };
  }

  window.UPA_ENGINE = {
    fmtMoney,
    resolveUPA,
    scoreRails,
    buildNegotiation,
    handleAssistantPrompt
  };
})();
