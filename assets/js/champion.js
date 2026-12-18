/* KARDS Community Cup · champion deck feature */
(function () {
  "use strict";
  const KCC = window.KCC;

  function posterVariant(src) {
    return /^images\/decks\/[^/]+\.(?:png|jpe?g)$/i.test(src) ? src.replace(/\.(?:png|jpe?g)$/i, ".webp") : src;
  }

  function sanitizeDeckName(name) {
    return String(name || "未命名卡组").replace(/^占位卡组\s*/, "卡组档案 ");
  }

  function factionBadges(mainCode, allyCode) {
    const main = KCC.factionMeta(mainCode);
    const ally = KCC.factionMeta(allyCode);
    return (
      '<span class="deck-faction" style="--chip-color:' + KCC.esc(main.color) + '"><b>' + KCC.esc(main.code) + '</b>' + KCC.esc(main.label) + '<em>主国</em></span>' +
      '<span class="deck-faction-plus" aria-hidden="true">+</span>' +
      '<span class="deck-faction" style="--chip-color:' + KCC.esc(ally.color) + '"><b>' + KCC.esc(ally.code) + '</b>' + KCC.esc(ally.label) + '<em>盟国</em></span>'
    );
  }

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value == null ? "" : String(value);
  }

  function renderChampionCard(champion, players) {
    const card = document.getElementById("champion-card");
    if (!card) return;
    const player = players.find((item) => item.id === champion.championPlayerId) || null;
    const wreath = '<img class="champion-card__wreath" src="assets/img/champion/laurel-wreath.svg" alt="" aria-hidden="true">';
    if (player) {
      const name = player.displayName || "冠军选手";
      const no = player.participantNo || "—";
      const avatar = player.avatar || "assets/img/players/player-01.svg";
      card.innerHTML =
        wreath +
        '<div class="champion-card__portrait"><img src="' + KCC.esc(avatar) + '" alt="' + KCC.esc(name) + ' 的头像" width="480" height="560"></div>' +
        '<p class="champion-card__label">CHAMPION</p>' +
        '<h2 class="champion-card__name">' + KCC.esc(name) + '</h2>' +
        '<p class="champion-card__meta">NO. ' + KCC.esc(no) + ' · KARDS Community Cup 冠军</p>' +
        '<a class="champion-card__link" href="player.html?playerId=' + encodeURIComponent(player.id) + '">查看选手档案 →</a>';
    } else {
      card.innerHTML =
        wreath +
        '<div class="champion-card__portrait champion-card__portrait--emblem"><img src="assets/img/champion/medal.svg" alt="冠军徽章" width="260" height="260"></div>' +
        '<p class="champion-card__label">CHAMPION ARCHIVE</p>' +
        '<h2 class="champion-card__name">冠军即将揭晓</h2>' +
        '<p class="champion-card__meta">决赛结束后，这里会记录冠军选手、构筑思路与推荐卡组。</p>';
    }
  }

  function renderThoughts(champion, hasChampion) {
    const box = document.getElementById("champion-thoughts");
    if (!box) return;
    const text = String(champion.buildThoughts || "").trim();
    if (!text) {
      box.innerHTML =
        '<div class="champion-empty"><p class="v2-eyebrow">BUILD NOTES</p><h3>' + (hasChampion ? '构筑思路整理中' : '冠军构筑思路将在冠军档案发布后更新') + '</h3>' +
        '<p>' + (hasChampion ? '冠军构筑思路与关键取舍会在这里更新。' : '这里会记录冠军选手的构筑思路、关键取舍与对局节奏。') + '</p></div>';
      return;
    }
    const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
    box.innerHTML = paragraphs.map((paragraph) =>
      '<article class="champion-thought"><span class="champion-thought__mark" aria-hidden="true">✦</span><p>' + KCC.esc(paragraph).replace(/\n/g, '<br>') + '</p></article>'
    ).join("");
  }

  function renderDecks(champion, decks, hasChampion) {
    const box = document.getElementById("champion-decks");
    if (!box) return;
    const ids = Array.isArray(champion.recommendedDeckIds) ? champion.recommendedDeckIds : [];
    const chosen = ids.map((id) => decks.find((deck) => deck.id === id)).filter(Boolean);
    if (!chosen.length) {
      box.innerHTML =
        '<div class="champion-empty"><p class="v2-eyebrow">RECOMMENDED DECKS</p><h3>' + (hasChampion ? '推荐卡组整理中' : '冠军推荐卡组将在冠军档案发布后展示') + '</h3>' +
        '<p>' + (hasChampion ? '推荐卡组会在这里更新。' : '这里会展示冠军选手的推荐卡组与卡组代码。') + '</p></div>';
      return;
    }
    box.innerHTML = '<div class="deck-tile-grid">' + chosen.map((deck, index) => {
      const number = KCC.deckFileNumber(deck, index);
      const deckName = sanitizeDeckName(deck.name || "未命名卡组");
      const cover = deck.overviewImage || "assets/img/deck-placeholder.svg";
      const totalCards = KCC.deckCardCount(deck);
      const complete = deck.cardListComplete === true;
      const desc = deck.description || "卡组构筑简介待整理。";
      const href = "deck.html?deckId=" + encodeURIComponent(deck.id || "");
      return (
        '<a class="deck-tile" href="' + KCC.esc(href) + '" data-faction="' + KCC.esc(KCC.factionKey(deck.mainFaction)) + '" aria-label="查看推荐卡组 ' + KCC.esc(deckName) + ' 详情">' +
          '<span class="deck-tile__cover">' +
            '<img src="' + KCC.esc(posterVariant(cover)) + '" data-fallback="' + KCC.esc(cover) + '" onerror="this.onerror=null;this.src=this.getAttribute(\'data-fallback\')" alt="' + KCC.esc(deckName + ' 概览图') + '" loading="lazy" decoding="async" width="1200" height="675">' +
            '<span class="deck-tile__badge">冠军推荐</span>' +
            '<span class="deck-tile__total">' + totalCards + ' 张卡牌</span>' +
          '</span>' +
          '<span class="deck-tile__body">' +
            '<span class="deck-tile__number">DECKFILE / ' + KCC.esc(number) + '</span>' +
            '<span class="deck-tile__heading"><h3>' + KCC.esc(deckName) + '</h3><span class="deck-tile__arrow" aria-hidden="true">→</span></span>' +
            '<span class="deck-tile__factions">' + factionBadges(deck.mainFaction, deck.allyFaction) + '</span>' +
            '<span class="deck-tile__desc">' + KCC.esc(desc) + '</span>' +
            '<span class="deck-tile__footer"><span>查看卡组详情</span><span>' + (complete ? '完整卡表' : '卡表整理中') + '</span></span>' +
          '</span>' +
        '</a>'
      );
    }).join("") + '</div>';
  }

  async function init() {
    KCC.initMobileNav();
    if (KCC.hideAlert) KCC.hideAlert();
    try {
      const [tournament, playerFile, deckFile, champion] = await Promise.all([
        KCC.loadJson("data/tournament.json"),
        KCC.loadJson("data/players.json"),
        KCC.loadJson("data/decks.json"),
        KCC.loadJson("data/champion.json")
      ]);
      const players = Array.isArray(playerFile.players) ? playerFile.players : [];
      const decks = Array.isArray(deckFile.decks) ? deckFile.decks : [];
      const player = players.find((item) => item.id === champion.championPlayerId) || null;
      const hasChampion = Boolean(player);
      if (KCC.setHeaderData) KCC.setHeaderData(tournament);
      const headline = champion.headline || "冠军卡组推荐";
      setText("champion-headline", headline);
      setText("champion-subheadline", champion.subheadline || "KARDS Community Cup · 冠军构筑档案");
      const quote = document.getElementById("champion-quote");
      if (quote) {
        if (champion.quote) { quote.textContent = champion.quote; quote.hidden = false; } else { quote.hidden = true; }
      }
      renderChampionCard(champion, players);
      renderThoughts(champion, hasChampion);
      renderDecks(champion, decks, hasChampion);
      const meta = document.getElementById("champion-updated");
      if (meta && champion.updatedAt) meta.textContent = "最后更新：" + String(champion.updatedAt).replace("T", " ").slice(0, 16);
      document.title = (player ? player.displayName + " · " : "") + headline + " · KARDS Community Cup";
      document.documentElement.dataset.kccReady = "true";
    } catch (error) {
      console.error("[KCC] 冠军卡组页读取失败：", error);
      if (KCC.showAlert) KCC.showAlert("冠军档案读取失败", "无法读取冠军卡组数据：" + (error.message || error));
      const box = document.getElementById("champion-thoughts");
      if (box) box.innerHTML = '<div class="champion-empty"><p>暂时无法读取冠军档案，请稍后刷新。</p></div>';
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
