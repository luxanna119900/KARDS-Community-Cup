/* ==========================================================================
   KARDS Community Cup 2.1 · player dossier page
   ========================================================================== */

(function () {
  "use strict";

  const KCC = window.KCC;
  const params = new URLSearchParams(window.location.search);
  const playerId = (params.get("playerId") || "").trim();

  function posterVariant(src) {
    return /^images\/decks\/[^/]+\.(?:png|jpe?g)$/i.test(src) ? src.replace(/\.(?:png|jpe?g)$/i, ".webp") : src;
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

  function renderProfile(player, decks) {
    const profile = document.getElementById("player-profile");
    if (!profile) return;

    const name = player.displayName || "未命名选手";
    const participantNo = player.participantNo || (Number.isFinite(Number(player.seat)) ? String(player.seat).padStart(2, "0") : "—");
    const status = player.status || "待录入";
    const bio = player.bio || "选手个人介绍待补充。";
    const isPlaceholder = player.isPlaceholder === true;
    const avatar = player.avatar || "assets/img/players/player-01.svg";

    const mainFactions = [];
    decks.forEach((deck) => {
      if (deck.mainFaction && !mainFactions.includes(deck.mainFaction)) mainFactions.push(deck.mainFaction);
    });
    const primaryFaction = mainFactions[0] || "neutral";
    const primaryMeta = KCC.factionMeta(primaryFaction);
    const hasRealDeck = decks.some((deck) => deck.isPlaceholder !== true);
    let factionText = "未登记";
    if (decks.length) {
      if (!hasRealDeck) factionText = "待统计";
      else factionText = mainFactions.map((code) => KCC.factionMeta(code).label).join(" / ") || "待统计";
    }
    const allDecksPlaceholder = decks.length > 0 && decks.every((deck) => deck.isPlaceholder === true);
    const deckCountText = decks.length + " 套" + (allDecksPlaceholder ? "（结构占位）" : "");

    const placeholderNote = isPlaceholder
      ? '<p class="archive-note">当前为占位档案：昵称已确认；头像、个人介绍等待补充，主国与卡组统计待管理员录入真实资料后更新。</p>'
      : "";

    profile.innerHTML =
      '<article class="archive-profile__card" data-faction="' + KCC.esc(KCC.factionKey(primaryFaction)) + '">' +
        '<div class="archive-profile__portrait">' +
          '<div class="archive-profile__frame">' +
            '<img src="' + KCC.esc(avatar) + '" alt="' + KCC.esc(name + (isPlaceholder ? ' 的占位头像' : ' 的头像')) + '" width="480" height="560">' +
            '<span class="archive-profile__badge" aria-hidden="true">' + KCC.esc(primaryMeta.code) + '</span>' +
          '</div>' +
          '<div class="archive-profile__fileline"><span>PLAYER FILE</span><span>NO. ' + KCC.esc(participantNo) + '</span></div>' +
        '</div>' +
        '<div class="archive-profile__info">' +
          '<div class="archive-profile__top">' +
            '<p class="v2-eyebrow">ROSTER / PLAYER DOSSIER</p>' +
            '<span class="status-tag ' + KCC.statusClass(player) + '">' + KCC.esc(status) + '</span>' +
          '</div>' +
          '<h1 class="archive-profile__name" id="profile-name">' + KCC.esc(name) + '</h1>' +
          '<p class="archive-profile__code">参赛编号 <strong>NO. ' + KCC.esc(participantNo) + '</strong></p>' +
          '<p class="archive-profile__bio">' + KCC.esc(bio) + '</p>' +
          '<dl class="archive-profile__meta">' +
            '<div><dt>参赛编号</dt><dd>NO. ' + KCC.esc(participantNo) + '</dd></div>' +
            '<div><dt>主国 / 常用阵营</dt><dd>' + KCC.esc(factionText) + '</dd></div>' +
            '<div><dt>参赛卡组</dt><dd>' + KCC.esc(deckCountText) + '</dd></div>' +
            '<div><dt>档案状态</dt><dd>' + KCC.esc(status) + '</dd></div>' +
          '</dl>' +
          placeholderNote +
          '<div class="archive-profile__actions">' +
            '<a class="v2-btn v2-btn--ghost" href="index.html#roster"><span aria-hidden="true">←</span> 返回十人名录</a>' +
          '</div>' +
        '</div>' +
      '</article>';

    const crumb = document.getElementById("breadcrumb-current");
    if (crumb) crumb.textContent = name;
    document.title = name + " · KARDS Community Cup";
  }

  function renderDecks(player, decks) {
    const grid = document.getElementById("player-deck-grid");
    const note = document.getElementById("player-decks-note");
    if (!grid) return;
    grid.replaceChildren();

    if (note) {
      const placeholderCount = decks.filter((deck) => deck.isPlaceholder === true).length;
      note.textContent = decks.length
        ? "共 " + decks.length + " 套" + (placeholderCount === decks.length ? "结构占位卡组" : "参赛卡组") + (decks.length > 1 ? " · 支持一人多套" : "") + "。"
        : "该选手尚未登记卡组。";
    }

    if (!decks.length) {
      const empty = document.createElement("div");
      empty.className = "archive-empty";
      empty.innerHTML = '<p class="v2-eyebrow">NO DECK FILES</p><h2>这名选手暂时没有登记卡组</h2><p>真实卡组统计完成后会在此展示。</p>';
      grid.appendChild(empty);
      return;
    }

    grid.innerHTML = decks.map((deck, index) => {
      const number = KCC.deckFileNumber(deck, index);
      const main = KCC.factionMeta(deck.mainFaction);
      const cover = deck.overviewImage || "assets/img/deck-placeholder.svg";
      const totalCards = KCC.deckCardCount(deck);
      const isPlaceholder = deck.isPlaceholder === true;
      const href = "deck.html?deckId=" + encodeURIComponent(deck.id || "");
      const desc = deck.description || "卡组简介待补充。";
      const listStatus = deck.cardListComplete === true ? "完整卡表" : "卡表待补全";
      return (
        '<a class="deck-tile" href="' + KCC.esc(href) + '" data-faction="' + KCC.esc(KCC.factionKey(deck.mainFaction)) + '" aria-label="查看卡组 ' + KCC.esc(deck.name || '未命名卡组') + ' 详情">' +
          '<span class="deck-tile__cover">' +
            '<img src="' + KCC.esc(posterVariant(cover)) + '" data-fallback="' + KCC.esc(cover) + '" onerror="this.onerror=null;this.src=this.getAttribute(\'data-fallback\')" alt="' + KCC.esc((deck.name || '卡组') + ' 概览图') + '" loading="lazy" decoding="async" width="1200" height="675">' +
            '<span class="deck-tile__badge">' + (isPlaceholder ? '占位卡组' : '参赛卡组') + '</span>' +
            '<span class="deck-tile__total">' + totalCards + ' 张卡牌</span>' +
          '</span>' +
          '<span class="deck-tile__body">' +
            '<span class="deck-tile__number">DECKFILE / ' + KCC.esc(number) + '</span>' +
            '<span class="deck-tile__heading"><h3>' + KCC.esc(deck.name || '未命名卡组') + '</h3><span class="deck-tile__arrow" aria-hidden="true">→</span></span>' +
            '<span class="deck-tile__factions">' + factionBadges(deck.mainFaction, deck.allyFaction) + '</span>' +
            '<span class="deck-tile__desc">' + KCC.esc(desc) + '</span>' +
            '<span class="deck-tile__footer"><span>查看卡组详情</span><span>' + KCC.esc(listStatus) + '</span></span>' +
          '</span>' +
        '</a>'
      );
    }).join("");
  }

  function renderError(title, message) {
    const profile = document.getElementById("player-profile");
    if (profile) {
      profile.innerHTML =
        '<div class="archive-empty">' +
          '<p class="v2-eyebrow">ARCHIVE NOTICE / 档案提示</p>' +
          '<h1>' + KCC.esc(title) + '</h1>' +
          '<p>' + KCC.esc(message) + '</p>' +
          '<a class="v2-btn v2-btn--primary" href="index.html#roster">返回十人名录 <span aria-hidden="true">→</span></a>' +
        '</div>';
    }
    const section = document.getElementById("player-decks");
    if (section) section.hidden = true;
    const crumb = document.getElementById("breadcrumb-current");
    if (crumb) crumb.textContent = "未找到选手";
    document.title = "未找到选手 · KARDS Community Cup";
  }

  async function init() {
    KCC.initMobileNav();
    KCC.hideAlert();

    try {
      const data = await KCC.loadArchive({ withCards: false });
      KCC.setHeaderData(data.tournament);

      if (!playerId) {
        renderError("缺少选手编号", "链接里没有提供 playerId。请从首页十人名录进入个人档案。");
        document.documentElement.dataset.kccReady = "missing";
        return;
      }

      const player = data.players.find((item) => item.id === playerId);
      if (!player) {
        renderError("未找到选手档案", "没有找到编号为“" + playerId + "”的选手档案。");
        document.documentElement.dataset.kccReady = "missing";
        return;
      }

      const playerDecks = data.decks.filter((deck) => deck.playerId === player.id);
      renderProfile(player, playerDecks);
      renderDecks(player, playerDecks);

      document.documentElement.dataset.kccReady = "true";
      document.dispatchEvent(new CustomEvent("kcc:ready", {
        detail: { page: "player", playerId: player.id, decks: playerDecks.length }
      }));
    } catch (error) {
      console.error("[KCC] 选手档案读取失败：", error);
      const isFile = error && error.code === "FILE_PROTOCOL";
      KCC.showAlert(
        "档案读取失败",
        isFile
          ? "检测到 file:// 打开方式。请在项目目录运行 python3 -m http.server 4173，然后访问 http://localhost:4173/。"
          : "无法读取选手数据：" + error.message + "。请检查 data/*.json 后刷新页面。"
      );
      renderError("档案读取失败", "暂时无法展示选手个人页面，请检查 data/*.json 是否可读取。");
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
