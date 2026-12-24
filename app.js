const RANKS = ["Бронза","Серебро","Золото","Алмаз","Мифик","Легенда","Мастер"];
const ROLES = {president:"Глава",vicePresident:"Вице-глава",senior:"Ветеран",member:"Участник"};
const $ = (id) => document.getElementById(id);
const fmt = (n) => new Intl.NumberFormat("ru-RU").format(Number(n) || 0);
const signed = (n) => (n > 0 ? "+" : "") + fmt(n);
const cls = (n) => (n > 0 ? "up" : n < 0 ? "down" : "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rank = (t) => !t ? "—" : t >= 22 ? "Про" : `${RANKS[Math.floor((t - 1) / 3)]} ${"I".repeat((t - 1) % 3 + 1)}`;
const idle = (m) => !m.dailyBattles && !m.dailyGain;
let data, history = {}, period = "daily", onlyIdle = false, open = new Set();

function stat(m, p = period) {
  const gain = m[p + "Gain"] || 0, battles = m[p + "Battles"] || 0, wins = m[p + "Wins"] || 0;
  return { gain, battles, wins, wr: battles ? Math.round(wins / battles * 100) : null };
}

function chart(tag) {
  const points = Object.entries(history[tag] || {}).sort().slice(-30);
  if (points.length < 2) return `<p class="dim">График появится, когда накопятся данные хотя бы за 2 дня.</p>`;
  const v = points.map((p) => p[1]), min = Math.min(...v), span = Math.max(...v) - min || 1;
  const line = v.map((y, i) => `${i / (v.length - 1) * 300},${80 - (y - min) / span * 75}`).join(" ");
  const day = (d) => d.slice(8) + "." + d.slice(5, 7);
  return `<svg viewBox="0 0 300 85" preserveAspectRatio="none" role="img" aria-label="График кубков"><polyline points="${line}" fill="none" stroke="#ffc928" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>
  <small>${day(points[0][0])}: ${fmt(v[0])}. ${day(points.at(-1)[0])}: ${fmt(v.at(-1))}</small>`;
}

function visible() {
  const q = $("q").value.trim().toLowerCase(), by = $("sort").value;
  const val = (m) => by === "trophies" ? m.trophies : by === "rank" ? m.rankedSeasonElo || 0 : stat(m)[by] ?? -1;
  return data.members
    .filter((m) => (!onlyIdle || idle(m)) && (m.name + m.tag).toLowerCase().includes(q))
    .sort((a, b) => val(b) - val(a) || b.trophies - a.trophies);
}

function render() {
  const all = data.members;
  $("totals").innerHTML = [["Кубки клуба", fmt(data.summary.totalTrophies)],
    ["Прирост", signed(all.reduce((s, m) => s + stat(m).gain, 0))],
    ["Играли сегодня", `${all.filter((m) => !idle(m)).length} из ${all.length}`]]
    .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("");
  $("list").innerHTML = visible().map((m, i) => {
    const s = stat(m), t = m.rankedSeasonTier;
    return `<li class="${idle(m) ? "idle" : ""}"><details data-tag="${esc(m.tag)}" ${open.has(m.tag) ? "open" : ""}>
    <summary><span class="dim">${i + 1}</span><span><b>${esc(m.name)}</b><small>${fmt(m.trophies)} кубков</small></span>
    <span class="gain ${cls(s.gain)}">${signed(s.gain)}</span>${t ? `<img src="assets/ranks/${t}.png" alt="${rank(t)}" title="${rank(t)}">` : "<span></span>"}</summary>
    <div class="more"><div class="stats">
      <div><small>Боёв</small><b>${s.battles}</b></div>
      <div><small>Винрейт</small><b>${s.wr === null ? "—" : s.wr + "%"}</b><small>${s.wins} побед, ${s.battles - s.wins} поражений</small></div>
      <div><small>Роль</small><b>${ROLES[m.role] || "Участник"}</b></div>
      <div><small>Ранг сезона</small><b>${rank(t)}</b><small>${m.rankedSeasonElo ? fmt(m.rankedSeasonElo) + " Elo" : ""}</small></div>
      <div><small>Рекорд ранга</small><b>${rank(m.rankedPeakTier)}</b><small>${m.rankedPeakElo ? fmt(m.rankedPeakElo) + " Elo" : ""}</small></div>
      <div><small>Elo за день</small><b class="${cls(m.rankedDailyEloDelta)}">${signed(m.rankedDailyEloDelta)}</b></div>
    </div>${chart(m.tag)}
    <a href="https://brawlify.com/player/${encodeURIComponent(m.tag.slice(1))}" target="_blank" rel="noopener">Профиль на Brawlify</a></div></details></li>`;
  }).join("") || `<li class="more">${onlyIdle ? "Все сегодня играли." : "Никого не нашлось."}</li>`;
}

function exportCsv() {
  const head = ["Игрок","Тег","Роль","Кубки","За день","Боёв за день","За неделю","Боёв за неделю","За всё время","Боёв всего","Ранг","Рекорд ранга"];
  const rows = visible().map((m) => [m.name, m.tag, ROLES[m.role], m.trophies, m.dailyGain, m.dailyBattles, m.weeklyGain, m.weeklyBattles, m.allTimeGain, m.allTimeBattles, rank(m.rankedSeasonTier), rank(m.rankedPeakTier)]);
  const cell = (v) => `"${String(v ?? "").replace(/^[=+@]/, "'$&").replace(/"/g, '""')}"`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" }));
  a.download = `snapgs-${data.dayKey}.csv`;
  a.click();
}

const load = (url) => fetch(`${url}?t=${Date.now()}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

Promise.all([load("data.json"), load("history.json").catch(() => ({}))]).then(([d, h]) => {
  data = d; history = h;
  $("name").textContent = d.club.name;
  $("desc").textContent = d.club.description;
  $("upd").textContent = "Обновлено " + new Date(d.updatedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  $("period").onclick = (e) => {
    if (!e.target.dataset.p) return;
    period = e.target.dataset.p;
    for (const b of $("period").children) b.classList.toggle("on", b === e.target);
    render();
  };
  $("q").oninput = $("sort").onchange = render;
  $("idle").onclick = () => { onlyIdle = !onlyIdle; $("idle").setAttribute("aria-pressed", onlyIdle); render(); };
  $("csv").onclick = exportCsv;
  $("list").addEventListener("toggle", (e) => open[e.target.open ? "add" : "delete"](e.target.dataset.tag), true);
  render();
}).catch((e) => { $("name").textContent = "Данные не загрузились"; $("desc").textContent = `Обнови страницу. Ошибка: ${e.message}`; });
