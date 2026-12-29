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

function formatElo(elo, exact) {
  if (typeof elo !== "number" || !Number.isFinite(elo)) return "";
  return `${exact ? "" : "~"}${fmtNumber(elo)} Elo`;
}

function brawlifyClubUrl(tag) {
  const clean = String(tag || "").replace(/^#/, "").toUpperCase();
  return clean ? `https://brawlify.com/club/${encodeURIComponent(clean)}/members` : "";
}

function brawlifyProfileUrl(tag) {
  const clean = String(tag || "").replace(/^#/, "").toUpperCase();
  return clean ? `https://brawlify.com/player/${encodeURIComponent(clean)}` : "";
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
  toast("Файл сформирован");
}

/* ---------- storage, settings ---------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("snapgs:" + key); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem("snapgs:" + key, JSON.stringify(value)); return true; } catch { return false; } },
  del(key) { try { localStorage.removeItem("snapgs:" + key); } catch {} },
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const PAGES = ["home", "members", "stats", "news", "settings"];

const ICONS = {
  home: "M12 3 2 12h3v8h5v-6h4v6h5v-8h3z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 3-7 7-7s7 3 7 7zm15 0c0-3-1-5-2-6 4-1 7 2 7 6z",
  chart: "M4 10h4v10H4zm6-6h4v16h-4zm6 9h4v7h-4z",
  news: "M3 9v6h3l2 6h3l-2-6h1l8 4V5l-8 4zm17 0v6a3 3 0 0 0 0-6z",
  gear: "M10 2h4l.5 3 2 1 2.5-2 3 3-2 2.500 1 2 3 .5v4l-3 .5-1 2 2 2.500-3 3-2.500-2-2 1-.500 3h-4l-.500-3-2-1-2.500 2-3-3 2-2.500-1-2-3-.500v-4l3-.500 1-2-2-2.500 3-3 2.500 2 2-1zm2 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  discord: "M19 5.500A17 17 0 0 0 15 4l-.500 1a15 15 0 0 0-5 0L9 4a17 17 0 0 0-4 1.500C2.500 9 2 13 2.300 17a17 17 0 0 0 5 2.500l1-1.700-1.600-.800.400-.300a12 12 0 0 0 9.800 0l.400.300-1.600.800 1 1.700a17 17 0 0 0 5-2.500c.400-4.500-.600-8.400-2.700-11.500zM9 14.500c-1 0-1.700-.900-1.700-2S8 10.500 9 10.500s1.700.9 1.700 2-.700 2-1.700 2zm6 0c-1 0-1.700-.900-1.700-2s.700-2 1.700-2 1.700.9 1.700 2-.700 2-1.700 2z",
};

const MODE_LABELS = {
  ranked: "Ранговый бой", gemGrab: "Захват кристаллов", brawlBall: "Броулбол", heist: "Ограбление",
  bounty: "Награда за поимку", siege: "Осада", hotZone: "Горячая зона", knockout: "Нокаут",
  soloShowdown: "Одиночное столкновение", duoShowdown: "Парное столкновение", trioShowdown: "Тройное столкновение",
  duels: "Дуэли", wipeout: "Уничтожение", brawlHockey: "Броулхоккей", basketBrawl: "Баскетброл",
  volleyBrawl: "Волейбол", payload: "Груз", unknown: "Другой режим",
};

const state = {
  data: null, config: {},
  sortKey: "trophies", sortDir: "desc", search: "",
  listSort: "trophies", listPage: 1, weekly: "gain",
  selected: null, tab: "profile", editing: false,
};

const settings = () => ({ pageSize: 10, accent: "blue", discord: "", ...store.get("settings", {}) });
const cleanTag = (t) => String(t || "").replace(/^#/, "").toUpperCase();
const members = () => state.data?.members || [];
const byTag = (tag) => members().find((m) => cleanTag(m.tag) === cleanTag(tag));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "");

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function openDialog(html) {
  $("#dialogBody").innerHTML = html;
  if (!$("#dialog").open) $("#dialog").showModal();
}

/* ---------- small renderers ---------- */
const trophy = (text) => `<span class="trophies"><img src="assets/trophy.png" alt="кубки">${text}</span>`;

function avatar(m, size = "") {
  const initial = escapeHtml(Array.from((m.name || "?").trim())[0] || "?");
  const url = `https://cdn.brawlify.com/profile-icons/regular/${encodeURIComponent(m.iconId || 28000000)}.png`;
  return `<span class="avatar ${size}"><img src="${url}" alt="" data-initial="${initial}"></span>`;
}

const seasonTier = (m) => m.rankedSeasonTier ?? m.rankedTier;

function rankImg(tier) {
  return Number.isInteger(tier) && tier >= 1 && tier <= 22 ? `<img src="assets/ranks/${tier}.png" alt="">` : "";
}

function league(tier) {
  return `<span class="league" title="${formatRankedTier(tier)}">${rankImg(tier)}<span>${formatRankedTier(tier)}</span></span>`;
}

function battleDate(m) {
  const x = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/.exec(m.lastBattleTime || "");
  return x ? new Date(Date.UTC(x[1], x[2] - 1, x[3], x[4], x[5], x[6])) : null;
}

/* Brawl Stars API не сообщает «онлайн», поэтому показываем время последнего боя. */
function lastSeen(m) {
  const d = battleDate(m);
  if (!d) return { text: "нет боёв", fresh: false };
  const min = Math.max(0, Math.round((Date.now() - d) / 60000));
  if (min < 60) return { text: min < 2 ? "только что" : `${min} мин. назад`, fresh: true };
  if (min < 1440) return { text: `${Math.floor(min / 60)} ч. назад`, fresh: false };
  return { text: `${Math.floor(min / 1440)} д. назад`, fresh: false };
}

const roleHtml = (m) => `<span class="role ${escapeHtml(m.role)}">${ROLE_LABELS[m.role] || "Участник"}</span>`;

function matches(m) {
  const q = state.search.trim().toLowerCase();
  return !q || (m.name || "").toLowerCase().includes(q) || (m.tag || "").toLowerCase().includes(q);
}

/* ---------- home ---------- */
function homeMembers() {
  const t = (m) => Number(m.trophies) || 0;
  const sorters = {
    trophies: (a, b) => t(b) - t(a),
    activity: (a, b) => (battleDate(b) || 0) - (battleDate(a) || 0) || t(b) - t(a),
    role: (a, b) => (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99) || t(b) - t(a),
  };
  return members().filter(matches).sort(sorters[state.listSort]);
}

function renderList() {
  const list = homeMembers();
  const size = Number(settings().pageSize) || 10;
  const pages = Math.max(1, Math.ceil(list.length / size));
  state.listPage = Math.min(Math.max(1, state.listPage), pages);
  const start = (state.listPage - 1) * size;

  $("#playerList").innerHTML = list.slice(start, start + size).map((m, i) => {
    const seen = lastSeen(m);
    const selected = cleanTag(m.tag) === state.selected;
    return `<li><button type="button" class="row ${selected ? "selected" : ""}" data-player="${escapeHtml(cleanTag(m.tag))}" aria-pressed="${selected}">
      <span class="num">${start + i + 1}</span>${avatar(m)}
      <span class="who"><b>${escapeHtml(m.name)}${m.role === "president" ? " 👑" : ""}</b>${roleHtml(m)}</span>
      ${trophy(fmtNumber(m.trophies))}${league(seasonTier(m))}
      <span class="seen ${seen.fresh ? "fresh" : ""}">${seen.text}</span></button></li>`;
  }).join("") || `<li class="empty">Игроки не найдены</li>`;

  const btn = (label, page, extra = "") => `<button type="button" data-goto="${page}" ${extra}>${label}</button>`;
  $("#pager").innerHTML = pages < 2 ? "" :
    btn("‹", state.listPage - 1, `aria-label="Назад" ${state.listPage === 1 ? "disabled" : ""}`) +
    Array.from({ length: pages }, (_, i) => btn(i + 1, i + 1, i + 1 === state.listPage ? 'class="active"' : "")).join("") +
    btn("›", state.listPage + 1, `aria-label="Вперёд" ${state.listPage === pages ? "disabled" : ""}`);

  $$("#listSort button").forEach((b) => b.classList.toggle("active", b.dataset.listSort === state.listSort));
}

/* ---------- profile panel ---------- */
const tile = (label, value, note = "") => `<div class="tile"><b>${value}</b><small>${label}</small>${note ? `<small>${note}</small>` : ""}</div>`;
const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const percent = (wr) => (wr === null ? "—" : `${wr}%`);
const record = (w, b) => `${fmtNumber(w)} побед из ${fmtNumber(b)}`;
const signed = (n) => `<span class="${deltaClass(n)}">${fmtSigned(n)}</span>`;

function modeList(m) {
  return Object.entries(m.modeCounts || {}).sort((a, b) => b[1] - a[1]);
}

function aboutText(m) {
  return store.get("about:" + cleanTag(m.tag), null) ?? state.config.about?.[m.tag] ?? "";
}

function tabProfile(m) {
  const joined = m.joinedAt ? new Date(m.joinedAt).toLocaleDateString("ru-RU") : "—";
  const top = modeList(m).slice(0, 3);
  const about = aboutText(m);
  const streak = typeof m.winStreak === "number" ? m.winStreak : "—";
  return `
    <div class="cols">
      <div><h3>Основная информация</h3><dl class="facts">
        ${fact("Роль", roleHtml(m))}${fact("В трекере с", joined)}${fact("Последний бой", lastSeen(m).text)}
      </dl></div>
      <div><h3>Любимые режимы</h3>${top.length
        ? `<dl class="facts">${top.map(([k, n]) => fact(escapeHtml(MODE_LABELS[k] || k), n)).join("")}</dl>`
        : `<p class="hint">Появятся после следующего обновления данных.</p>`}</div>
    </div>
    <div><h3>Статистика игрока</h3><div class="tiles">
      ${tile("Кубков", fmtNumber(m.trophies))}
      ${tile("Лига сезона", formatRankedTier(seasonTier(m)))}
      ${tile("Побед", percent(getAllTimeWinrate(m)))}
      ${tile("Боёв сегодня", fmtNumber(m.dailyBattles))}
      ${tile("Кубки за неделю", signed(m.weeklyGain))}
      ${tile("Серия побед 🔥", streak)}
    </div></div>
    <div class="about">
      <header><span>О себе</span>${state.editing ? "" : `<button type="button" data-action="edit-about" aria-label="Редактировать" title="Редактировать">✏️</button>`}</header>
      ${state.editing
        ? `<textarea id="aboutInput" maxlength="300">${escapeHtml(about)}</textarea>
           <div class="tools"><button type="button" class="button primary" data-action="save-about">Сохранить</button>
           <button type="button" class="button" data-action="cancel-about">Отмена</button></div>
           <p class="hint">Текст увидите только вы, в этом браузере.</p>`
        : `<div>${about ? escapeHtml(about) : '<span class="muted">Пока ничего не написано.</span>'}</div>`}
    </div>`;
}

function tabStats(m) {
  return `
    <div><h3>Винрейт</h3><div class="tiles">
      ${tile("Сегодня", percent(getDailyWinrate(m)), record(m.dailyWins, m.dailyBattles))}
      ${tile("За неделю", percent(getWeeklyWinrate(m)), record(m.weeklyWins, m.weeklyBattles))}
      ${tile("За всё время", percent(getAllTimeWinrate(m)), record(m.allTimeWins, m.allTimeBattles))}
    </div></div>
    <div><h3>Ранговый режим</h3><div class="tiles">
      ${tile("Лига сезона", formatRankedTier(seasonTier(m)), formatElo(m.rankedSeasonElo, m.rankedEloExact))}
      ${tile("Рекорд лиги", formatRankedTier(m.rankedPeakTier), formatElo(m.rankedPeakElo, m.rankedEloExact))}
      ${tile("Elo за день", signed(m.rankedDailyEloDelta))}
      ${tile("Винрейт сезона", percent(calcWinrate(m.rankedSeasonWins, m.rankedSeasonBattles)), record(m.rankedSeasonWins, m.rankedSeasonBattles))}
    </div></div>
    <div><h3>Кубки</h3><dl class="facts">
      ${fact("При первом появлении в трекере", fmtNumber(m.initialTrophies))}${fact("Сейчас", fmtNumber(m.trophies))}${fact("Прирост", signed(getAllTimeGain(m)))}
    </dl></div>`;
}

function tabActivity(m) {
  const row = (label, gain, battles, wins) => `<div class="tile"><b>${signed(gain)}</b><small>${label}</small><small>${fmtNumber(battles)} ${pluralBattles(battles)} · ${record(wins, battles)}</small></div>`;
  const d = battleDate(m);
  return `
    <div><h3>Прирост и бои</h3><div class="tiles">
      ${row("Сегодня", m.dailyGain, m.dailyBattles, m.dailyWins)}
      ${row("Неделя", m.weeklyGain, m.weeklyBattles, m.weeklyWins)}
      ${row("Всё время", getAllTimeGain(m), getAllTimeBattles(m), m.allTimeWins)}
    </div></div>
    <dl class="facts">${fact("Последний бой", d ? d.toLocaleString("ru-RU") : "нет данных")}${fact("Данные обновлены", formatUpdatedAt(state.data.updatedAt).replace("Обновлено ", ""))}</dl>`;
}

function tabModes(m) {
  const list = modeList(m);
  if (!list.length) return `<p class="empty">Режимы начнут считаться после следующего запуска обновления в GitHub Actions.</p>`;
  const total = list.reduce((s, [, n]) => s + n, 0);
  return `<div class="facts">${list.map(([k, n]) => {
    const p = Math.round((n / total) * 100);
    return `<div style="display:block">${escapeHtml(MODE_LABELS[k] || k)} <span class="muted">· ${n} (${p}%)</span><div class="bar"><i style="width:${p}%"></i></div></div>`;
  }).join("")}</div>`;
}

function renderProfile() {
  const box = $("#profile");
  const m = byTag(state.selected);
  if (!m) { box.innerHTML = `<p class="empty">Выберите игрока</p>`; return; }
  const seen = lastSeen(m);
  const tabs = [["profile", "Профиль", tabProfile], ["stats", "Статистика", tabStats], ["activity", "Активность", tabActivity], ["modes", "Режимы", tabModes]];
  const url = brawlifyProfileUrl(m.tag);
  box.innerHTML = `
    <button type="button" class="close-profile" data-action="close-profile" aria-label="Закрыть">×</button>
    <div class="hero">
      <span class="status ${seen.fresh ? "pos" : ""}">${seen.fresh ? "● Играл недавно" : "Бой: " + seen.text}</span>
      ${avatar(m, "lg")}
      <div style="min-width:0">
        <h2>${escapeHtml(m.name)}${m.role === "president" ? " 👑" : ""}</h2>
        <button type="button" class="chip" data-copy="${escapeHtml(m.tag)}" title="Скопировать тег">${escapeHtml(m.tag)} ⧉</button>
        ${url ? `<a class="chip" href="${url}" target="_blank" rel="noopener noreferrer">Brawlify ↗</a>` : ""}
        <div class="hero-line">${trophy(fmtNumber(m.trophies))}${league(seasonTier(m))}</div>
      </div>
    </div>
    <div class="segmented tabs">${tabs.map(([id, label]) => `<button type="button" data-tab="${id}" class="${state.tab === id ? "active" : ""}">${label}</button>`).join("")}</div>
    <div class="profile-body">${tabs.find(([id]) => id === state.tab)[2](m)}</div>`;
}

function selectPlayer(tag, open = true) {
  state.selected = cleanTag(tag);
  state.editing = false;
  renderList();
  renderProfile();
  if (open) $("#profile").classList.add("open");
}

/* ---------- members table ---------- */
const COLUMNS = [
  ["name", "Игрок"], [null, "Роль"], ["trophies", "Кубки"], ["dailyGain", "За день"], ["dailyWinrate", "Винрейт / д."],
  ["weeklyGain", "За неделю"], ["weeklyWinrate", "Винрейт / нед."], ["allTimeGain", "За всё время"],
  ["rankedSeasonTier", "Ранг (сезон)"], ["rankedPeakTier", "Рекорд ранга"], ["weeklyBattles", "Бои / нед."],
];

function getFilteredSortedMembers() {
  const value = {
    name: (m) => m.name || "",
    dailyWinrate: (m) => getDailyWinrate(m) ?? -1,
    weeklyWinrate: (m) => getWeeklyWinrate(m) ?? -1,
    allTimeGain: getAllTimeGain,
    rankedSeasonTier: (m) => m.rankedSeasonElo ?? (seasonTier(m) ?? -1) * 100,
    rankedPeakTier: (m) => m.rankedPeakElo ?? (m.rankedPeakTier ?? -1) * 100,
  }[state.sortKey] || ((m) => Number(m[state.sortKey]) || 0);
  const dir = state.sortDir === "asc" ? 1 : -1;
  return members().filter(matches).sort((a, b) => {
    const x = value(a), y = value(b);
    return (typeof x === "string" ? x.localeCompare(y, "ru") : x - y) * dir;
  });
}

function renderTable() {
  $("#tableHead").innerHTML = `<tr><th>#</th>${COLUMNS.map(([key, label]) => key
    ? `<th><button type="button" data-sort="${key}" class="${state.sortKey === key ? "active" : ""}">${label} ${state.sortKey === key ? (state.sortDir === "desc" ? "↓" : "↑") : ""}</button></th>`
    : `<th>${label}</th>`).join("")}</tr>`;
  $("#tableBody").innerHTML = getFilteredSortedMembers().map((m, i) => `
    <tr data-row="${escapeHtml(cleanTag(m.tag))}">
      <td>${i + 1}</td>
      <td><button type="button">${escapeHtml(m.name)}</button></td>
      <td>${roleHtml(m)}</td>
      <td>${fmtNumber(m.trophies)}</td>
      <td>${signed(m.dailyGain)}</td><td>${percent(getDailyWinrate(m))}</td>
      <td>${signed(m.weeklyGain)}</td><td>${percent(getWeeklyWinrate(m))}</td>
      <td>${signed(getAllTimeGain(m))}</td>
      <td>${formatRankedTier(seasonTier(m))}</td><td>${formatRankedTier(m.rankedPeakTier)}</td>
      <td>${fmtNumber(m.weeklyBattles)}</td>
    </tr>`).join("") || `<tr><td colspan="12" class="empty">Игроки не найдены</td></tr>`;
}

/* ---------- stats, news ---------- */
function leaderRow(m, i, main, sub) {
  return `<li><button type="button" class="row" data-open="${escapeHtml(cleanTag(m.tag))}">
    <span class="num">${i + 1}</span>${avatar(m)}
    <span class="who"><b>${escapeHtml(m.name)}</b>${roleHtml(m)}</span>
    <span class="metric">${main}<small>${sub}</small></span></button></li>`;
}

function renderStats() {
  const s = state.data.summary || {};
  $("#clubStats").innerHTML = [
    tile("Кубки клуба", fmtNumber(s.totalTrophies)),
    tile("Прирост за день", signed(s.totalDailyGain)),
    tile("Прирост за неделю", signed(s.totalWeeklyGain)),
    tile("Прирост за всё время", signed(s.totalAllTimeGain)),
    tile("Боёв за неделю", fmtNumber(s.totalWeeklyBattles)),
    tile("Играли в день обновления", fmtNumber(members().filter((m) => m.dailyBattles > 0).length)),
  ].join("");

  const n = (v) => Number(v) || 0;
  const sorter = {
    gain: (a, b) => n(b.weeklyGain) - n(a.weeklyGain) || n(b.weeklyBattles) - n(a.weeklyBattles),
    battles: (a, b) => n(b.weeklyBattles) - n(a.weeklyBattles),
    winrate: (a, b) => (getWeeklyWinrate(b) ?? -1) - (getWeeklyWinrate(a) ?? -1) || n(b.weeklyBattles) - n(a.weeklyBattles),
  }[state.weekly];
  $("#weeklyList").innerHTML = [...members()].sort(sorter).slice(0, 10).map((m, i) => leaderRow(m, i,
    state.weekly === "gain" ? signed(m.weeklyGain) : state.weekly === "battles" ? `${fmtNumber(m.weeklyBattles)} ${pluralBattles(m.weeklyBattles)}` : percent(getWeeklyWinrate(m)),
    record(m.weeklyWins, m.weeklyBattles))).join("");
  $("#allTimeList").innerHTML = [...members()]
    .sort((a, b) => getAllTimeGain(b) - getAllTimeGain(a) || getAllTimeBattles(b) - getAllTimeBattles(a))
    .slice(0, 10).map((m, i) => leaderRow(m, i, signed(getAllTimeGain(m)), record(m.allTimeWins, m.allTimeBattles))).join("");
  $$("#weeklyTabs button").forEach((b) => b.classList.toggle("active", b.dataset.weekly === state.weekly));
}

function renderNews() {
  const generated = (Array.isArray(state.data.news) ? state.data.news : []).map((n) => `
    <article class="news-card news-${escapeHtml(n.type || "update")}">
      <small>${escapeHtml(n.date || "")} · ${escapeHtml(n.author || "SnapGs AI")}</small>
      <h3>${escapeHtml(n.title || "Новость клуба")}</h3>
      <p>${escapeHtml(n.text || "")}</p>
    </article>`);
  const manual = (Array.isArray(state.config.news) ? state.config.news : []).map((n) => `
    <article class="news-card news-manual">
      <small>${escapeHtml(n.date || "")} · Новости клуба</small>
      <h3>${escapeHtml(n.title || "")}</h3>
      <p>${escapeHtml(n.text || "")}</p>
    </article>`);
  $("#newsList").innerHTML = generated.join("") + manual.join("") ||
    `<p class="empty">Новостей пока нет. SnapGs AI сообщит о новых достижениях! 🔥</p>`;
}

/* ---------- header, user, routing ---------- */
function renderHeader() {
  const club = state.data.club || {};
  const name = club.name || "Клуб";
  document.title = `${name} — клуб Brawl Stars`;
  $$("[data-club-name]").forEach((el) => (el.textContent = name));
  $("#copyTag").textContent = club.tag || "#—";
  $("#clubLink").href = brawlifyClubUrl(club.tag) || "https://brawlify.com";
  $("#kpiTrophies").textContent = fmtNumber(state.data.summary?.totalTrophies ?? club.trophies);
  $("#kpiMembers").textContent = `${club.memberCount ?? members().length} / 30`;
  const tiers = members().map(seasonTier).filter(Number.isInteger);
  const avg = tiers.length ? Math.round(tiers.reduce((a, b) => a + b, 0) / tiers.length) : null;
  $("#kpiLeague").textContent = formatRankedTier(avg);
  $("#kpiLeagueIcon").innerHTML = rankImg(avg).replace("<img", '<img style="width:34px;height:34px"');
  $("#footer").textContent = `${formatUpdatedAt(state.data.updatedAt)} · вход от ${fmtNumber(club.requiredTrophies)} кубков`;
}

function renderMe() {
  const me = byTag(store.get("me", ""));
  $("#meName").textContent = me ? me.name : "Кто вы?";
  $("#meAvatar").outerHTML = me ? avatar(me, "sm").replace('class="', 'id="meAvatar" class="') : '<span id="meAvatar" class="avatar sm">?</span>';
}

function chooseMe() {
  openDialog(`<h2>Выберите свой ник</h2><p class="muted">Это не вход в аккаунт: выбор хранится только в вашем браузере.</p>
    <select id="meSelect">${[...members()].sort((a, b) => a.name.localeCompare(b.name, "ru"))
      .map((m) => `<option value="${escapeHtml(cleanTag(m.tag))}">${escapeHtml(m.name)}</option>`).join("")}</select>
    <button type="button" class="button primary" data-action="confirm-me">Это я</button>`);
}

function showPage(page, push = false) {
  const aliases = { weekly: "stats", "all-time": "stats" };
  page = aliases[page] || (PAGES.includes(page) ? page : "home");
  if (push) history.pushState(null, "", `?page=${page}`);
  $$(".page").forEach((el) => el.classList.toggle("active", el.dataset.page === page));
  $$(".menu a").forEach((a) => {
    const on = a.dataset.go === page;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  $("#profile").classList.remove("open");
  window.scrollTo(0, 0);
}
const currentPage = () => new URLSearchParams(location.search).get("page") || "home";

function applySettings() {
  const s = settings();
  document.body.dataset.accent = s.accent;
  $("#setPageSize").value = s.pageSize;
  $("#setAccent").value = s.accent;
}

function renderAll() {
  renderHeader();
  renderMe();
  if (!byTag(state.selected)) state.selected = cleanTag(homeMembers()[0]?.tag);
  renderList();
  renderProfile();
  renderTable();
  renderStats();
  renderNews();
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(`Скопировано: ${text}`); }
  catch { openDialog(`<h2>Скопируйте вручную</h2><p>${escapeHtml(text)}</p>`); }
}

const ACTIONS = {
  "slogan": () => { showPage("news", true); },
  "ranked": () => { if (!state.data) return; state.sortKey = "rankedSeasonTier"; state.sortDir = "desc"; renderTable(); showPage("members", true); },
"discord": () => {
    window.location.href = "https://discord.gg/VPAqVHqRd8";
},

  "choose-me": chooseMe,
  "confirm-me": () => { store.set("me", $("#meSelect").value); $("#dialog").close(); renderMe(); toast("Готово"); },
  "my-profile": () => {
    const me = byTag(store.get("me", ""));
    if (!me) return chooseMe();
    openPlayer(cleanTag(me.tag));
  },
  "forget-me": () => { store.del("me"); renderMe(); toast("Выбор сброшен"); },
  "close-profile": () => $("#profile").classList.remove("open"),
  "edit-about": () => { state.editing = true; renderProfile(); $("#aboutInput").focus(); },
  "cancel-about": () => { state.editing = false; renderProfile(); },
  "save-about": () => {
    const ok = store.set("about:" + state.selected, $("#aboutInput").value.trim());
    state.editing = false; renderProfile();
    toast(ok ? "Сохранено" : "Браузер не дал сохранить");
  },
  "save-settings": () => {
    const ok = store.set("settings", { pageSize: Number($("#setPageSize").value), accent: $("#setAccent").value });
    applySettings(); state.listPage = 1; if (state.data) renderList();
    toast(ok ? "Настройки сохранены" : "Браузер не дал сохранить");
  },
  "reset-settings": () => { store.del("settings"); applySettings(); state.listPage = 1; if (state.data) renderList(); toast("Настройки сброшены"); },
  "reload": async () => { if (await load()) toast("Данные загружены заново"); },
};

function openPlayer(tag) {
  state.search = ""; state.listSort = "trophies";
  $$("[data-search]").forEach((i) => (i.value = ""));
  const index = homeMembers().findIndex((m) => cleanTag(m.tag) === tag);
  state.listPage = Math.floor(Math.max(0, index) / (Number(settings().pageSize) || 10)) + 1;
  showPage("home", true);
  renderTable();
  selectPlayer(tag);
}

function bindEvents() {
  document.addEventListener("click", (e) => {
    $$("details[open]").forEach((d) => { if (!d.contains(e.target)) d.removeAttribute("open"); });
    const el = e.target.closest("[data-go],[data-action],[data-player],[data-open],[data-row],[data-goto],[data-list-sort],[data-sort],[data-tab],[data-weekly],[data-export],[data-copy],#copyTag");
    if (!el) return;
    const d = el.dataset;
    el.closest("details")?.removeAttribute("open");
    if (d.go) { e.preventDefault(); if ($("#dialog").open) $("#dialog").close(); showPage(d.go, true); }
    else if (d.action) ACTIONS[d.action]?.();
    else if (el.id === "copyTag") { if (state.data?.club?.tag) copy(state.data.club.tag); }
    else if (d.copy) copy(d.copy);
    else if (!state.data) return;
    else if (d.player) selectPlayer(d.player);
    else if (d.open || d.row) openPlayer(d.open || d.row);
    else if (d.goto) { state.listPage = Number(d.goto); renderList(); }
    else if (d.listSort) { state.listSort = d.listSort; state.listPage = 1; renderList(); }
    else if (d.sort) {
      if (state.sortKey === d.sort) state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      else { state.sortKey = d.sort; state.sortDir = d.sort === "name" ? "asc" : "desc"; }
      renderTable();
    }
    else if (d.tab) { state.tab = d.tab; state.editing = false; renderProfile(); }
    else if (d.weekly) { state.weekly = d.weekly; renderStats(); }
    else if (d.export) handleExport(d.export);
  });

  $$("[data-search]").forEach((input) => input.addEventListener("input", () => {
    state.search = input.value;
    state.listPage = 1;
    $$("[data-search]").forEach((i) => (i.value = input.value));
    if (state.data) { renderList(); renderTable(); }
  }));

  // сломанная аватарка заменяется первой буквой ника
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.dataset.initial) img.replaceWith(img.dataset.initial);
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    $("#profile").classList.remove("open");
    $$("details[open]").forEach((d) => d.removeAttribute("open"));
  });
  window.addEventListener("popstate", () => showPage(currentPage()));
}

async function getJson(path) {
  const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function load() {
  try {
    const [data, config, tracker] = await Promise.all([
      getJson("data.json"),
      getJson("config.json").catch(() => ({})),
      getJson("data/state.json").catch(() => ({})),
    ]);
    // время последнего боя уже есть в state.json — берём его, пока его нет в data.json
    (data.members || []).forEach((m) => { m.lastBattleTime ||= tracker.members?.[m.tag]?.lastBattleTime || ""; });
    state.data = data;
    state.config = config;
    $("#error").classList.add("hidden");
    $("#motto").textContent = config.motto || "";
    $("#slogan").textContent = config.slogan || "Вместе мы сильнее!";
    renderAll();
    return true;
  } catch (err) {
    $("#error").textContent = `Не удалось загрузить data.json (${err.message}). Откройте сайт через хостинг или локальный сервер, а не двойным щелчком по файлу.`;
    $("#error").classList.remove("hidden");
    return false;
  }
}

$$("[data-icon]").forEach((el) => (el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[el.dataset.icon]}"/></svg>`));
applySettings();
bindEvents();
showPage(currentPage());
load();
