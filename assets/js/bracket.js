/* KARDS Community Cup · double elimination bracket page */
(function () {
  "use strict";

  const KCC = window.KCC;

  function unique(list) {
    return Array.from(new Set(list));
  }

  function createModel(players, bracket) {
    const playersById = new Map(players.map((player) => [player.id, player]));
    const matchesById = new Map((bracket.matches || []).map((match) => [match.id, match]));
    const seedPlayerIds = bracket.seedPlayerIds || {};

    function playerName(id) {
      const player = playersById.get(id);
      return player ? (player.displayName || id) : id;
    }

    function resolveSlot(slot) {
      if (!slot) return { label: "—", empty: true };
      if (slot.kind === "bye") return { label: "轮空", bye: true };
      if (slot.kind === "seed") {
        const id = seedPlayerIds[String(slot.seed)];
        if (!id) return { label: "种子 " + slot.seed, pending: true };
        return { label: playerName(id), playerId: id, seed: slot.seed };
      }
      if (slot.kind === "swiss") {
        return { label: "单循环第 " + slot.rank, pending: true, swissRank: slot.rank };
      }
      if (slot.kind === "source") {
        const match = matchesById.get(slot.matchId);
        if (!match) return { label: "待定", pending: true };
        if (match.winner === "a" || match.winner === "b") {
          if (slot.outcome === "winner") return resolveSlot(match[match.winner]);
          const loserSlot = match.winner === "a" ? match.b : match.a;
          if (!loserSlot || loserSlot.kind === "bye") return { label: "轮空", bye: true };
          return resolveSlot(loserSlot);
        }
        if (match.status === "bye") {
          if (slot.outcome === "winner") {
            const realSlot = match.a && match.a.kind !== "bye" ? match.a : match.b;
            return resolveSlot(realSlot);
          }
          return { label: "轮空", bye: true };
        }
        return {
          label: "待 " + match.id + (slot.outcome === "winner" ? " 胜者" : " 败者"),
          pending: true,
          sourceMatch: match,
          outcome: slot.outcome
        };
      }
      return { label: "—", empty: true };
    }

    function possiblePlayerIds(slot, depth) {
      const d = depth || 0;
      if (d > 10 || !slot) return [];
      if (slot.kind === "seed") {
        const id = seedPlayerIds[String(slot.seed)];
        return id ? [id] : [];
      }
      if (slot.kind === "bye" || slot.kind === "swiss") return [];
      if (slot.kind === "source") {
        const match = matchesById.get(slot.matchId);
        if (!match) return [];
        if (match.winner === "a" || match.winner === "b") {
          if (slot.outcome === "winner") return possiblePlayerIds(match[match.winner], d + 1);
          const loserSlot = match.winner === "a" ? match.b : match.a;
          if (!loserSlot || loserSlot.kind === "bye") return [];
          return possiblePlayerIds(loserSlot, d + 1);
        }
        return unique([
          ...possiblePlayerIds(match.a, d + 1),
          ...possiblePlayerIds(match.b, d + 1)
        ]);
      }
      return [];
    }

    function firstMatchFor(playerId) {
      const rounds = (bracket.rounds && bracket.rounds.winners) || [];
      for (const round of rounds) {
        for (const matchId of round.matches || []) {
          const match = matchesById.get(matchId);
          if (!match) continue;
          const a = resolveSlot(match.a);
          const b = resolveSlot(match.b);
          const isA = a.playerId === playerId;
          const isB = b.playerId === playerId;
          if (!isA && !isB) continue;
          const other = isA ? b : a;
          const otherSlot = isA ? match.b : match.a;
          if (other.bye) continue;
          if (other.playerId) {
            return { label: "首场对手：" + other.label, opponentId: other.playerId, matchId: match.id, bye: false };
          }
          const names = unique(possiblePlayerIds(otherSlot).filter((id) => id !== playerId)).map(playerName);
          const phrase = names.length ? names.join(" / ") + " 胜者" : "待定";
          return { label: "首场对手：待定（" + phrase + "）", opponentId: null, matchId: match.id, bye: false, pending: true };
        }
      }
      return { label: "等待赛程更新", opponentId: null, matchId: null, pending: true };
    }

    return { playersById, matchesById, seedPlayerIds, resolveSlot, possiblePlayerIds, firstMatchFor, playerName };
  }

  function renderOpponents(model, players, bracket) {
    const grid = document.getElementById("opponent-grid");
    if (!grid) return;
    const seedToId = bracket.seedPlayerIds || {};
    const ordered = Object.keys(seedToId)
      .map((seed) => ({ seed: Number(seed), id: seedToId[seed] }))
      .filter((item) => players.some((player) => player.id === item.id))
      .sort((a, b) => a.seed - b.seed);
    grid.innerHTML = ordered.map((item) => {
      const player = model.playersById.get(item.id);
      const name = player.displayName || item.id;
      const no = player.participantNo || String(item.seed).padStart(2, "0");
      const first = model.firstMatchFor(item.id);
      return (
        '<a class="opponent-card" href="player.html?playerId=' + encodeURIComponent(item.id) + '" data-player-id="' + KCC.esc(item.id) + '" data-match-id="' + KCC.esc(first.matchId || '') + '">' +
          '<span class="opponent-card__top"><span>KCC-' + KCC.esc(no) + '</span><span>SEED ' + KCC.esc(String(item.seed).padStart(2, "0")) + '</span></span>' +
          '<span class="opponent-card__name">' + KCC.esc(name) + '</span>' +
          '<p class="opponent-card__match">' + KCC.esc(first.label) + '</p>' +
        '</a>'
      );
    }).join("");
  }

  function renderSwiss(model, bracket) {
    const container = document.getElementById("bracket-swiss");
    const swiss = bracket.swiss;
    if (!container || !swiss) return;
    const entrants = Array.isArray(swiss.entrants) ? swiss.entrants : [];
    const byCode = new Map();
    const rows = entrants.map((item, index) => {
      const code = String(item.code || String.fromCharCode(65 + index));
      const slot = item.slot || item;
      byCode.set(code, slot);
      const resolved = model.resolveSlot(slot);
      let label = resolved.label;
      if (resolved.pending) {
        const names = unique(model.possiblePlayerIds(slot)).map(model.playerName);
        if (names.length) label = "待定（" + names.join(" / ") + " 败者）";
      }
      return (
        '<tr>' +
          '<td><strong>' + KCC.esc(code) + '</strong></td>' +
          '<td class="swiss-table__name">' + KCC.esc(label) + '</td>' +
          '<td>—</td>' +
          '<td>—</td>' +
          '<td><span class="swiss-status">待开赛</span></td>' +
        '</tr>'
      );
    }).join("");
    function codeLabel(code) {
      if (!code) return "轮空";
      const slot = byCode.get(code);
      if (!slot) return code;
      const resolved = model.resolveSlot(slot);
      return resolved && resolved.playerId ? resolved.label + "（" + code + "）" : code;
    }
    const schedule = (swiss.rounds || []).map((round) => {
      const matches = (round.matches || []).map((pair) => {
        const a = Array.isArray(pair) ? pair[0] : null;
        const b = Array.isArray(pair) ? pair[1] : null;
        if (!b) return '<span class="swiss-match swiss-match--bye">' + KCC.esc(codeLabel(a)) + ' 轮空</span>';
        return '<span class="swiss-match">' + KCC.esc(codeLabel(a)) + ' <b>vs</b> ' + KCC.esc(codeLabel(b)) + '</span>';
      }).join("");
      return '<div class="swiss-round"><span class="swiss-round__label">' + KCC.esc(round.label || ("第 " + round.round + " 轮")) + '</span>' + matches + '</div>';
    }).join("");
    container.innerHTML =
      '<div class="swiss-panel">' +
        '<div class="swiss-panel__head">' +
          '<div><p class="v2-eyebrow">ROUND ROBIN QUALIFIER / 败者组资格赛</p><h3>' + KCC.esc(swiss.label || "败者组资格赛 · 五人单循环") + '</h3></div>' +
          '<span class="bracket-badge">前 ' + KCC.esc(String(swiss.qualifyCount || 2)) + ' 晋级</span>' +
        '</div>' +
        '<p class="swiss-panel__note">' + KCC.esc(swiss.pointsNote || "") + '</p>' +
        '<div class="swiss-table-wrap"><table class="swiss-table">' +
          '<thead><tr><th>代号</th><th>首轮败者</th><th>战绩</th><th>积分</th><th>状态</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table></div>' +
        '<div class="swiss-schedule">' + schedule + '</div>' +
      '</div>';
  }

  function statusText(match, a, b) {
    if (match.status === "bye") return "轮空";
    if (match.status === "conditional") return "条件赛";
    if (match.winner === "a" || match.winner === "b") return "已判定";
    if (a.playerId && b.playerId) return "待开赛";
    return "待定";
  }

  function slotHtml(slot) {
    const classes = ["bracket-slot"];
    if (slot.bye) classes.push("bracket-slot--bye");
    else if (slot.pending) classes.push("bracket-slot--pending");
    else if (slot.playerId) classes.push("bracket-slot--player");
    const tag = slot.seed ? "SEED " + String(slot.seed).padStart(2, "0") : (slot.bye ? "BYE" : (slot.pending ? "TBD" : ""));
    return (
      '<div class="' + classes.join(" ") + '">' +
        '<span class="bracket-slot__name">' + KCC.esc(slot.label || "待定") + '</span>' +
        '<span class="bracket-slot__seed">' + KCC.esc(tag) + '</span>' +
      '</div>'
    );
  }

  function renderSection(containerId, rounds, model) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!Array.isArray(rounds) || !rounds.length) {
      container.innerHTML = '<div class="bracket-empty">暂无该组赛程。</div>';
      return;
    }
    container.innerHTML =
      '<div class="bracket-scroll">' +
        '<div class="bracket-board' + (containerId === "bracket-finals" ? " bracket-board--finals" : "") + '">' +
          rounds.map((round) => {
            const cards = (round.matches || []).map((matchId) => {
              const match = model.matchesById.get(matchId);
              if (!match) return "";
              const a = model.resolveSlot(match.a);
              const b = model.resolveSlot(match.b);
              const matchClass = "bracket-match" + (match.status === "bye" ? " bracket-match--bye" : "");
              return (
                '<article class="' + matchClass + '" id="match-' + KCC.esc(match.id) + '">' +
                  '<div class="bracket-match__meta"><strong>' + KCC.esc(match.id) + '</strong><span>' + KCC.esc(statusText(match, a, b)) + '</span></div>' +
                  slotHtml(a) + slotHtml(b) +
                '</article>'
              );
            }).join("");
            const noteHtml = round.note ? '<p class="bracket-round__note">' + KCC.esc(round.note) + '</p>' : '';
            return (
              '<div class="bracket-round">' +
                '<h3 class="bracket-round__title">' + KCC.esc(round.label) + '</h3>' +
                noteHtml +
                '<div class="bracket-round__matches">' + cards + '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>' +
      '</div>';
  }

  async function init() {
    KCC.initMobileNav();
    if (KCC.hideAlert) KCC.hideAlert();
    try {
      const [tournament, playerFile, bracket] = await Promise.all([
        KCC.loadJson("data/tournament.json"),
        KCC.loadJson("data/players.json"),
        KCC.loadJson("data/bracket.json")
      ]);
      if (KCC.setHeaderData) KCC.setHeaderData(tournament);
      if (!playerFile || !Array.isArray(playerFile.players)) throw new Error("players.json 缺少 players 数组");
      if (!bracket || !Array.isArray(bracket.matches)) throw new Error("bracket.json 缺少 matches 数组");

      const model = createModel(playerFile.players, bracket);
      const rounds = bracket.rounds || {};
      renderOpponents(model, playerFile.players, bracket);
      renderSwiss(model, bracket);
      renderSection("bracket-winners", rounds.winners, model);
      renderSection("bracket-losers", rounds.losers, model);
      renderSection("bracket-finals", rounds.finals, model);

      const note = document.getElementById("bracket-seeding-note");
      if (note && bracket.seedingNote) note.textContent = bracket.seedingNote;
      const updated = document.getElementById("bracket-updated");
      if (updated && bracket.updatedAt) updated.textContent = "赛程更新：" + String(bracket.updatedAt).replace("T", " ").slice(0, 16);

      document.documentElement.dataset.kccReady = "true";
      document.dispatchEvent(new CustomEvent("kcc:ready", { detail: { page: "bracket" } }));
    } catch (error) {
      console.error("[KCC] 对战表读取失败：", error);
      if (KCC.showAlert) KCC.showAlert("对战表读取失败", "无法读取赛程数据：" + (error.message || error));
      const grid = document.getElementById("opponent-grid");
      if (grid) grid.innerHTML = '<div class="bracket-empty">暂时无法读取对战表，请检查 data/bracket.json 后刷新。</div>';
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
