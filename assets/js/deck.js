/* ==========================================================================
   KARDS Community Cup 2.1 · deck detail page
   Reads local JSON; no external API requests at runtime.
   ========================================================================== */

(function () {
  "use strict";

  const KCC = window.KCC;
  const params = new URLSearchParams(window.location.search);
  const deckId = (params.get("deckId") || "").trim();

  function posterVariant(src) {
    return /^images\/decks\/[^/]+\.(?:png|jpe?g)$/i.test(src) ? src.replace(/\.(?:png|jpe?g)$/i, ".webp") : src;
  }

  function thumbVariant(src) {
    if (!/^assets\/img\/kards\/cards\/[^/]+\.(?:avif|png|jpe?g|webp)$/i.test(src)) return src;
    return src.replace(/^assets\/img\/kards\/cards\//, "assets/img/kards/cards/thumbs/").replace(/\.(?:avif|png|jpe?g|webp)$/i, ".webp");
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

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        // Fall through to the legacy copy path for browsers without clipboard permission.
      }
    }
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.focus();
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch (error) {
      return false;
    }
  }

  function bindCopyButton(deck) {
    const button = document.getElementById("copy-deck-code");
    const status = document.getElementById("copy-status");
    if (!button) return;
    const code = String(deck.deckCode || "").trim();
    button.addEventListener("click", async () => {
      if (!code) return;
      const original = button.textContent;
      button.disabled = true;
      const ok = await copyText(code);
      button.disabled = false;
      button.textContent = original;
      if (status) {
        status.className = "deck-code-panel__status " + (ok ? "is-success" : "is-error");
        status.textContent = ok
          ? (KCC.isPlaceholderDeckCode(deck) ? "已复制占位卡组代码（真实卡组录入后替换）。" : "已复制完整卡组代码。")
          : "复制失败，请手动选择代码文本复制。";
      }
    });
  }

  function renderDeckHeader(deck, player, cardsById) {
    const root = document.getElementById("deck-detail");
    if (!root) return;

    const name = deck.name || "未命名卡组";
    const playerName = player ? (player.displayName || "未命名选手") : "未知选手";
    const playerHref = player ? "player.html?playerId=" + encodeURIComponent(player.id) : "index.html#roster";
    const main = KCC.factionMeta(deck.mainFaction);
    const ally = KCC.factionMeta(deck.allyFaction);
    const isPlaceholder = deck.isPlaceholder === true;
    const complete = deck.cardListComplete === true;
    const totalCards = KCC.deckCardCount(deck);
    const cardKinds = Array.isArray(deck.cards) ? deck.cards.length : 0;
    const overview = deck.overviewImage || "assets/img/deck-placeholder.svg";
    const code = String(deck.deckCode || "").trim();
    const placeholderCode = KCC.isPlaceholderDeckCode(deck);
    const statusText = isPlaceholder ? "占位卡组" : (complete ? "已校验" : "待补全");
    const statusClass = isPlaceholder ? "status-tag--placeholder" : (complete ? "status-tag--confirmed" : "status-tag--pending");

    const codeBlock = code
      ? '<div class="deck-code-panel" id="deck-code-panel">' +
          '<div class="deck-code-panel__head"><span class="v2-eyebrow">DECK CODE / 卡组代码</span><span class="deck-code-panel__tag ' + (placeholderCode ? 'is-placeholder' : 'is-ready') + '">' + (placeholderCode ? '占位代码 · 待替换' : '已录入') + '</span></div>' +
          '<div class="deck-code-panel__row">' +
            '<code id="deck-code">' + KCC.esc(code) + '</code>' +
            '<button class="v2-btn v2-btn--primary v2-btn--small" type="button" id="copy-deck-code">复制卡组代码</button>' +
          '</div>' +
          '<p class="deck-code-panel__status" id="copy-status" role="status" aria-live="polite"></p>' +
          '<p class="deck-code-panel__hint">' + (placeholderCode ? '当前为结构占位代码，仅用于页面功能验证；真实卡组录入后替换。' : '点击按钮复制完整卡组代码。') + '</p>' +
        '</div>'
      : '<div class="deck-code-panel deck-code-panel--empty" id="deck-code-panel">' +
          '<div class="deck-code-panel__head"><span class="v2-eyebrow">DECK CODE / 卡组代码</span></div>' +
          '<p class="deck-code-panel__missing">暂无卡组代码，管理员尚未录入。</p>' +
        '</div>';

    root.innerHTML =
      '<article class="deck-detail">' +
        '<div class="deck-detail__poster">' +
          '<img src="' + KCC.esc(posterVariant(overview)) + '" data-fallback="' + KCC.esc(overview) + '" onerror="this.onerror=null;this.src=this.getAttribute(\'data-fallback\')" alt="' + KCC.esc(name + ' 的卡组概览图') + '" width="1200" height="675">' +
          '<span class="deck-detail__poster-tag">' + (isPlaceholder ? 'DECK OVERVIEW · 占位' : 'DECK OVERVIEW') + '</span>' +
        '</div>' +
        '<div class="deck-detail__summary">' +
          '<div class="deck-detail__top"><p class="v2-eyebrow">DECK FILE / 卡组档案</p><span class="status-tag ' + statusClass + '">' + KCC.esc(statusText) + '</span></div>' +
          '<h1 class="deck-detail__name" id="deck-name">' + KCC.esc(name) + '</h1>' +
          '<p class="deck-detail__owner">所属选手：<a href="' + KCC.esc(playerHref) + '">' + KCC.esc(playerName) + '</a></p>' +
          '<div class="deck-detail__factions">' + factionBadges(deck.mainFaction, deck.allyFaction) + '</div>' +
          '<p class="deck-detail__desc">' + KCC.esc(deck.description || '卡组简介待管理员补充。') + '</p>' +
          '<dl class="deck-detail__stats">' +
            '<div><dt>总卡牌数量</dt><dd>' + totalCards + ' <span>张</span></dd></div>' +
            '<div><dt>卡表状态</dt><dd>' + (complete ? '完整' : (isPlaceholder ? '占位 · 待补全' : '待补全')) + '</dd></div>' +
            '<div><dt>卡牌种类</dt><dd>' + cardKinds + ' <span>种</span></dd></div>' +
          '</dl>' +
          codeBlock +
          '<div class="deck-detail__actions">' +
            '<a class="v2-btn v2-btn--ghost" href="' + KCC.esc(playerHref) + '"><span aria-hidden="true">←</span> 返回选手档案</a>' +
            '<a class="v2-btn v2-btn--ghost" href="index.html#roster">十人名录</a>' +
          '</div>' +
        '</div>' +
      '</article>';

    const crumb = document.getElementById("breadcrumb-current");
    if (crumb) crumb.textContent = name;
    const crumbPlayer = document.getElementById("breadcrumb-player");
    if (crumbPlayer) {
      crumbPlayer.textContent = playerName;
      crumbPlayer.setAttribute("href", playerHref);
    }
    const back = document.getElementById("back-to-player");
    if (back) back.setAttribute("href", playerHref);
    document.title = name + " · " + playerName + " · KARDS Community Cup";

    bindCopyButton(deck);
  }

  function renderCards(deck, cardsById) {
    const grid = document.getElementById("deck-card-list");
    const note = document.getElementById("deck-cards-note");
    if (!grid) return;
    grid.replaceChildren();

    const entries = Array.isArray(deck.cards) ? deck.cards : [];
    let missingCount = 0;
    let totalQuantity = 0;
    const cards = entries.map((entry) => {
      const quantity = Number(entry.quantity);
      const validQuantity = Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
      totalQuantity += validQuantity;
      const catalogCard = cardsById.get(entry.cardId);
      if (!catalogCard) missingCount += 1;
      return {
        cardId: entry.cardId,
        quantity: validQuantity,
        catalogCard: catalogCard || {
          cardId: entry.cardId,
          name: "未知卡牌",
          nameEn: "",
          type: "未知类型",
          faction: "placeholder",
          image: "assets/img/card-placeholder.svg",
          isPlaceholder: true,
          missing: true
        }
      };
    });

    if (note) {
      note.textContent = (cards.length ? "共 " + cards.length + " 种卡牌 · " + totalQuantity + " 张" : "卡表待补充") + (deck.isPlaceholder ? " · 当前卡表为占位结构" : "") + "。";
    }

    if (!cards.length) {
      grid.innerHTML = '<div class="archive-empty"><p class="v2-eyebrow">NO CARD LIST</p><h2>这套卡组还没有卡牌清单</h2><p>管理员录入真实卡表后会在此显示。</p></div>';
      return;
    }

    grid.innerHTML = cards.map((item) => {
      const card = item.catalogCard;
      const meta = KCC.factionMeta(card.faction);
      const quantityText = item.quantity > 0 ? "× " + item.quantity : "数量待补";
      const originalImage = card.image || "assets/img/card-placeholder.svg";
      return (
        '<article class="deck-card-row" data-faction="' + KCC.esc(KCC.factionKey(card.faction)) + '">' +
          '<div class="deck-card-row__image">' +
            '<img src="' + KCC.esc(thumbVariant(originalImage)) + '" data-fallback="' + KCC.esc(originalImage) + '" onerror="this.onerror=null;this.src=this.getAttribute(\'data-fallback\')" alt="' + KCC.esc(card.name || '卡牌') + '" loading="lazy" decoding="async" width="300" height="420">' +
          '</div>' +
          '<div class="deck-card-row__info">' +
            '<div class="deck-card-row__top"><span class="deck-card-row__id">' + KCC.esc(item.cardId || '未知 ID') + '</span><span class="deck-card-row__qty">' + KCC.esc(quantityText) + '</span></div>' +
            '<h3>' + KCC.esc(card.name || '未知卡牌') + '</h3>' +
            (card.nameEn ? '<p class="deck-card-row__en">' + KCC.esc(card.nameEn) + '</p>' : '') +
            '<div class="deck-card-row__tags">' +
              '<span class="deck-card-tag">' + KCC.esc(card.type || '未知类型') + '</span>' +
              '<span class="deck-card-tag deck-card-tag--faction" style="--tag-color:' + KCC.esc(meta.color) + '">' + KCC.esc(meta.label) + '</span>' +
              (card.isPlaceholder ? '<span class="deck-card-tag deck-card-tag--placeholder">占位</span>' : '') +
            '</div>' +
            (card.missing ? '<p class="deck-card-row__missing">卡牌目录中未找到该 card_id，已按占位显示。</p>' : '') +
          '</div>' +
        '</article>'
      );
    }).join("");

    if (missingCount > 0) {
      const warning = document.createElement("p");
      warning.className = "archive-inline-warning";
      warning.textContent = "有 " + missingCount + " 张卡牌在 cards.json 中缺失，请管理员补全卡牌目录。";
      grid.appendChild(warning);
    }
  }

  function renderError(title, message) {
    const root = document.getElementById("deck-detail");
    if (root) {
      root.innerHTML =
        '<div class="archive-empty">' +
          '<p class="v2-eyebrow">ARCHIVE NOTICE / 档案提示</p>' +
          '<h1>' + KCC.esc(title) + '</h1>' +
          '<p>' + KCC.esc(message) + '</p>' +
          '<a class="v2-btn v2-btn--primary" href="index.html#roster">返回十人名录 <span aria-hidden="true">→</span></a>' +
        '</div>';
    }
    const section = document.getElementById("deck-cards-section");
    if (section) section.hidden = true;
    const crumb = document.getElementById("breadcrumb-current");
    if (crumb) crumb.textContent = "未找到卡组";
    document.title = "未找到卡组 · KARDS Community Cup";
  }

  async function init() {
    KCC.initMobileNav();
    KCC.hideAlert();

    try {
      const data = await KCC.loadArchive({ withCards: false });
      KCC.setHeaderData(data.tournament);

      if (!deckId) {
        renderError("缺少卡组编号", "链接里没有提供 deckId。请从选手个人档案进入卡组详情。");
        document.documentElement.dataset.kccReady = "missing";
        return;
      }

      const deck = data.decks.find((item) => item.id === deckId);
      if (!deck) {
        renderError("未找到卡组档案", "没有找到编号为“" + deckId + "”的卡组档案。");
        document.documentElement.dataset.kccReady = "missing";
        return;
      }

      const player = data.players.find((item) => item.id === deck.playerId) || null;
      const catalog = await KCC.loadDeckCardCatalog(deck.id);
      renderDeckHeader(deck, player, catalog.cardsById);
      renderCards(deck, catalog.cardsById);

      document.documentElement.dataset.kccReady = "true";
      document.dispatchEvent(new CustomEvent("kcc:ready", {
        detail: { page: "deck", deckId: deck.id, cards: Array.isArray(deck.cards) ? deck.cards.length : 0 }
      }));
    } catch (error) {
      console.error("[KCC] 卡组档案读取失败：", error);
      const isFile = error && error.code === "FILE_PROTOCOL";
      KCC.showAlert(
        "档案读取失败",
        isFile
          ? "检测到 file:// 打开方式。请在项目目录运行 python3 -m http.server 4173，然后访问 http://localhost:4173/。"
          : "无法读取卡组数据：" + error.message + "。请检查 data/*.json 后刷新页面。"
      );
      renderError("档案读取失败", "暂时无法展示卡组详情，请检查 data/*.json 是否可读取。");
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
