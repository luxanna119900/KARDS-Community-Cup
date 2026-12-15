/* ==========================================================================
   KARDS Community Cup · Homepage prototype
   Reads tournament.json / players.json / decks.json and renders the archive.
   ========================================================================== */

(function () {
  "use strict";

  const DATA_URLS = {
    tournament: "data/tournament.json",
    players: "data/players.json",
    decks: "data/decks.json"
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
    finland: { label: "芬兰", code: "FI", color: "#8aa3a1" }
  };

  const state = {
    tournament: null,
    players: [],
    decks: [],
    deckById: new Map(),
    playerById: new Map(),
    decksByPlayer: new Map()
  };

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
  }

  function toSafeDomId(value) {
    return String(value == null ? "" : value).replace(/[^a-zA-Z0-9_-]/g, "-");
  }

  function factionMeta(code) {
    if (code && Object.prototype.hasOwnProperty.call(FACTIONS, code)) {
      return FACTIONS[code];
    }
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
    const alert = $("#data-alert");
    if (!alert) return;
    const titleNode = $("strong", alert);
    const textNode = $("#data-alert-text");
    if (titleNode) titleNode.textContent = title;
    if (textNode) textNode.textContent = message;
    alert.hidden = false;
  }

  function hideAlert() {
    const alert = $("#data-alert");
    if (alert) alert.hidden = true;
  }

  async function loadJson(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(url + " 返回 HTTP " + response.status);
    }
    try {
      return await response.json();
    } catch (error) {
      throw new Error(url + " 不是合法的 JSON：" + error.message);
    }
  }

  function validateData(tournament, playerFile, deckFile) {
    if (!tournament || typeof tournament !== "object" || Array.isArray(tournament)) {
      throw new Error("tournament.json 顶层必须是对象");
    }
    if (!playerFile || !Array.isArray(playerFile.players)) {
      throw new Error("players.json 缺少 players 数组");
    }
    if (!deckFile || !Array.isArray(deckFile.decks)) {
      throw new Error("decks.json 缺少 decks 数组");
    }

    const warnings = [];
    const playerIds = new Set();
    const deckIds = new Set();

    playerFile.players.forEach((player, index) => {
      if (!player || typeof player !== "object") {
        throw new Error("players.json 第 " + (index + 1) + " 项不是对象");
      }
      if (!player.id) throw new Error("players.json 第 " + (index + 1) + " 项缺少 id");
      if (playerIds.has(player.id)) throw new Error("players.json 出现重复 id：" + player.id);
      playerIds.add(player.id);
    });

    deckFile.decks.forEach((deck, index) => {
      if (!deck || typeof deck !== "object") {
        throw new Error("decks.json 第 " + (index + 1) + " 项不是对象");
      }
      if (!deck.id) throw new Error("decks.json 第 " + (index + 1) + " 项缺少 id");
      if (deckIds.has(deck.id)) throw new Error("decks.json 出现重复 id：" + deck.id);
      deckIds.add(deck.id);
      if (!deck.playerId || !playerIds.has(deck.playerId)) {
        warnings.push("卡组 " + deck.id + " 的 playerId 未在 players.json 中找到：" + (deck.playerId || "（空）"));
      }
      if (!Array.isArray(deck.cards)) {
        warnings.push("卡组 " + deck.id + " 缺少 cards 数组");
      }
    });

    if (Number(tournament.confirmedPlayers) !== playerFile.players.length) {
      warnings.push(
        "tournament.confirmedPlayers（" + tournament.confirmedPlayers + "）与 players.json 实际人数（" + playerFile.players.length + "）不一致"
      );
    }

    return warnings;
  }

  function buildIndexes(players, decks) {
    state.playerById = new Map(players.map((player) => [player.id, player]));
    state.deckById = new Map(decks.map((deck) => [deck.id, deck]));
    state.decksByPlayer = new Map();
    players.forEach((player) => state.decksByPlayer.set(player.id, []));
    decks.forEach((deck) => {
      if (!state.decksByPlayer.has(deck.playerId)) {
        state.decksByPlayer.set(deck.playerId, []);
      }
      state.decksByPlayer.get(deck.playerId).push(deck);
    });
  }

  function renderHeroTitle(name) {
    const title = $("#hero-title");
    const kickerNode = $("#hero-title-kicker");
    const mainNode = $("#hero-title-main");
    if (!title || !kickerNode || !mainNode) return;

    const words = String(name || "KARDS Community Cup").trim().split(/\s+/).filter(Boolean);
    const kicker = words.length > 0 ? words.shift() : "KARDS";
    kickerNode.textContent = kicker;
    mainNode.replaceChildren();

    if (words.length === 0) {
      mainNode.textContent = kicker;
      title.setAttribute("aria-label", String(name || kicker));
      return;
    }

    words.forEach((word, index) => {
      const span = document.createElement("span");
      if (index === words.length - 1) {
        span.className = "hero__title-outline";
      }
      span.textContent = word;
      mainNode.appendChild(span);
      if (index < words.length - 1) {
        mainNode.appendChild(document.createTextNode(" "));
      }
    });
    title.setAttribute("aria-label", String(name || ""));
  }

  function renderTournament(tournament) {
    document.title = tournament.name + " · " + (tournament.nameZh || "社区赛事档案");

    const textBindings = {
      "utility-edition": tournament.edition || "VOL. 01",
      "hero-edition-eyebrow": tournament.edition || "VOL. 01",
      "hero-edition": tournament.edition || "—",
      "hero-name-zh": [tournament.nameZh, tournament.season].filter(Boolean).join(" · "),
      "hero-summary": tournament.summary || "赛事简介待补充。",
      "hero-status": tournament.status || "—",
      "hero-version": "v" + (tournament.dataVersion || "—"),
      "stat-curator": tournament.organizer || "管理员",
      "stat-updated": formatDate(tournament.updatedAt),
      "placeholder-text": tournament.placeholderNotice || (tournament.isPlaceholder ? "当前数据含占位内容。" : "当前数据已完成校验。"),
      "placeholder-tag": tournament.isPlaceholder ? "占位数据" : "已校验",
      "nav-data-chip-text": tournament.isPlaceholder ? "占位数据" : "数据已校验",
      "utility-status": (tournament.isPlaceholder ? "占位数据" : "数据已校验") + " · " + (tournament.status || "筹备中")
    };

    Object.keys(textBindings).forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.textContent = textBindings[id];
    });

    renderHeroTitle(tournament.name);
    document.documentElement.dataset.placeholder = tournament.isPlaceholder ? "true" : "false";
  }

  function pickFeaturedDecks(decks) {
    const seen = new Set();
    const picked = [];
    decks.forEach((deck) => {
      const key = deck.mainFaction || "unknown";
      if (!seen.has(key)) {
        seen.add(key);
        picked.push(deck);
      }
    });
    return picked.slice(0, 5);
  }

  function renderStats(tournament, players, decks, featuredDecks) {
    const confirmed = Number(tournament.confirmedPlayers);
    const playerCount = players.length;
    const mainFactions = new Set(decks.map((deck) => deck.mainFaction).filter(Boolean));

    const bind = (id, value) => {
      const node = document.getElementById(id);
      if (node) node.textContent = String(value);
    };

    bind("stat-players", playerCount);
    bind("stat-player-cap", Number.isFinite(confirmed) ? confirmed : playerCount);
    bind("stat-decks", decks.length);
    bind("stat-factions", mainFactions.size);

    const playersNote = $("#stat-players-note");
    if (playersNote) {
      playersNote.textContent = Number.isFinite(confirmed) && confirmed === playerCount
        ? "已确认 " + confirmed + " 席 · 列表已就位"
        : "确认人数 " + (Number.isFinite(confirmed) ? confirmed : "—") + " 与选手文件不一致";
    }

    const rosterNote = $("#roster-note");
    if (rosterNote) {
      rosterNote.textContent = "共 " + playerCount + " 名选手 / " + decks.length + " 套登记卡组" + (tournament.isPlaceholder ? "，当前为占位档案。" : "。");
    }

    const deckNote = $("#deck-note");
    if (deckNote) {
      deckNote.textContent = "当前预览 " + featuredDecks.length + " / " + decks.length + " 套卡组，按主国各取一页。";
    }
  }

  function renderPlayers(players, decks) {
    const grid = $("#player-grid");
    if (!grid) return;
    grid.replaceChildren();

    if (!players.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "还没有选手档案。请管理员在 data/players.json 中录入。";
      grid.appendChild(empty);
      return;
    }

    const sorted = players.slice().sort((a, b) => {
      const seatA = Number.isFinite(Number(a.seat)) ? Number(a.seat) : 999;
      const seatB = Number.isFinite(Number(b.seat)) ? Number(b.seat) : 999;
      return seatA - seatB;
    });

    const markup = sorted.map((player, index) => {
      const playerDecks = decks.filter((deck) => deck.playerId === player.id);
      const mainFactions = [];
      playerDecks.forEach((deck) => {
        if (deck.mainFaction && !mainFactions.includes(deck.mainFaction)) {
          mainFactions.push(deck.mainFaction);
        }
      });
      const primaryFaction = mainFactions[0] || "neutral";
      const primaryMeta = factionMeta(primaryFaction);
      const seat = Number.isFinite(Number(player.seat)) ? String(player.seat).padStart(2, "0") : String(index + 1).padStart(2, "0");
      const nameId = "player-name-" + toSafeDomId(player.id || index);
      const profileHref = "player.html?playerId=" + encodeURIComponent(player.id || "");
      const status = player.status || "待录入";
      const isPlaceholder = player.isPlaceholder === true;
      const metaLine = isPlaceholder ? "占位档案 · 待替换" : "社区选手档案";
      const bio = player.bio || "管理员尚未录入该席位选手资料。";
      const tagsMarkup = mainFactions.length
        ? mainFactions.slice(0, 2).map((code) => {
            const meta = factionMeta(code);
            return '<span class="faction-tag" data-faction="' + esc(factionKey(code)) + '" data-code="' + esc(meta.code) + '">主国 · ' + esc(meta.label) + "</span>";
          }).join("") + (mainFactions.length > 2 ? '<span class="faction-tag">+' + (mainFactions.length - 2) + "</span>" : "")
        : '<span class="faction-tag">未登记卡组</span>';

      return (
        '<article class="player-card" data-faction="' + esc(factionKey(primaryFaction)) + '" style="--i:' + index + '" aria-labelledby="' + esc(nameId) + '">' +
          '<span class="player-card__watermark" aria-hidden="true">' + esc(seat) + "</span>" +
          '<div class="player-card__top">' +
            '<span class="mono-label">SEAT ' + esc(seat) + "</span>" +
            '<span class="status-tag ' + statusClass(player) + '">' + esc(status) + "</span>" +
          "</div>" +
          '<div class="player-card__identity">' +
            '<div class="player-card__sigil" aria-hidden="true"><span>' + esc(primaryMeta.code) + "</span></div>" +
            '<div class="player-card__name-wrap">' +
              '<h3 class="player-card__name" id="' + esc(nameId) + '"><a class="player-card__name-link" href="' + esc(profileHref) + '" aria-label="查看 ' + esc(player.displayName || "未命名选手") + ' 的个人档案">' + esc(player.displayName || "未命名选手") + "</a></h3>" +
              '<p class="player-card__meta">' + esc(metaLine) + "</p>" +
            "</div>" +
          "</div>" +
          '<p class="player-card__bio">' + esc(bio) + "</p>" +
          '<div class="player-card__decks">' +
            '<span class="deck-count"><strong>' + playerDecks.length + "</strong> 套卡组</span>" +
            '<div class="faction-tags">' + tagsMarkup + "</div>" +
          "</div>" +
          '<div class="player-card__footer">' +
            "<span>查看选手档案</span>" +
            '<span class="card-arrow" aria-hidden="true">→</span>' +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.innerHTML = markup;
  }

  function deckFileNumber(deck, index) {
    const match = String(deck.id || "").match(/^deck-(\d+)$/i);
    if (match) return match[1].padStart(3, "0");
    return String(index + 1).padStart(3, "0");
  }

  function renderDecks(featuredDecks, allDecks) {
    const grid = $("#deck-grid");
    if (!grid) return;
    grid.replaceChildren();

    if (!featuredDecks.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "还没有登记卡组。请管理员在 data/decks.json 中录入。";
      grid.appendChild(empty);
      return;
    }

    const markup = featuredDecks.map((deck, index) => {
      const originalIndex = allDecks.findIndex((item) => item.id === deck.id);
      const number = deckFileNumber(deck, originalIndex >= 0 ? originalIndex : index);
      const main = factionMeta(deck.mainFaction);
      const ally = factionMeta(deck.allyFaction);
      const owner = state.playerById.get(deck.playerId);
      const ownerName = owner ? owner.displayName : "未匹配选手";
      const deckNameId = "deck-name-" + toSafeDomId(deck.id || index);
      const isPlaceholder = deck.isPlaceholder === true;
      const complete = deck.cardListComplete === true;
      const statusText = isPlaceholder ? "占位" : (complete ? "已校验" : "待补全");
      const statusCls = isPlaceholder ? "status-tag--placeholder" : (complete ? "status-tag--confirmed" : "status-tag--pending");
      const listStatus = complete ? "完整卡表" : "卡表待补全";

      return (
        '<article class="deck-card" data-faction="' + esc(factionKey(deck.mainFaction)) + '" style="--ally-color:' + esc(ally.color) + ';--i:' + index + '" aria-labelledby="' + esc(deckNameId) + '">' +
          '<div class="deck-card__top">' +
            '<span class="mono-label">DECKFILE / ' + esc(number) + "</span>" +
            '<span class="status-tag ' + statusCls + '">' + esc(statusText) + "</span>" +
          "</div>" +
          '<div class="deck-card__faction-row">' +
            '<span class="faction-badge" style="--badge-color:' + esc(main.color) + '">' +
              '<span class="faction-badge__code">' + esc(main.code) + "</span>" +
              '<span class="faction-badge__name">' + esc(main.label) + "</span>" +
              '<span class="faction-badge__role">主国</span>' +
            "</span>" +
            '<span class="faction-link" aria-hidden="true">+</span>' +
            '<span class="faction-badge" style="--badge-color:' + esc(ally.color) + '">' +
              '<span class="faction-badge__code">' + esc(ally.code) + "</span>" +
              '<span class="faction-badge__name">' + esc(ally.label) + "</span>" +
              '<span class="faction-badge__role">盟国</span>' +
            "</span>" +
          "</div>" +
          '<h3 class="deck-card__name" id="' + esc(deckNameId) + '">' + esc(deck.name || "未命名卡组") + "</h3>" +
          '<p class="deck-card__owner">' + esc(ownerName) + "</p>" +
          '<p class="deck-card__desc">' + esc(deck.description || "卡组简介待管理员补充。") + "</p>" +
          '<div class="deck-card__footer">' +
            "<span>" + esc(listStatus) + "</span>" +
            "<span>详情 · 第四阶段</span>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.innerHTML = markup;
  }

  function renderEmptyOnError() {
    ["player-grid", "deck-grid"].forEach((id) => {
      const grid = document.getElementById(id);
      if (!grid) return;
      grid.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "档案读取失败，暂时无法展示数据。请检查 data/*.json 文件后刷新页面。";
      grid.appendChild(empty);
    });
  }

  function initNavigation() {
    const toggle = $(".nav-toggle");
    const mobileNav = $("#mobile-nav");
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

  function initScrollSpy() {
    const links = $$(".site-nav a");
    if (!links.length || !("IntersectionObserver" in window)) return;

    const byId = new Map();
    links.forEach((link) => {
      const id = (link.getAttribute("href") || "").replace(/^#/, "");
      if (id) byId.set(id, link);
    });

    const sections = Array.from(byId.keys())
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!sections.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => link.classList.remove("is-active"));
        const link = byId.get(entry.target.id);
        if (link) link.classList.add("is-active");
      });
    }, { rootMargin: "-28% 0px -58% 0px", threshold: 0 });

    sections.forEach((section) => observer.observe(section));
  }

  async function init() {
    initNavigation();
    initScrollSpy();
    hideAlert();

    if (window.location.protocol === "file:") {
      showAlert("请使用本地服务器预览", "检测到 file:// 打开方式。请在项目目录运行 python3 -m http.server 4173，然后访问 http://localhost:4173/。");
      renderEmptyOnError();
      return;
    }

    try {
      const [tournament, playerFile, deckFile] = await Promise.all([
        loadJson(DATA_URLS.tournament),
        loadJson(DATA_URLS.players),
        loadJson(DATA_URLS.decks)
      ]);

      const players = playerFile.players;
      const decks = deckFile.decks;
      const warnings = validateData(tournament, playerFile, deckFile);
      if (warnings.length) {
        console.warn("[KCC] 数据校验提示：", warnings.join("；"));
      }

      state.tournament = tournament;
      state.players = players;
      state.decks = decks;
      buildIndexes(players, decks);

      const featuredDecks = pickFeaturedDecks(decks);

      renderTournament(tournament);
      renderStats(tournament, players, decks, featuredDecks);
      renderPlayers(players, decks);
      renderDecks(featuredDecks, decks);

      document.documentElement.dataset.kccReady = "true";
      document.dispatchEvent(new CustomEvent("kcc:ready", {
        detail: { players: players.length, decks: decks.length, featuredDecks: featuredDecks.length }
      }));
    } catch (error) {
      console.error("[KCC] 数据读取失败：", error);
      showAlert("档案读取失败", "无法读取赛事数据：" + error.message + "。请确认通过本地静态服务器访问，并检查 data/*.json 是否存在且格式合法。");
      const utility = $("#utility-status");
      if (utility) utility.textContent = "档案读取失败";
      renderEmptyOnError();
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
