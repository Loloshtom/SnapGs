const ROLE_LABELS = {
  president: "Глава",
  vicePresident: "Вице-глава",
  senior: "Ветеран",
  member: "Участник",
};

const ROLE_ORDER = {
  president: 0,
  vicePresident: 1,
  senior: 2,
  member: 3,
};

const RANKED_TIER_NAMES = {
  1: "Бронза I",
  2: "Бронза II",
  3: "Бронза III",
  4: "Серебро I",
  5: "Серебро II",
  6: "Серебро III",
  7: "Золото I",
  8: "Золото II",
  9: "Золото III",
  10: "Алмаз I",
  11: "Алмаз II",
  12: "Алмаз III",
  13: "Мифик I",
  14: "Мифик II",
  15: "Мифик III",
  16: "Легенда I",
  17: "Легенда II",
  18: "Легенда III",
  19: "Мастер I",
  20: "Мастер II",
  21: "Мастер III",
  22: "Про",
};

const state = {
  data: null,
  sortKey: "trophies",
  sortDir: "desc",
  search: "",
  weeklyMode: "trophies",
};

const numberFmt = new Intl.NumberFormat("ru-RU");

function fmtNumber(val) {
  return numberFmt.format(Number(val) || 0);
}

function fmtSigned(val) {
  const n = Number(val) || 0;
  if (n > 0) return `+${fmtNumber(n)}`;
  if (n < 0) return fmtNumber(n);
  return "0";
}

function deltaClass(val) {
  const n = Number(val) || 0;
  if (n > 0) return "pos";
  if (n < 0) return "neg";
  return "zero";
}

function pluralBattles(val) {
  const n = Math.abs(Math.floor(Number(val) || 0));
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return "боёв";
  if (mod10 === 1) return "бой";
  if (mod10 >= 2 && mod10 <= 4) return "боя";
  return "боёв";
}

function pluralRanks(val) {
  const n = Math.abs(Math.floor(Number(val) || 0));
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return "рангов";
  if (mod10 === 1) return "ранг";
  if (mod10 >= 2 && mod10 <= 4) return "ранга";
  return "рангов";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatRankedTier(tier) {
  if (typeof tier !== "number" || !Number.isFinite(tier)) return "—";
  return RANKED_TIER_NAMES[tier] || `Лига ${tier}`;
}

function calcWinrate(wins, battles, precomputed) {
  if (typeof precomputed === "number" && Number.isFinite(precomputed)) {
    return precomputed;
  }
  const b = Number(battles) || 0;
  const w = Number(wins) || 0;
  if (b <= 0) return null;
  return Math.round((w / b) * 100);
}

function getDailyWinrate(member) {
  return calcWinrate(member.dailyWins, member.dailyBattles, member.dailyWinrate);
}

function getWeeklyWinrate(member) {
  return calcWinrate(member.weeklyWins, member.weeklyBattles, member.weeklyWinrate);
}

function getAllTimeWinrate(member) {
  return calcWinrate(
    member.allTimeWins ?? member.weeklyWins,
    member.allTimeBattles ?? member.weeklyBattles,
    member.allTimeWinrate
  );
}

function wrClass(wr) {
  if (wr === null) return "zero";
  if (wr >= 60) return "wr-good";
  if (wr < 45) return "wr-low";
  return "wr-mid";
}

function formatWLHtml(wins, battles) {
  const b = Number(battles) || 0;
  const w = Number(wins) || 0;
  const l = Math.max(0, b - w);
  return `<span class="wr-wl"><span class="pos">${w}</span> поб. · <span class="neg">${l}</span> пор.</span>`;
}

function renderWinrateCell(wr, wins, battles) {
  const b = Number(battles) || 0;
  if (wr === null || b <= 0) {
    return `<span class="zero">—</span>`;
  }
  return `<strong class="${wrClass(wr)}">${wr}%</strong><span class="sub-val">${formatWLHtml(wins, b)}</span>`;
}

function getAllTimeGain(member) {
  return Number(member.allTimeGain ?? member.weeklyGain) || 0;
}

function getAllTimeBattles(member) {
  return Number(member.allTimeBattles ?? member.weeklyBattles) || 0;
}

function formatShortDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
  });
}

function formatUpdatedAt(isoString) {
  if (!isoString) return "Нет времени обновления";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const exact = date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `Обновлено ${exact}`;
}

function trophyIcon(sizeClass = "") {
  const cls = sizeClass ? `trophy-icon ${sizeClass}` : "trophy-icon";
  return `<img class="${cls}" src="./assets/trophy.png" alt="кубки" decoding="async" />`;
}

function renderRankIcon(tier) {
  const n = Number(tier);
  if (!Number.isInteger(n) || n < 1 || n > 22) return "";
  const label = escapeHtml(formatRankedTier(n));
  return `<img class="rank-icon" src="./assets/ranks/${n}.png" alt="${label}" title="${label}" decoding="async" />`;
}

function renderDailyWinrate(member) {
  return renderWinrateCell(
    getDailyWinrate(member),
    member.dailyWins,
    member.dailyBattles
  );
}

function renderWeeklyWinrate(member) {
  return renderWinrateCell(
    getWeeklyWinrate(member),
    member.weeklyWins,
    member.weeklyBattles
  );
}

function formatElo(elo, exact) {
  if (typeof elo !== "number" || !Number.isFinite(elo)) return "";
  return `${exact ? "" : "~"}${fmtNumber(elo)} Elo`;
}

function buildRankedSubLines(member) {
  const elo = member.rankedSeasonElo;
  const eloDelta = member.rankedDailyEloDelta;
  const tierDelta = member.rankedDailyDelta;
  const rBattles = Number(member.rankedDailyBattles) || 0;
  const rWins = Number(member.rankedDailyWins) || 0;
  const rLosses = Math.max(0, rBattles - rWins);
  const exact = Boolean(member.rankedEloExact);
  const subLines = [];

  if (typeof elo === "number") {
    subLines.push(formatElo(elo, exact));
  }
  if (typeof eloDelta === "number" && eloDelta !== 0) {
    const cls = eloDelta > 0 ? "tier-delta-pos" : "tier-delta-neg";
    subLines.push(`<span class="${cls}">${fmtSigned(eloDelta)} Elo за день</span>`);
  } else if (typeof tierDelta === "number" && tierDelta !== 0) {
    const cls = tierDelta > 0 ? "tier-delta-pos" : "tier-delta-neg";
    const word = tierDelta > 0 ? "↑ +" : "↓ ";
    subLines.push(
      `<span class="${cls}">${word}${tierDelta} ${pluralRanks(tierDelta)} за день</span>`
    );
  }
  if (rBattles > 0) {
    subLines.push(`${rWins} поб. / ${rLosses} пор.`);
  }
  return subLines;
}

function renderSeasonRanked(member) {
  const tier = member.rankedSeasonTier ?? member.rankedTier;
  if (typeof tier !== "number") {
    return `<span class="zero">—</span>`;
  }
  const subLines = buildRankedSubLines(member);
  return `
    <div class="rank-cell">
      <div class="rank-text">
        <span class="rank-name">${formatRankedTier(tier)}</span>
        ${subLines.map((line) => `<span class="sub-val">${line}</span>`).join("")}
      </div>
      ${renderRankIcon(tier)}
    </div>
  `;
}

function brawlifyClubUrl(tag) {
  const clean = String(tag || "").replace(/^#/, "").toUpperCase();
  return clean ? `https://brawlify.com/club/${encodeURIComponent(clean)}/members` : "";
}

function brawlifyProfileUrl(tag) {
  const clean = String(tag || "").replace(/^#/, "").toUpperCase();
  return clean ? `https://brawlify.com/player/${encodeURIComponent(clean)}` : "";
}

function renderPlayerNameLink(member) {
  const name = escapeHtml(member.name);
  const url = brawlifyProfileUrl(member.tag);
  if (!url) return `<div class="player-name">${name}</div>`;
  return `<a class="player-name player-link" href="${url}" target="_blank" rel="noopener noreferrer" title="Открыть профиль на Brawlify">${name}</a>`;
}

function renderPeakRanked(member) {
  const peak = member.rankedPeakTier;
  if (typeof peak !== "number") {
    return `<span class="zero">—</span>`;
  }
  const elo = member.rankedPeakElo;
  const exact = Boolean(member.rankedEloExact);
  return `
    <div class="rank-cell">
      <div class="rank-text">
        <span class="rank-name">${formatRankedTier(peak)}</span>
        ${typeof elo === "number" ? `<span class="sub-val">${formatElo(elo, exact)}</span>` : ""}
      </div>
      ${renderRankIcon(peak)}
    </div>
  `;
}

function renderAvatar(member) {
  const initial = escapeHtml((member.name || "?").trim().charAt(0).toUpperCase() || "?");
  const iconUrl = `https://cdn.brawlify.com/profile-icons/regular/${encodeURIComponent(
    member.iconId || 28000000
  )}.png`;
  return `
    <div class="avatar" aria-hidden="true">
      <img
        src="${iconUrl}"
        data-initial="${initial}"
        alt=""
        onerror="this.replaceWith(document.createTextNode(this.dataset.initial || '?'))"
      />
    </div>
  `;
}

function setSignedValue(id, value) {
  const el = document.getElementById(id);
  el.textContent = fmtSigned(value);
  el.classList.remove("pos", "neg", "zero");
  el.classList.add(deltaClass(value));
}

function renderHeaderAndSummary(data) {
  const club = data.club || {};
  const summary = data.summary || {};
  const members = data.members || [];

  document.title = `${club.name || "Клуб"} — Трекер`;
  document.getElementById("clubName").textContent = club.name || "Клуб Brawl Stars";
  document.getElementById("clubTag").textContent = club.tag || "#—";
  const brawlifyBtn = document.getElementById("clubBrawlifyLink");
  const clubUrl = brawlifyClubUrl(club.tag);
  if (brawlifyBtn && clubUrl) brawlifyBtn.href = clubUrl;
  document.getElementById("clubDescription").textContent = club.description || "";
  document.getElementById("updatedAtText").textContent = formatUpdatedAt(data.updatedAt);

  const cycleParts = [];
  if (data.dayKey) cycleParts.push(`день ${data.dayKey}`);
  if (data.weekKey) cycleParts.push(`неделя ${data.weekKey}`);
  document.getElementById("cycleMeta").textContent = cycleParts.join(" · ");

  document.getElementById("statTotalTrophies").textContent = fmtNumber(
    summary.totalTrophies ?? club.trophies ?? 0
  );
  document.getElementById("statMembers").textContent = `${
    club.memberCount ?? members.length
  } / 30`;

  setSignedValue("statDailyGain", summary.totalDailyGain ?? 0);
  setSignedValue("statWeeklyGain", summary.totalWeeklyGain ?? 0);

  const allTimeSum =
    summary.totalAllTimeGain ??
    members.reduce((acc, m) => acc + getAllTimeGain(m), 0);
  setSignedValue("statAllTimeGain", allTimeSum);

  document.getElementById("footerReq").textContent = `Вход от ${fmtNumber(
    club.requiredTrophies || 0
  )} кубков`;
}

function getFilteredSortedMembers() {
  const members = state.data?.members || [];
  const q = state.search.trim().toLowerCase();

  const filtered = q
    ? members.filter(
        (m) =>
          (m.name || "").toLowerCase().includes(q) ||
          (m.tag || "").toLowerCase().includes(q)
      )
    : [...members];

  const dir = state.sortDir === "asc" ? 1 : -1;
  const key = state.sortKey;

  filtered.sort((a, b) => {
    if (key === "name") {
      return (a.name || "").localeCompare(b.name || "", "ru") * dir;
    }
    const readVal = (m) => {
      if (key === "allTimeGain") return getAllTimeGain(m);
      if (key === "dailyWinrate") {
        const wr = getDailyWinrate(m);
        return wr === null ? -1 : wr;
      }
      if (key === "weeklyWinrate") {
        const wr = getWeeklyWinrate(m);
        return wr === null ? -1 : wr;
      }
      if (key === "allTimeWinrate") {
        const wr = getAllTimeWinrate(m);
        return wr === null ? -1 : wr;
      }
      if (key === "rankedSeasonTier") {
        const e = m.rankedSeasonElo;
        if (typeof e === "number") return e;
        const t = m.rankedSeasonTier ?? m.rankedTier;
        return typeof t === "number" ? t * 100 : -1;
      }
      if (key === "rankedPeakTier") {
        const e = m.rankedPeakElo;
        if (typeof e === "number") return e;
        return typeof m.rankedPeakTier === "number" ? m.rankedPeakTier * 100 : -1;
      }
      return Number(m[key]) || 0;
    };
    const diff = (readVal(a) - readVal(b)) * dir;
    if (diff !== 0) return diff;
    return (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99);
  });

  return filtered;
}

function renderMembersCountHint(shownCount) {
  const total = (state.data?.members || []).length;
  const el = document.getElementById("membersCountHint");
  if (!el) return;
  el.textContent =
    shownCount === total
      ? `Показано: ${shownCount} чел.`
      : `Найдено: ${shownCount} из ${total}`;
}

function renderMembersTable(members) {
  const tbody = document.getElementById("membersBody");

  if (members.length === 0) {
    const msg =
      (state.data?.members || []).length === 0
        ? "Данные клуба #RUGLU82Q появятся после первого обновления"
        : "Игроки не найдены";
    tbody.innerHTML = `<tr><td colspan="12" class="empty">${msg}</td></tr>`;
    return;
  }

  tbody.innerHTML = members
    .map((m, idx) => {
      const roleLabel = ROLE_LABELS[m.role] || "Участник";
      const roleClass = m.role === "president" ? "role-text role-president" : "role-text";
      const allTimeGain = getAllTimeGain(m);
      const allTimeWr = getAllTimeWinrate(m);
      const battles = Number(m.weeklyBattles) || 0;
      const dailyBattles = Number(m.dailyBattles) || 0;

      return `
        <tr>
          <td class="col-rank">${idx + 1}</td>
          <td>
            <div class="player">
              ${renderAvatar(m)}
              <div style="min-width:0">
                ${renderPlayerNameLink(m)}
                <div class="player-tag">${escapeHtml(m.tag)}</div>
              </div>
            </div>
          </td>
          <td><span class="${roleClass}">${roleLabel}</span></td>
          <td class="col-num trophies"><span class="with-trophy">${trophyIcon()}${fmtNumber(m.trophies)}</span></td>
          <td class="col-num delta ${deltaClass(m.dailyGain)}">${fmtSigned(m.dailyGain)}</td>
          <td class="col-num">${renderDailyWinrate(m)}</td>
          <td class="col-num delta ${deltaClass(m.weeklyGain)}">${fmtSigned(m.weeklyGain)}</td>
          <td class="col-num">${renderWeeklyWinrate(m)}</td>
          <td class="col-num">
            <span class="delta ${deltaClass(allTimeGain)}">${fmtSigned(allTimeGain)}</span>
            ${
              allTimeWr !== null
                ? `<span class="sub-val"><span class="${wrClass(allTimeWr)}" style="font-weight:700">WR ${allTimeWr}%</span></span>
                   <span class="sub-val">${formatWLHtml(
                     m.allTimeWins ?? m.weeklyWins,
                     m.allTimeBattles ?? m.weeklyBattles
                   )}</span>`
                : ""
            }
          </td>
          <td class="col-num">${renderSeasonRanked(m)}</td>
          <td class="col-num">${renderPeakRanked(m)}</td>
          <td class="col-num">
            ${fmtNumber(battles)}
            ${dailyBattles > 0 ? `<span class="sub-val">+${dailyBattles} сегодня</span>` : ""}
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderMembersCards(members) {
  const container = document.getElementById("membersCards");
  if (!container) return;

  if (members.length === 0) {
    const msg =
      (state.data?.members || []).length === 0
        ? "Данные клуба #RUGLU82Q появятся после первого обновления"
        : "Игроки не найдены";
    container.innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }

  container.innerHTML = members
    .map((m, idx) => {
      const roleLabel = ROLE_LABELS[m.role] || "Участник";
      const roleClass = m.role === "president" ? "role-text role-president" : "role-text";
      const allTimeGain = getAllTimeGain(m);
      const battles = Number(m.weeklyBattles) || 0;
      const dailyBattles = Number(m.dailyBattles) || 0;
      const dailyWins = Number(m.dailyWins) || 0;
      const wr = getDailyWinrate(m);
      const weeklyWr = getWeeklyWinrate(m);
      const weeklyWins = Number(m.weeklyWins) || 0;
      const allTimeWr = getAllTimeWinrate(m);
      const wrCls = wrClass(wr);

      const seasonTier = m.rankedSeasonTier ?? m.rankedTier;
      const seasonLines = typeof seasonTier === "number" ? buildRankedSubLines(m) : [];
      const peakTier = m.rankedPeakTier;

      return `
        <article class="member-card">
          <div class="card-top">
            <div class="card-identity">
              <span class="card-rank">${idx + 1}</span>
              ${renderAvatar(m)}
              <div style="min-width:0">
                <div class="card-name-row">
                  ${renderPlayerNameLink(m)}
                </div>
                <div class="player-tag">${escapeHtml(m.tag)} · <span class="${roleClass}">${roleLabel}</span></div>
              </div>
            </div>
            <div class="card-trophies">
              <span class="with-trophy">${trophyIcon()}${fmtNumber(m.trophies)}</span>
            </div>
          </div>

          <div class="card-grid">
            <div class="card-stat">
              <span class="card-stat-label">За день</span>
              <span class="card-stat-val ${deltaClass(m.dailyGain)}">${fmtSigned(m.dailyGain)}</span>
            </div>
            <div class="card-stat">
              <span class="card-stat-label">Винрейт / д.</span>
              <span class="card-stat-val ${wrCls}">${wr === null ? "—" : `${wr}%`}</span>
              ${dailyBattles > 0 ? `<span class="card-stat-sub">${formatWLHtml(dailyWins, dailyBattles)}</span>` : ""}
            </div>
            <div class="card-stat">
              <span class="card-stat-label">За неделю</span>
              <span class="card-stat-val ${deltaClass(m.weeklyGain)}">${fmtSigned(m.weeklyGain)}</span>
              ${
                weeklyWr !== null
                  ? `<span class="card-stat-sub"><span class="${wrClass(weeklyWr)}" style="font-weight:700">WR ${weeklyWr}%</span></span>
                     <span class="card-stat-sub">${formatWLHtml(weeklyWins, battles)}</span>`
                  : ""
              }
            </div>
            <div class="card-stat">
              <span class="card-stat-label">За всё время</span>
              <span class="card-stat-val ${deltaClass(allTimeGain)}">${fmtSigned(allTimeGain)}</span>
              ${
                allTimeWr !== null
                  ? `<span class="card-stat-sub"><span class="${wrClass(allTimeWr)}" style="font-weight:700">WR ${allTimeWr}%</span></span>
                     <span class="card-stat-sub">${formatWLHtml(
                       m.allTimeWins ?? m.weeklyWins,
                       m.allTimeBattles ?? m.weeklyBattles
                     )}</span>`
                  : ""
              }
            </div>
          </div>

          <div class="card-ranked">
            <div class="card-rank-box">
              <div class="card-rank-info">
                <span class="card-stat-label">Ранг (сезон)</span>
                <span class="rank-name">${typeof seasonTier === "number" ? formatRankedTier(seasonTier) : "—"}</span>
                ${seasonLines.map((l) => `<span class="card-stat-sub">${l}</span>`).join("")}
              </div>
              ${typeof seasonTier === "number" ? renderRankIcon(seasonTier) : ""}
            </div>

            <div class="card-rank-box">
              <div class="card-rank-info">
                <span class="card-stat-label">Рекорд ранга</span>
                <span class="rank-name">${typeof peakTier === "number" ? formatRankedTier(peakTier) : "—"}</span>
                ${typeof m.rankedPeakElo === "number" ? `<span class="card-stat-sub">${formatElo(m.rankedPeakElo, Boolean(m.rankedEloExact))}</span>` : ""}
              </div>
              ${typeof peakTier === "number" ? renderRankIcon(peakTier) : ""}
            </div>
          </div>

          <div class="card-meta-foot">
            <span>Бои за неделю: <strong style="color:var(--text)">${fmtNumber(battles)}</strong></span>
            <span>${dailyBattles > 0 ? `+${dailyBattles} сегодня` : "0 сегодня"}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderMembers() {
  const members = getFilteredSortedMembers();
  renderMembersCountHint(members.length);
  renderMembersTable(members);
  renderMembersCards(members);
}

function renderWeeklyLeaders() {
  const members = [...(state.data?.members || [])];
  const listEl = document.getElementById("weeklyList");
  const subEl = document.getElementById("weeklySub");
  const mode = state.weeklyMode;

  if (mode === "battles") {
    subEl.textContent = "По количеству боёв за текущую неделю";
    members.sort(
      (a, b) =>
        (Number(b.weeklyBattles) || 0) - (Number(a.weeklyBattles) || 0) ||
        (Number(b.weeklyGain) || 0) - (Number(a.weeklyGain) || 0)
    );
  } else if (mode === "winrate") {
    subEl.textContent = "По винрейту за текущую неделю";
    members.sort(
      (a, b) =>
        (getWeeklyWinrate(b) ?? -1) - (getWeeklyWinrate(a) ?? -1) ||
        (Number(b.weeklyBattles) || 0) - (Number(a.weeklyBattles) || 0)
    );
  } else {
    subEl.textContent = "По приросту кубков за текущую неделю";
    members.sort(
      (a, b) =>
        (Number(b.weeklyGain) || 0) - (Number(a.weeklyGain) || 0) ||
        (Number(b.weeklyBattles) || 0) - (Number(a.weeklyBattles) || 0)
    );
  }

  if (members.length === 0) {
    listEl.innerHTML = `<li class="empty">Пока нет данных</li>`;
    return;
  }

  listEl.innerHTML = members
    .slice(0, 10)
    .map((m, idx) => {
      const rank = idx + 1;
      const weeklyBattles = Number(m.weeklyBattles) || 0;
      const weeklyWins = Number(m.weeklyWins) || 0;
      const weeklyWr = getWeeklyWinrate(m);
      const wrTag =
        weeklyWr !== null ? `<span class="${wrClass(weeklyWr)}">WR ${weeklyWr}%</span>` : "—";

      let mainHtml;
      if (mode === "battles") {
        mainHtml = `<strong>${fmtNumber(weeklyBattles)} ${pluralBattles(weeklyBattles)}</strong>
          <span class="sub-val">${wrTag}${weeklyBattles > 0 ? ` · ${formatWLHtml(weeklyWins, weeklyBattles)}` : ""}</span>`;
      } else if (mode === "winrate") {
        mainHtml = `<strong class="${wrClass(weeklyWr)}">${weeklyWr === null ? "—" : `${weeklyWr}%`}</strong>
          <span class="sub-val">${weeklyBattles > 0 ? formatWLHtml(weeklyWins, weeklyBattles) : "—"}</span>`;
      } else {
        mainHtml = `<strong class="${deltaClass(m.weeklyGain)}"><span class="with-trophy">${trophyIcon()}${fmtSigned(m.weeklyGain)}</span></strong>
          <span class="sub-val">${wrTag}${weeklyBattles > 0 ? ` · ${formatWLHtml(weeklyWins, weeklyBattles)}` : ""}</span>`;
      }

      return `
        <li class="leader-row ${rank === 1 ? "is-first" : ""}">
          <span class="leader-rank">${rank}</span>
          <div class="player">
            ${renderAvatar(m)}
            <div style="min-width:0">
              <div class="player-name">${escapeHtml(m.name)}</div>
              <div class="player-tag"><span class="with-trophy">${trophyIcon("sm")}${fmtNumber(m.trophies)}</span></div>
            </div>
          </div>
          <div class="leader-metric">${mainHtml}</div>
        </li>
      `;
    })
    .join("");
}

function renderAllTimeLeaders() {
  const members = [...(state.data?.members || [])];
  const champEl = document.getElementById("allTimeChampion");
  const listEl = document.getElementById("allTimeList");

  members.sort(
    (a, b) =>
      getAllTimeGain(b) - getAllTimeGain(a) ||
      getAllTimeBattles(b) - getAllTimeBattles(a)
  );

  if (members.length === 0) {
    champEl.classList.add("hidden");
    listEl.innerHTML = `<li class="empty">Пока нет данных</li>`;
    return;
  }

  const top1 = members[0];
  const top1Gain = getAllTimeGain(top1);
  const top1Battles = getAllTimeBattles(top1);
  const top1Wins = Number(top1.allTimeWins ?? top1.weeklyWins) || 0;
  const top1Wr = getAllTimeWinrate(top1);
  const top1Since = formatShortDate(top1.joinedAt);

  champEl.classList.remove("hidden");
  champEl.innerHTML = `
    <div class="player">
      ${renderAvatar(top1)}
      <div style="min-width:0">
        <div class="champion-label">Больше всего за всё время</div>
        <div class="champion-name">${escapeHtml(top1.name)}</div>
      </div>
    </div>
    <div class="champion-score">
      <strong class="${deltaClass(top1Gain)}"><span class="with-trophy">${trophyIcon()}${fmtSigned(top1Gain)}</span></strong>
      <span class="muted small">${
        top1Wr !== null ? `<span class="${wrClass(top1Wr)}" style="font-weight:700">WR ${top1Wr}%</span> · ` : ""
      }${formatWLHtml(top1Wins, top1Battles)}${top1Since ? ` · с ${top1Since}` : ""}</span>
    </div>
  `;

  listEl.innerHTML = members
    .slice(0, 10)
    .map((m, idx) => {
      const rank = idx + 1;
      const gain = getAllTimeGain(m);
      const battles = getAllTimeBattles(m);
      const wins = Number(m.allTimeWins ?? m.weeklyWins) || 0;
      const allTimeWr = getAllTimeWinrate(m);
      const since = formatShortDate(m.joinedAt);

      return `
        <li class="leader-row ${rank === 1 ? "is-first" : ""}">
          <span class="leader-rank">${rank}</span>
          <div class="player">
            ${renderAvatar(m)}
            <div style="min-width:0">
              <div class="player-name">${escapeHtml(m.name)}</div>
              <div class="player-tag"><span class="with-trophy">${since ? `с ${since} · ` : ""}${trophyIcon("sm")}${fmtNumber(m.trophies)}</span></div>
            </div>
          </div>
          <div class="leader-metric">
            <strong class="${deltaClass(gain)}"><span class="with-trophy">${trophyIcon()}${fmtSigned(gain)}</span></strong>
            <span class="sub-val">${
              allTimeWr !== null ? `<span class="${wrClass(allTimeWr)}" style="font-weight:700">WR ${allTimeWr}%</span> · ` : ""
            }${formatWLHtml(wins, battles)}</span>
          </div>
        </li>
      `;
    })
    .join("");
}

/* Export helpers */
function getExportFilename(ext) {
  const clubName = (state.data?.club?.name || "brawl-club")
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  const datePart = state.data?.dayKey || new Date().toISOString().slice(0, 10);
  return `${clubName || "brawl-club"}-${datePart}.${ext}`;
}

function getExportRows() {
  return getFilteredSortedMembers().map((m, idx) => {
    const dailyBattles = Number(m.dailyBattles) || 0;
    const dailyWins = Number(m.dailyWins) || 0;
    const dailyLosses = Math.max(0, dailyBattles - dailyWins);
    const wr = getDailyWinrate(m);
    const weeklyWr = getWeeklyWinrate(m);
    const weeklyBattles = Number(m.weeklyBattles) || 0;
    const weeklyWins = Number(m.weeklyWins) || 0;
    const weeklyLosses = Math.max(0, weeklyBattles - weeklyWins);
    const allTimeBattles = getAllTimeBattles(m);
    const allTimeWins = Number(m.allTimeWins ?? m.weeklyWins) || 0;
    const allTimeLosses = Math.max(0, allTimeBattles - allTimeWins);
    const allTimeWr = getAllTimeWinrate(m);
    const seasonTier = m.rankedSeasonTier ?? m.rankedTier;
    const rBattles = Number(m.rankedDailyBattles) || 0;
    const rWins = Number(m.rankedDailyWins) || 0;
    const rLosses = Math.max(0, rBattles - rWins);
    const delta = m.rankedDailyDelta;

    return {
      rank: idx + 1,
      name: m.name || "",
      tag: m.tag || "",
      role: ROLE_LABELS[m.role] || "Участник",
      trophies: Number(m.trophies) || 0,
      dailyGain: Number(m.dailyGain) || 0,
      dailyWins,
      dailyLosses,
      dailyWinrate: wr === null ? "—" : `${wr}%`,
      weeklyGain: Number(m.weeklyGain) || 0,
      weeklyWins,
      weeklyLosses,
      weeklyWinrate: weeklyWr === null ? "—" : `${weeklyWr}%`,
      allTimeGain: getAllTimeGain(m),
      allTimeWins,
      allTimeLosses,
      allTimeWinrate: allTimeWr === null ? "—" : `${allTimeWr}%`,
      rankedSeason: typeof seasonTier === "number" ? formatRankedTier(seasonTier) : "—",
      rankedSeasonElo: typeof m.rankedSeasonElo === "number" ? m.rankedSeasonElo : "—",
      rankedEloDelta:
        typeof m.rankedDailyEloDelta === "number" ? m.rankedDailyEloDelta : 0,
      rankedDelta:
        typeof delta === "number" && delta !== 0
          ? `${delta > 0 ? "+" : ""}${delta} ${pluralRanks(delta)}`
          : "0",
      rankedRecord: rBattles > 0 ? `${rWins} поб. / ${rLosses} пор.` : "—",
      rankedPeak: typeof m.rankedPeakTier === "number" ? formatRankedTier(m.rankedPeakTier) : "—",
      rankedPeakElo: typeof m.rankedPeakElo === "number" ? m.rankedPeakElo : "—",
      weeklyBattles,
    };
  });
}

const EXPORT_COLUMNS = [
  ["rank", "#"],
  ["name", "Игрок"],
  ["tag", "Тег"],
  ["role", "Роль"],
  ["trophies", "Кубки"],
  ["dailyGain", "За день"],
  ["dailyWins", "Победы (день)"],
  ["dailyLosses", "Поражения (день)"],
  ["dailyWinrate", "Винрейт / д."],
  ["weeklyGain", "За неделю"],
  ["weeklyWins", "Победы (нед.)"],
  ["weeklyLosses", "Поражения (нед.)"],
  ["weeklyWinrate", "Винрейт / нед."],
  ["allTimeGain", "За всё время"],
  ["allTimeWins", "Победы (всё время)"],
  ["allTimeLosses", "Поражения (всё время)"],
  ["allTimeWinrate", "Винрейт (всё время)"],
  ["rankedSeason", "Ранг (сезон)"],
  ["rankedSeasonElo", "Elo (сезон)"],
  ["rankedEloDelta", "Elo за день"],
  ["rankedDelta", "Смена ранга / д."],
  ["rankedRecord", "Ранговые бои / д."],
  ["rankedPeak", "Рекорд ранга"],
  ["rankedPeakElo", "Рекорд Elo"],
  ["weeklyBattles", "Бои / нед."],
];

function triggerDownload(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const str = String(value ?? "");
  if (/[;"\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function exportAsCsv() {
  const rows = getExportRows();
  const lines = [
    EXPORT_COLUMNS.map(([, label]) => csvCell(label)).join(";"),
    ...rows.map((r) => EXPORT_COLUMNS.map(([key]) => csvCell(r[key])).join(";")),
  ];
  triggerDownload(
    `\uFEFF${lines.join("\r\n")}`,
    "text/csv;charset=utf-8",
    getExportFilename("csv")
  );
}

function exportAsExcelHtml() {
  const rows = getExportRows();
  const clubTitle = escapeHtml(state.data?.club?.name || "Клуб Brawl Stars");
  const clubTag = escapeHtml(state.data?.club?.tag || "");
  const updated = escapeHtml(formatUpdatedAt(state.data?.updatedAt));

  const signedColor = (n) => (n > 0 ? "#15803d" : n < 0 ? "#b91c1c" : "#64748b");
  const signedText = (n) => (n > 0 ? `+${n}` : `${n}`);

  const headerCells = EXPORT_COLUMNS.map(
    ([, label]) =>
      `<th style="background:#1e2430;color:#ffffff;font-weight:700;padding:8px 10px;border:1px solid #cbd5e1;white-space:nowrap;">${escapeHtml(
        label
      )}</th>`
  ).join("");

  const bodyRows = rows
    .map((r, i) => {
      const bg = i % 2 === 1 ? "#f8fafc" : "#ffffff";
      const cells = EXPORT_COLUMNS.map(([key]) => {
        const val = r[key];
        let style = `padding:6px 10px;border:1px solid #cbd5e1;background:${bg};`;
        let text = escapeHtml(val);

        if (key === "rank") {
          style += "text-align:center;";
        } else if (key === "trophies" || key === "weeklyBattles") {
          style += "text-align:right;font-weight:600;";
        } else if (key === "dailyGain" || key === "weeklyGain" || key === "allTimeGain") {
          style += `text-align:right;font-weight:600;color:${signedColor(Number(val) || 0)};`;
          text = escapeHtml(signedText(Number(val) || 0));
        } else if (
          key === "dailyWins" ||
          key === "dailyLosses" ||
          key === "dailyWinrate" ||
          key === "weeklyWins" ||
          key === "weeklyLosses" ||
          key === "weeklyWinrate" ||
          key === "allTimeWins" ||
          key === "allTimeLosses" ||
          key === "allTimeWinrate"
        ) {
          style += "text-align:right;";
        }

        return `<td style="${style}">${text}</td>`;
      }).join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" lang="ru">
<head>
  <meta charset="UTF-8" />
  <title>${clubTitle}</title>
</head>
<body style="font-family:Arial,sans-serif;font-size:12px;">
  <table>
    <tr>
      <td colspan="${EXPORT_COLUMNS.length}" style="font-size:16px;font-weight:700;padding:8px 4px;">
        ${clubTitle} (${clubTag}) — ${updated}
      </td>
    </tr>
    <tr>${headerCells}</tr>
    ${bodyRows}
  </table>
</body>
</html>`;

  triggerDownload(
    `\uFEFF${html}`,
    "application/vnd.ms-excel;charset=utf-8",
    getExportFilename("xls")
  );
}

function exportAsJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    club: state.data?.club || null,
    summary: state.data?.summary || null,
    members: getExportRows(),
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8",
    getExportFilename("json")
  );
}

function handleExport(format) {
  if (!state.data) return;
  if (format === "xls") exportAsExcelHtml();
  else if (format === "json") exportAsJson();
  else exportAsCsv();

  const menu = document.getElementById("exportMenu");
  if (menu) menu.removeAttribute("open");
}

function updateSortUI() {
  document.querySelectorAll(".sort-btn").forEach((btn) => {
    const active = btn.dataset.sort === state.sortKey;
    btn.classList.toggle("active", active);
    const arrow = btn.querySelector(".sort-arrow");
    if (arrow) {
      arrow.textContent = active ? (state.sortDir === "desc" ? "↓" : "↑") : "";
    }
  });

  const select = document.getElementById("mobileSortSelect");
  if (select) {
    const targetVal = `${state.sortKey}:${state.sortDir}`;
    if ([...select.options].some((o) => o.value === targetVal)) {
      select.value = targetVal;
    } else {
      const sameKey = [...select.options].find((o) =>
        o.value.startsWith(`${state.sortKey}:`)
      );
      if (sameKey) select.value = sameKey.value;
    }
  }
}

function bindNavigation() {
  const navLinks = [...document.querySelectorAll(".nav-link")];
  const sections = navLinks
    .map((l) => document.getElementById(l.dataset.target))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length === 0) return;
        const activeId = visible[0].target.id;
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.dataset.target === activeId);
        });
      },
      { rootMargin: "-70px 0px -60% 0px", threshold: 0.05 }
    );
    sections.forEach((s) => observer.observe(s));
  }

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.forEach((l) => l.classList.toggle("active", l === link));
    });
  });

  const topBtn = document.getElementById("backToTopBtn");
  window.addEventListener(
    "scroll",
    () => {
      topBtn.classList.toggle("hidden", window.scrollY < 320);
    },
    { passive: true }
  );
  topBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function bindEvents() {
  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderMembers();
  });

  document.querySelectorAll(".sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      } else {
        state.sortKey = key;
        state.sortDir = key === "name" ? "asc" : "desc";
      }
      updateSortUI();
      renderMembers();
    });
  });

  document.getElementById("mobileSortSelect").addEventListener("change", (e) => {
    const [key, dir] = e.target.value.split(":");
    state.sortKey = key;
    state.sortDir = dir || "desc";
    updateSortUI();
    renderMembers();
  });

  document.querySelectorAll(".export-option").forEach((btn) => {
    btn.addEventListener("click", () => handleExport(btn.dataset.format));
  });

  document.getElementById("quickExportCsv").addEventListener("click", () => {
    handleExport("csv");
  });

  document.addEventListener("click", (e) => {
    const menu = document.getElementById("exportMenu");
    if (menu && menu.hasAttribute("open") && !menu.contains(e.target)) {
      menu.removeAttribute("open");
    }
  });

  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.weeklyMode = btn.dataset.mode;
      document.querySelectorAll(".tab").forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", String(isActive));
      });
      renderWeeklyLeaders();
    });
  });

  document.getElementById("copyTagBtn").addEventListener("click", async () => {
    const tag = state.data?.club?.tag;
    if (!tag) return;
    const tagEl = document.getElementById("clubTag");
    try {
      await navigator.clipboard.writeText(tag);
      tagEl.textContent = "Скопировано";
      setTimeout(() => {
        tagEl.textContent = tag;
      }, 1200);
    } catch {
      // Clipboard API may be unavailable on insecure origins
    }
  });

  bindNavigation();
}

async function init() {
  bindEvents();
  try {
    const res = await fetch(`./data.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.data = data;
    renderHeaderAndSummary(data);
    renderMembers();
    renderWeeklyLeaders();
    renderAllTimeLeaders();
  } catch (err) {
    const banner = document.getElementById("errorBanner");
    banner.textContent = `Не удалось загрузить data.json (${err.message}).`;
    banner.classList.remove("hidden");
  }
}

init();
