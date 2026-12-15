/* ==========================================================================
   KARDS Community Cup · shared archive helpers (home/player/deck pages)
   Reads local tournament/players/decks/cards JSON only.
   ========================================================================== */

(function (global) {
  "use strict";

  const DATA_URLS = {
    tournament: "data/tournament.json",
    players: "data/players.json",
    decks: "data/decks.json",
    cards: "data/cards.json"
  };

  const FACTIONS = {
    germany: { label: "德国", code: "DE", color: "#8c9b78" },
    britain: { label: "英国", code: "BR", color: "#7c93a8" },
    soviet: { label: "苏联", code: "SU", color: "#b5594d" },
    usa: { label: "美国", code: "US", color: "#a48f5d" },
    japan: { label: "日本", code: "JP", color: "#b17a6e" },
    france: { label: "法国", code: "FR", color: "#6d86a0" },
    italy: { label: "意大利", code: "IT", color: "#8a9a70" },
    poland: { label: "波兰", code: "PL", color: "#a88767" },
    finland: { label: "芬兰", code: "FI", color: "#8aa3a1" },
    anzac: { label: "澳新", code: "AN", color: "#8a9a70" },
    neutral: { label: "中立", code: "NT", color: "#8a937f" },
    placeholder: { label: "未分类", code: "—", color: "#8a937f" }
  };

  const ESCAPE_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
  }

  function toSafeDomId(value) {
    return String(value == null ? "" : value).replace(/[^a-zA-Z0-9_-]/g, "-");
  }

  function factionMeta(code) {
    if (code && Object.prototype.hasOwnProperty.call(FACTIONS, code)) return FACTIONS[code];
    const label = code ? String(code) : "未知阵营";
    const fallbackCode = label.length <= 2 ? label.toUpperCase() : label.slice(0, 2).toUpperCase();
    return { label, code: fallbackCode || "??", color: "#8a937f" };
  }

  function factionKey(code) {
    return code && Object.prototype.hasOwnProperty.call(FACTIONS, code) ? code : "neutral";
  }

  function formatDate(value) {
    if (!value) return "—";
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? match[1] + "." + match[2] + "." + match[3] : String(value);
  }

  function statusClass(player) {
    if (player && player.status === "已确认" && player.isPlaceholder !== true) return "status-tag--confirmed";
    return "status-tag--pending";
  }

  function showAlert(title, message) {
    const alert = document.getElementById("data-alert");
    if (!alert) return;
    const titleNode = alert.querySelector("strong");
    const textNode = document.getElementById("data-alert-text");
    if (titleNode) titleNode.textContent = title;
    if (textNode) textNode.textContent = message;
    alert.hidden = false;
  }

  function hideAlert() {
    const alert = document.getElementById("data-alert");
    if (alert) alert.hidden = true;
  }

  async function loadJson(url) {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const bust = (url.indexOf("?") === -1 ? "?" : "&") + "t=" + Date.now() + "-" + attempt;
        const response = await fetch(url + bust, { cache: "no-store", signal: controller.signal });
        clearTimeout(timer);
        if (!response.ok) {
          const httpError = new Error(url + " 返回 HTTP " + response.status);
          httpError.status = response.status;
          throw httpError;
        }
        try {
          return await response.json();
        } catch (error) {
          throw new Error(url + " 不是合法的 JSON：" + error.message);
        }
      } catch (error) {
        clearTimeout(timer);
        if (error && error.status && error.status < 500 && error.status !== 429) throw error;
        lastError = error && error.name === "AbortError" ? new Error(url + " 请求超时") : error;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  function validateData(tournament, playerFile, deckFile, cardFile) {
    if (!tournament || typeof tournament !== "object" || Array.isArray(tournament)) {
      throw new Error("tournament.json 顶层必须是对象");
    }
    if (!playerFile || !Array.isArray(playerFile.players)) throw new Error("players.json 缺少 players 数组");
    if (!deckFile || !Array.isArray(deckFile.decks)) throw new Error("decks.json 缺少 decks 数组");
    if (cardFile && !Array.isArray(cardFile.cards)) throw new Error("cards.json 缺少 cards 数组");

    const warnings = [];
    const playerIds = new Set();
    const deckIds = new Set();
    const cardIds = new Set();

    playerFile.players.forEach((player, index) => {
      if (!player || typeof player !== "object") throw new Error("players.json 第 " + (index + 1) + " 项不是对象");
      if (!player.id) throw new Error("players.json 第 " + (index + 1) + " 项缺少 id");
      if (playerIds.has(player.id)) throw new Error("players.json 出现重复 id：" + player.id);
      playerIds.add(player.id);
    });

    if (cardFile) {
      cardFile.cards.forEach((card, index) => {
        if (!card || typeof card !== "object") throw new Error("cards.json 第 " + (index + 1) + " 项不是对象");
        if (!card.cardId) throw new Error("cards.json 第 " + (index + 1) + " 项缺少 cardId");
        if (cardIds.has(card.cardId)) throw new Error("cards.json 出现重复 cardId：" + card.cardId);
        cardIds.add(card.cardId);
      });
    }

    deckFile.decks.forEach((deck, index) => {
      if (!deck || typeof deck !== "object") throw new Error("decks.json 第 " + (index + 1) + " 项不是对象");
      if (!deck.id) throw new Error("decks.json 第 " + (index + 1) + " 项缺少 id");
      if (deckIds.has(deck.id)) throw new Error("decks.json 出现重复 id：" + deck.id);
      deckIds.add(deck.id);
      if (!deck.playerId || !playerIds.has(deck.playerId)) {
        warnings.push("卡组 " + deck.id + " 的 playerId 未在 players.json 中找到：" + (deck.playerId || "（空）"));
      }
      if (!Array.isArray(deck.cards)) {
        warnings.push("卡组 " + deck.id + " 缺少 cards 数组");
        return;
      }
      deck.cards.forEach((entry, entryIndex) => {
        if (!entry || !entry.cardId) {
          warnings.push("卡组 " + deck.id + " 的第 " + (entryIndex + 1) + " 项缺少 cardId");
          return;
        }
        if (cardFile && !cardIds.has(entry.cardId)) {
          warnings.push("卡组 " + deck.id + " 引用了不存在的卡牌：" + entry.cardId);
        }
        if (!Number.isInteger(Number(entry.quantity)) || Number(entry.quantity) < 1) {
          warnings.push("卡组 " + deck.id + " 的卡牌 " + entry.cardId + " 数量无效");
        }
      });
    });

    if (Number(tournament.confirmedPlayers) !== playerFile.players.length) {
      warnings.push("tournament.confirmedPlayers 与 players.json 实际人数不一致");
    }

    return warnings;
  }

  async function loadArchive(options) {
    const opts = options || {};
    const withCards = opts.withCards !== false;
    if (window.location.protocol === "file:") {
      const error = new Error("请使用本地静态服务器预览网站。");
      error.code = "FILE_PROTOCOL";
      throw error;
    }
    const requests = [
      loadJson(DATA_URLS.tournament),
      loadJson(DATA_URLS.players),
      loadJson(DATA_URLS.decks)
    ];
    if (withCards) requests.push(loadJson(DATA_URLS.cards));
    const [tournament, playerFile, deckFile, cardFile] = await Promise.all(requests);
    const catalogFile = withCards ? cardFile : null;
    const warnings = validateData(tournament, playerFile, deckFile, catalogFile);
    if (warnings.length) console.warn("[KCC] 数据校验提示：", warnings.join("；"));
    const cards = catalogFile ? catalogFile.cards : [];
    const cardsById = new Map(cards.map((card) => [card.cardId, card]));
    return {
      tournament,
      players: playerFile.players,
      decks: deckFile.decks,
      cards,
      cardsById,
      warnings
    };
  }

  async function loadDeckCardCatalog(deckId) {
    if (window.KCC_RELEASE === true) {
      try {
        const bundle = await loadJson("data/deck-cards/" + encodeURIComponent(deckId) + ".json");
        if (!bundle || !Array.isArray(bundle.cards)) throw new Error("deck bundle invalid");
        return {
          cards: bundle.cards,
          cardsById: new Map(bundle.cards.map((card) => [card.cardId, card])),
          source: "bundle"
        };
      } catch (error) {
        // Fall back to the full catalog if a bundle is missing.
      }
    }
    const cardFile = await loadJson(DATA_URLS.cards);
    if (!cardFile || !Array.isArray(cardFile.cards)) throw new Error("cards.json 缺少 cards 数组");
    return {
      cards: cardFile.cards,
      cardsById: new Map(cardFile.cards.map((card) => [card.cardId, card])),
      source: "full"
    };
  }

  function setHeaderData(tournament) {
    if (!tournament) return;
    const values = {
      "utility-edition": tournament.edition || "VOL. 01",
      "utility-status": (tournament.isPlaceholder ? "占位数据" : "数据已校验") + " · " + (tournament.status || "筹备中"),
      "nav-data-chip-text": tournament.isPlaceholder ? "占位数据" : "数据已校验"
    };
    Object.keys(values).forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.textContent = values[id];
    });
    document.documentElement.dataset.placeholder = tournament.isPlaceholder ? "true" : "false";
  }

  function deckFileNumber(deck, index) {
    const match = String(deck && deck.id ? deck.id : "").match(/^deck-(\d+)$/i);
    if (match) return match[1].padStart(3, "0");
    return String(index + 1).padStart(3, "0");
  }

  function deckCardCount(deck) {
    if (!deck || !Array.isArray(deck.cards)) return 0;
    return deck.cards.reduce((sum, entry) => sum + (Number.isFinite(Number(entry.quantity)) ? Number(entry.quantity) : 0), 0);
  }

  function isPlaceholderDeckCode(deck) {
    const code = deck && deck.deckCode ? String(deck.deckCode).trim() : "";
    return !code || /^PLACEHOLDER/i.test(code);
  }

  function initMobileNav() {
    const toggle = document.querySelector(".nav-toggle");
    const mobileNav = document.getElementById("mobile-nav");
    if (!toggle || !mobileNav) return;

    function setOpen(open) {
      mobileNav.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    }

    toggle.addEventListener("click", () => setOpen(mobileNav.hidden));
    mobileNav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !mobileNav.hidden) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 820 && !mobileNav.hidden) setOpen(false);
    });
  }

  global.KCC = {
    DATA_URLS,
    FACTIONS,
    esc,
    toSafeDomId,
    factionMeta,
    factionKey,
    formatDate,
    statusClass,
    showAlert,
    hideAlert,
    loadJson,
    validateData,
    loadArchive,
    loadDeckCardCatalog,
    setHeaderData,
    deckFileNumber,
    deckCardCount,
    isPlaceholderDeckCode,
    initMobileNav
  };
})(window);
