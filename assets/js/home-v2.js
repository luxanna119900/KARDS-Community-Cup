/* ==========================================================================
   KARDS Community Cup 2.0 · homepage art prototype
   Reads existing local JSON only; never calls external APIs at runtime.
   ========================================================================== */

(function () {
  "use strict";

  const KCC = window.KCC;

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = String(value == null ? "" : value);
  }

  function renderRoster(players, decks) {
    const grid = document.getElementById("v2-roster-grid");
    if (!grid) return;
    grid.replaceChildren();

    if (!players.length) {
      const empty = document.createElement("p");
      empty.className = "v2-empty";
      empty.textContent = "还没有选手档案。请管理员在 data/players.json 中录入。";
      grid.appendChild(empty);
      return;
    }

    const sorted = players.slice().sort((a, b) => {
      const sa = Number.isFinite(Number(a.seat)) ? Number(a.seat) : 999;
      const sb = Number.isFinite(Number(b.seat)) ? Number(b.seat) : 999;
      return sa - sb;
    });

    grid.innerHTML = sorted.map((player, index) => {
      const playerDecks = decks.filter((deck) => deck.playerId === player.id);
      const mainFactions = [];
      playerDecks.forEach((deck) => {
        if (deck.mainFaction && !mainFactions.includes(deck.mainFaction)) mainFactions.push(deck.mainFaction);
      });
      const primaryFaction = mainFactions[0] || "neutral";
      const meta = KCC.factionMeta(primaryFaction);
      const name = player.displayName || "未命名选手";
      const no = player.participantNo || (Number.isFinite(Number(player.seat)) ? String(player.seat).padStart(2, "0") : "—");
      const avatar = player.avatar || "assets/img/players/player-01.svg";
      const bio = player.bio || "选手个人介绍待补充。";
      const href = "player.html?playerId=" + encodeURIComponent(player.id || "");
      const fileNo = "KCC-" + no;
      const isPlaceholder = player.isPlaceholder === true;

      return (
        '<a class="v2-player" href="' + KCC.esc(href) + '" data-faction="' + KCC.esc(KCC.factionKey(primaryFaction)) + '" style="--i:' + index + '" aria-label="查看 ' + KCC.esc(name) + ' 的个人档案">' +
          '<span class="v2-player__portrait">' +
            '<img src="' + KCC.esc(avatar) + '" alt="' + KCC.esc(name + (isPlaceholder ? ' 的占位头像' : ' 的头像')) + '" width="480" height="560">' +
            '<span class="v2-player__no">NO. ' + KCC.esc(no) + '</span>' +
            '<span class="v2-player__faction" aria-label="主国 ' + KCC.esc(meta.label) + '"><b>' + KCC.esc(meta.code) + '</b>' + KCC.esc(meta.label) + '</span>' +
            (isPlaceholder ? '<span class="v2-player__placeholder">PROFILE · PLACEHOLDER</span>' : '') +
          '</span>' +
          '<span class="v2-player__body">' +
            '<span class="v2-player__heading"><h3>' + KCC.esc(name) + '</h3><span class="v2-player__arrow" aria-hidden="true">→</span></span>' +
            '<span class="v2-player__bio">' + KCC.esc(bio) + '</span>' +
            '<span class="v2-player__footer">' +
              '<span class="v2-deck-count"><strong>' + playerDecks.length + '</strong> 套参赛卡组</span>' +
              '<span class="v2-player__file">' + KCC.esc(fileNo) + '</span>' +
            '</span>' +
          '</span>' +
        '</a>'
      );
    }).join("");
  }

  function initScrollSpy() {
    const links = Array.from(document.querySelectorAll(".v2-nav__links a"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    const map = new Map();
    links.forEach((link) => {
      const id = (link.getAttribute("href") || "").replace(/^#/, "");
      if (id) map.set(id, link);
    });
    const sections = Array.from(map.keys()).map((id) => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => {
          link.classList.toggle("is-active", map.get(entry.target.id) === link);
        });
      });
    }, { rootMargin: "-25% 0px -60% 0px", threshold: 0 });
    sections.forEach((section) => observer.observe(section));
  }

  async function init() {
    KCC.initMobileNav();
    KCC.hideAlert();
    initScrollSpy();

    try {
      const data = await KCC.loadArchive({ withCards: false });
      const { tournament, players, decks } = data;
      KCC.setHeaderData(tournament);

      const isOfficialHome = document.body.dataset.page === "official";
      document.title = isOfficialHome
        ? tournament.name + " · " + (tournament.nameZh || "社区赛事档案")
        : tournament.name + " · 首页美术原型";
      setText("v2-edition", tournament.edition || "VOL. 01");
      setText("v2-name-zh", tournament.nameZh || "社区赛事 · 十人档案");
      setText("v2-summary", tournament.summary || "社区赛事档案。");

      const mainNations = new Set(decks.map((deck) => deck.mainFaction).filter(Boolean));
      setText("v2-stat-players", players.length);
      setText("v2-stat-decks", decks.length);
      setText("v2-stat-nations", mainNations.size);
      setText("v2-tag-players", players.length);
      setText("v2-roster-note", "共 " + players.length + " 名选手 · " + decks.length
        + (isOfficialHome ? " 套结构占位卡组" : " 套参赛卡组")
        + (tournament.isPlaceholder ? (isOfficialHome ? " · 资料待补全" : " · 当前名单为占位") : ""));
      setText("v2-placeholder-notice", tournament.placeholderNotice || (tournament.isPlaceholder ? "当前数据仍包含占位内容。" : "当前数据已完成校验。"));

      renderRoster(players, decks);

      document.documentElement.dataset.kccReady = "true";
      document.dispatchEvent(new CustomEvent("kcc:ready", {
        detail: { page: "home-v2", players: players.length, decks: decks.length }
      }));
    } catch (error) {
      console.error("[KCC v2] 首页读取失败：", error);
      KCC.showAlert(
        "档案读取失败",
        "无法读取赛事数据：" + error.message + "。请通过本地 HTTP 服务器访问，并检查 data/*.json。"
      );
      const grid = document.getElementById("v2-roster-grid");
      if (grid) grid.innerHTML = '<p class="v2-empty">暂时无法读取选手名录，请检查 data/*.json 后刷新。</p>';
      document.documentElement.dataset.kccReady = "error";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
