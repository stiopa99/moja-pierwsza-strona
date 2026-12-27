// Lista walut: kod, nazwa, typ, liczba miejsc po przecinku, id w CoinGecko (dla krypto)
const CURRENCIES = [
  // Ikony leżą w folderze icons/ i nazywają się tak jak kod waluty (np. icons/USD.svg)
  { code: "USD", name: "Dolar amerykański", type: "fiat", dec: 2 },
  { code: "PLN", name: "Złoty", type: "fiat", dec: 2 },
  { code: "CHF", name: "Frank szwajcarski", type: "fiat", dec: 2 },
  { code: "EUR", name: "Euro", type: "fiat", dec: 2 },
  { code: "BTC", name: "Bitcoin", type: "crypto", dec: 8, gecko: "bitcoin" },
  { code: "SOL", name: "Solana", type: "crypto", dec: 6, gecko: "solana", iconExt: ".png" },
  { code: "ETH", name: "Ethereum", type: "crypto", dec: 6, gecko: "ethereum" },
];

const RATES_URL = "https://api.coinbase.com/v2/exchange-rates?currency=USD";
const REFRESH_MS = 60000;

let rates = null;          // ile jednostek waluty przypada na 1 USD
let activeCode = "USD";    // waluta, w której ostatnio wpisano kwotę
let chartToken = 0;        // chroni przed nałożeniem się starych odpowiedzi

const rowsEl = document.getElementById("rows");
const stampEl = document.getElementById("stamp");
const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refresh");
const chartEl = document.getElementById("chart");
const chartTitleEl = document.getElementById("chart-title");

const inputs = {};
const rowEls = {};

// ---------- Tabela ----------
function buildTable() {
  for (const c of CURRENCIES) {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    const icon = document.createElement("img");
    icon.className = "icon";
    icon.src = "icons/" + c.code + (c.iconExt || ".svg");
    icon.alt = "";
    icon.width = 24;
    icon.height = 24;
    tdName.append(icon, c.name);

    const tdCode = document.createElement("td");
    tdCode.className = "code";
    tdCode.textContent = c.code;

    const tdInput = document.createElement("td");
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "decimal";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "Kwota w " + c.code);
    input.addEventListener("input", () => onInput(c.code));
    input.addEventListener("focus", () => setActive(c.code));
    tdInput.appendChild(input);

    tr.append(tdName, tdCode, tdInput);
    rowsEl.appendChild(tr);
    inputs[c.code] = input;
    rowEls[c.code] = tr;
  }
}

function setActive(code) {
  if (activeCode === code && rowEls[code].classList.contains("active")) return;
  const changed = activeCode !== code;
  activeCode = code;
  for (const c of CURRENCIES) rowEls[c.code].classList.toggle("active", c.code === code);
  if (changed) loadChart();
}

function parseAmount(text) {
  const n = parseFloat(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function format(value, dec) {
  if (value === 0) return "0";
  // Bardzo małe kwoty pokazujemy z większą dokładnością, żeby nie wyszło 0.
  const abs = Math.abs(value);
  let d = dec;
  if (abs < 1 && dec <= 2) d = 4;
  return value.toLocaleString("pl-PL", { minimumFractionDigits: 0, maximumFractionDigits: d });
}

function onInput(code) {
  activeCode = code;
  recalc();
}

function recalc() {
  if (!rates) return;
  const src = inputs[activeCode];
  const amount = parseAmount(src.value);
  for (const c of CURRENCIES) {
    if (c.code === activeCode) continue;
    if (amount === null) {
      inputs[c.code].value = "";
      continue;
    }
    const usd = amount / rates[activeCode];
    inputs[c.code].value = format(usd * rates[c.code], c.dec);
  }
}

// ---------- Kursy ----------
async function loadRates() {
  refreshBtn.disabled = true;
  statusEl.textContent = "Pobieram kursy…";
  try {
    const res = await fetch(RATES_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    const r = json.data.rates;
    const next = {};
    for (const c of CURRENCIES) {
      const v = parseFloat(r[c.code]);
      if (!Number.isFinite(v) || v <= 0) throw new Error("Brak kursu " + c.code);
      next[c.code] = v;
    }
    rates = next;
    stampEl.textContent = new Date().toLocaleString("pl-PL", {
      dateStyle: "long",
      timeStyle: "medium",
    });
    statusEl.textContent = "";
    if (!inputs[activeCode].value) inputs[activeCode].value = "1";
    recalc();
  } catch (e) {
    statusEl.textContent = rates
      ? "Nie udało się odświeżyć kursów. Pokazuję ostatnie pobrane."
      : "Nie udało się pobrać kursów. Sprawdź internet i kliknij „Odśwież kursy”.";
  } finally {
    refreshBtn.disabled = false;
  }
}

// ---------- Wykres ----------
function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// Zwraca [{t: Date, v: liczba}] dla 1 jednostki waluty wyrażonej w walucie „quote”
async function fetchSeries(cur, quote) {
  if (cur.type === "crypto") {
    const url = "https://api.coingecko.com/api/v3/coins/" + cur.gecko +
      "/market_chart?vs_currency=usd&days=30&interval=daily";
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    return json.prices.map(([ms, v]) => ({ t: new Date(ms), v }));
  }
  const end = new Date();
  const start = new Date(Date.now() - 30 * 86400000);
  const url = "https://api.frankfurter.dev/v1/" + isoDate(start) + ".." + isoDate(end) +
    "?base=" + cur.code + "&symbols=" + quote;
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const json = await res.json();
  return Object.keys(json.rates).sort().map((d) => ({
    t: new Date(d + "T12:00:00Z"),
    v: json.rates[d][quote],
  }));
}

async function loadChart() {
  const cur = CURRENCIES.find((c) => c.code === activeCode);
  const quote = cur.code === "USD" ? "PLN" : "USD"; // dla USD pokazujemy kurs w złotych
  chartTitleEl.textContent = "1 " + cur.code + " w " + quote;
  const token = ++chartToken;
  chartEl.innerHTML = "";
  showMsg("Ładuję wykres…");
  try {
    const series = await fetchSeries(cur, quote);
    if (token !== chartToken) return;
    if (series.length < 2) throw new Error("za mało danych");
    drawChart(series, quote);
  } catch (e) {
    if (token !== chartToken) return;
    showMsg("Wykres jest teraz niedostępny.");
  }
}

function showMsg(text) {
  chartEl.innerHTML = "";
  const d = document.createElement("div");
  d.className = "msg";
  d.textContent = text;
  chartEl.appendChild(d);
}

function drawChart(series, quote) {
  const W = 660, H = 170, padL = 8, padR = 8, padT = 14, padB = 22;
  const vals = series.map((p) => p.v);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => padL + (i / (series.length - 1)) * (W - padL - padR);
  const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

  const pts = series.map((p, i) => x(i).toFixed(1) + "," + y(p.v).toFixed(1));
  const line = "M" + pts.join(" L");
  const area = line + " L" + x(series.length - 1).toFixed(1) + "," + (H - padB) +
    " L" + x(0).toFixed(1) + "," + (H - padB) + " Z";

  const fmt = (v) => v.toLocaleString("pl-PL", { maximumFractionDigits: v < 10 ? 4 : 2 });
  const fmtDate = (d) => d.toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
  const up = vals[vals.length - 1] >= vals[0];
  const color = up ? "#5fbf7f" : "#e0605e";

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("preserveAspectRatio", "none");

  svg.innerHTML =
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity="0.35"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#g)"/>' +
    '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" vector-effect="non-scaling-stroke"/>';

  chartEl.innerHTML = "";
  chartEl.appendChild(svg);

  // Podpisy: min, max, daty
  const info = document.createElement("div");
  info.className = "muted";
  info.style.cssText = "display:flex;justify-content:space-between;font-size:12px;margin-top:2px";
  const l = document.createElement("span");
  l.textContent = fmtDate(series[0].t) + " · min " + fmt(min) + " · max " + fmt(max) + " " + quote;
  const r = document.createElement("span");
  r.textContent = fmtDate(series[series.length - 1].t);
  info.append(l, r);
  chartEl.style.height = "auto";
  svg.style.height = "150px";
  chartEl.appendChild(info);

  // Podpowiedź po najechaniu myszą
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.style.display = "none";
  chartEl.appendChild(tip);
  svg.addEventListener("mousemove", (ev) => {
    const rect = svg.getBoundingClientRect();
    const rel = (ev.clientX - rect.left) / rect.width;
    const i = Math.max(0, Math.min(series.length - 1, Math.round(rel * (series.length - 1))));
    tip.textContent = fmtDate(series[i].t) + ": " + fmt(series[i].v) + " " + quote;
    tip.style.display = "block";
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(rect.width - w, rel * rect.width - w / 2)) + "px";
  });
  svg.addEventListener("mouseleave", () => { tip.style.display = "none"; });
}

// ---------- Start ----------
buildTable();
inputs.USD.value = "1";
setActive("USD");
loadChart();
refreshBtn.addEventListener("click", loadRates);
loadRates();
setInterval(loadRates, REFRESH_MS);
