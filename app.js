// Przelicznik walut i kryptowalut. Projekt edukacyjny, kursy są orientacyjne.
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
const REFRESH_MS = 60000;          // jak często odświeżamy kursy (tylko gdy karta jest widoczna)
const FETCH_TIMEOUT_MS = 8000;     // po tylu ms przerywamy zapytanie
const CHART_TTL_MS = 5 * 60000;    // jak długo trzymamy wykres w pamięci
const CHART_DEBOUNCE_MS = 400;     // opóźnienie przed pobraniem wykresu po zmianie waluty
const COOLDOWN_MS = 60000;         // przerwa po odpowiedzi 429 od serwera wykresów
const MAX_AMOUNT = 1e12;           // największa kwota, jaką przyjmujemy

let rates = null;                  // ile jednostek waluty przypada na 1 USD
let source = { code: "USD", amount: 1 }; // ostatnio wpisana, DOKŁADNA kwota (nie zaokrąglona z pola)
let chartCode = "USD";             // waluta, dla której pokazujemy wykres
let chartToken = 0;                // chroni przed nałożeniem się starych odpowiedzi
let chartTimer = null;
let chartAbort = null;
let ratesBusy = false;
let ratesFails = 0;
let lastRatesAttempt = 0;
const chartCache = new Map();      // kod waluty -> { at, series, quote }
const cooldownUntil = { coingecko: 0, frankfurter: 0 };

const rowsEl = document.getElementById("rows");
const stampEl = document.getElementById("stamp");
const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refresh");
const chartEl = document.getElementById("chart");
const chartTitleEl = document.getElementById("chart-title");

const inputs = {};
const errorEls = {};
const rowEls = {};

// ---------- Liczby ----------

// Zwraca { empty: true } | { value: liczba } | { error: "komunikat" }.
// Akceptuje: 1234,56  1234.56  1 234,56  1.234,56  1,234.56  1.234.567  1 234 567
// Odrzuca: e-notację, litery, znaki minus/plus, mieszane separatory tysięcy, "1,2,3"
// oraz zapis niejednoznaczny typu "1.234" / "1,234" (tysiąc dwieście trzydzieści cztery czy jeden i ćwierć?).
function parseAmount(text) {
  const s = text.replace(/[\u00a0\u202f]/g, " ").trim();
  if (s === "") return { empty: true };
  if (/^[-+−]/.test(s)) return { error: "Kwota nie może być ujemna ani mieć znaku +." };
  if (/[eE]/.test(s) && /^[\d\s.,eE+-]+$/.test(s)) {
    return { error: "Zapis naukowy (np. 1e3) nie jest obsługiwany. Wpisz zwykłą liczbę." };
  }
  if (!/^[\d .,]+$/.test(s)) return { error: "Wpisz liczbę: cyfry oraz przecinek lub kropka." };
  if (!/\d/.test(s)) return { error: "Wpisz liczbę: cyfry oraz przecinek lub kropka." };

  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  let dec = null; // znak dziesiętny
  if (dots > 0 && commas > 0) {
    dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const other = dec === "." ? "," : ".";
    if ((s.match(dec === "." ? /\./g : /,/g) || []).length > 1) {
      return { error: "Niepoprawny zapis liczby: kilka separatorów dziesiętnych." };
    }
    if (s.includes(other) && s.indexOf(dec) < s.lastIndexOf(other)) {
      return { error: "Niepoprawny zapis liczby: separator tysięcy po części dziesiętnej." };
    }
  } else if (dots + commas === 1) {
    dec = dots === 1 ? "." : ",";
  }
  // gdy separator występuje wielokrotnie (i tylko on), to jest separatorem tysięcy

  let intPart = s;
  let fracPart = "";
  if (dec !== null) {
    const i = s.lastIndexOf(dec);
    intPart = s.slice(0, i);
    fracPart = s.slice(i + 1);
  }
  if (!/^\d*$/.test(fracPart)) {
    return { error: "Niepoprawny zapis liczby (część po przecinku zawiera separator)." };
  }

  let digits;
  if (/^\d+$/.test(intPart) || intPart === "") {
    digits = intPart;
    // "1,234" / "1.234": jedyny separator i dokładnie 3 cyfry po nim to zapis niejednoznaczny
    if (dec !== null && dots + commas === 1 && /^[1-9]\d{0,2}$/.test(intPart) && fracPart.length === 3) {
      return {
        error: "Zapis niejednoznaczny: \"" + intPart + dec + fracPart + "\" to " + intPart + fracPart +
          " czy " + intPart + " i " + fracPart + " tysięcznych? Wpisz " + intPart + " " + fracPart +
          " (tysiące) albo " + intPart + "," + fracPart + "0 (ułamek).",
      };
    }
  } else {
    // separatory tysięcy: grupy po 3 cyfry, wszystkie tym samym znakiem
    const m = intPart.match(/^\d{1,3}(?:([ .,])\d{3}(?:\1\d{3})*)$/);
    if (!m) return { error: "Niepoprawny zapis liczby. Separator tysięcy musi oddzielać grupy po 3 cyfry." };
    if (dec !== null && m[1] === dec) return { error: "Niepoprawny zapis liczby." };
    digits = intPart.replace(/[ .,]/g, "");
  }

  if (digits === "" && fracPart === "") return { error: "Wpisz liczbę: cyfry oraz przecinek lub kropka." };
  const n = Number((digits || "0") + "." + (fracPart || "0"));
  if (!Number.isFinite(n)) return { error: "Niepoprawna liczba." };
  if (n > MAX_AMOUNT) return { error: "Za duża kwota. Maksimum to 1 000 000 000 000." };
  return { value: n };
}

// Zapis naukowy dla bardzo dużych/małych liczb, np. 5,03 × 10^16
function sci(v) {
  const [m, e] = v.toExponential(3).replace(/\.?0+e/, "e").split("e");
  return m.replace(".", ",") + " × 10^" + parseInt(e, 10);
}

// Formatuje wynik: bez śmieciowych cyfr z float, bez "0" dla małych kwot.
function format(value, dec) {
  if (value === 0) return "0";
  let v = Number(value.toPrecision(12)); // wycina szum zmiennoprzecinkowy
  if (v >= 1e15 || v < 1e-9) return sci(v);
  let d = dec;
  if (v < 1) {
    // pokaż co najmniej 4 cyfry znaczące, nawet dla bardzo małych kwot
    d = Math.max(dec, Math.min(15, 3 - Math.floor(Math.log10(v))));
  }
  return v.toLocaleString("pl-PL", { minimumFractionDigits: 0, maximumFractionDigits: d });
}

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
    input.id = "in-" + c.code;
    input.setAttribute("aria-label", "Kwota w " + c.name + " (" + c.code + ")");
    input.addEventListener("input", () => onInput(c.code));
    input.addEventListener("focus", () => setActive(c.code));
    const err = document.createElement("div");
    err.className = "field-error";
    err.id = "err-" + c.code;
    err.setAttribute("role", "alert");
    input.setAttribute("aria-describedby", err.id);
    tdInput.append(input, err);

    tr.append(tdName, tdCode, tdInput);
    rowsEl.appendChild(tr);
    inputs[c.code] = input;
    errorEls[c.code] = err;
    rowEls[c.code] = tr;
  }
}

// Fokus tylko podświetla wiersz i zmienia wykres. NIE zmienia źródła przeliczania,
// bo pole wynikowe zawiera już zaokrągloną wartość.
function setActive(code) {
  for (const c of CURRENCIES) rowEls[c.code].classList.toggle("active", c.code === code);
  if (code !== chartCode) {
    chartCode = code;
    scheduleChart();
  }
}

function setFieldError(code, message) {
  errorEls[code].textContent = message || "";
  if (message) inputs[code].setAttribute("aria-invalid", "true");
  else inputs[code].removeAttribute("aria-invalid");
}

function onInput(code) {
  const r = parseAmount(inputs[code].value);
  if (r.error) {
    // błędne wejście: pokazujemy komunikat, ale nie ruszamy pozostałych pól
    setFieldError(code, r.error);
    return;
  }
  setFieldError(code, "");
  for (const c of CURRENCIES) if (c.code !== code) setFieldError(c.code, "");
  if (r.empty) {
    source = { code, amount: null };
    for (const c of CURRENCIES) if (c.code !== code) inputs[c.code].value = "";
    return;
  }
  source = { code, amount: r.value };
  recalc();
}

function recalc() {
  if (!rates || source.amount === null) return;
  const usd = source.amount / rates[source.code];
  for (const c of CURRENCIES) {
    if (c.code === source.code) continue;
    inputs[c.code].value = format(usd * rates[c.code], c.dec);
  }
}

// ---------- Sieć ----------
async function fetchJson(url, opts) {
  const ctrl = new AbortController();
  if (opts && opts.signal) opts.signal.addEventListener("abort", () => ctrl.abort());
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { cache: opts && opts.cache, signal: ctrl.signal });
    if (!res.ok) {
      const e = new Error("HTTP " + res.status);
      e.status = res.status;
      throw e;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Kursy ----------
async function loadRates() {
  if (ratesBusy) return;
  ratesBusy = true;
  lastRatesAttempt = Date.now();
  refreshBtn.disabled = true;
  statusEl.textContent = "Pobieram kursy…";
  try {
    const json = await fetchJson(RATES_URL, { cache: "no-store" });
    const r = json.data.rates;
    const next = {};
    for (const c of CURRENCIES) {
      const v = parseFloat(r[c.code]);
      if (!Number.isFinite(v) || v <= 0) throw new Error("Brak kursu " + c.code);
      next[c.code] = v;
    }
    rates = next;
    ratesFails = 0;
    stampEl.textContent = new Date().toLocaleString("pl-PL", { dateStyle: "long", timeStyle: "medium" });
    statusEl.textContent = "";
    recalc();
  } catch (e) {
    ratesFails++;
    const timeout = e.name === "AbortError";
    statusEl.textContent = rates
      ? "Nie udało się odświeżyć kursów" + (timeout ? " (przekroczono czas)" : "") + ". Pokazuję ostatnie pobrane."
      : "Nie udało się pobrać kursów" + (timeout ? " (przekroczono czas)" : "") +
        ". Sprawdź internet i kliknij „Odśwież kursy”.";
  } finally {
    ratesBusy = false;
    refreshBtn.disabled = false;
  }
}

// Odświeżanie w tle: tylko gdy karta widoczna, z wydłużaniem przerwy po błędach.
function tick() {
  if (document.visibilityState !== "visible") return;
  const wait = REFRESH_MS * Math.min(8, Math.pow(2, ratesFails));
  if (Date.now() - lastRatesAttempt >= wait - 500) loadRates();
}

// ---------- Wykres ----------
function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// Zwraca [{t: Date, v: liczba}] dla 1 jednostki waluty wyrażonej w walucie „quote”
async function fetchSeries(cur, quote, signal) {
  if (cur.type === "crypto") {
    if (Date.now() < cooldownUntil.coingecko) throw tooMany();
    const url = "https://api.coingecko.com/api/v3/coins/" + cur.gecko +
      "/market_chart?vs_currency=usd&days=30&interval=daily";
    let json;
    try {
      json = await fetchJson(url, { signal });
    } catch (e) {
      if (e.status === 429) cooldownUntil.coingecko = Date.now() + COOLDOWN_MS;
      throw e;
    }
    return json.prices.map(([ms, v]) => ({ t: new Date(ms), v }));
  }
  if (Date.now() < cooldownUntil.frankfurter) throw tooMany();
  // Frankfurter v2: tablica obiektów { date, base, quote, rate }
  const from = isoDate(new Date(Date.now() - 30 * 86400000));
  const url = "https://api.frankfurter.dev/v2/rates?from=" + from +
    "&base=" + cur.code + "&quotes=" + quote;
  let json;
  try {
    json = await fetchJson(url, { signal });
  } catch (e) {
    if (e.status === 429) cooldownUntil.frankfurter = Date.now() + COOLDOWN_MS;
    throw e;
  }
  return json
    .filter((p) => Number.isFinite(p.rate))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((p) => ({ t: new Date(p.date + "T12:00:00Z"), v: p.rate }));
}

function tooMany() {
  const e = new Error("HTTP 429");
  e.status = 429;
  return e;
}

// Debounce: szybkie klikanie po polach nie wysyła zapytania za każdym razem.
function scheduleChart() {
  const cur = CURRENCIES.find((c) => c.code === chartCode);
  const quote = cur.code === "USD" ? "PLN" : "USD"; // dla USD pokazujemy kurs w złotych
  chartTitleEl.textContent = "1 " + cur.code + " w " + quote;
  clearTimeout(chartTimer);
  chartToken++; // unieważnij odpowiedzi dla poprzednio wybranej waluty
  if (chartAbort) chartAbort.abort();
  const hit = chartCache.get(cur.code);
  if (hit && Date.now() - hit.at < CHART_TTL_MS) {
    drawChart(hit.series, hit.quote, cur.code);
    return;
  }
  showMsg("Ładuję wykres…");
  chartTimer = setTimeout(loadChart, CHART_DEBOUNCE_MS);
}

async function loadChart() {
  const cur = CURRENCIES.find((c) => c.code === chartCode);
  const quote = cur.code === "USD" ? "PLN" : "USD";
  const token = ++chartToken;
  if (chartAbort) chartAbort.abort();
  chartAbort = new AbortController();
  try {
    const series = await fetchSeries(cur, quote, chartAbort.signal);
    if (token !== chartToken) return;
    if (series.length < 2) throw new Error("za mało danych");
    chartCache.set(cur.code, { at: Date.now(), series, quote });
    drawChart(series, quote, cur.code);
  } catch (e) {
    if (token !== chartToken) return;
    const old = chartCache.get(cur.code);
    if (old) {
      drawChart(old.series, old.quote, cur.code); // lepszy stary wykres niż żaden
      return;
    }
    showMsg(
      e.status === 429
        ? "Za dużo zapytań do serwera wykresów. Spróbuj za chwilę."
        : e.name === "AbortError"
          ? "Wykres nie załadował się w czasie. Kliknij inne pole i wróć."
          : "Wykres jest teraz niedostępny."
    );
  }
}

function showMsg(text) {
  chartEl.innerHTML = "";
  chartEl.style.height = "";
  const d = document.createElement("div");
  d.className = "msg";
  d.textContent = text;
  chartEl.appendChild(d);
}

function drawChart(series, quote, code) {
  const W = 660, H = 170, padL = 8, padR = 8, padT = 14, padB = 22;
  const vals = series.map((p) => p.v);
  let min = Math.min(...vals), max = Math.max(...vals);
  const lo = min, hi = max;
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
  const first = series[0], last = series[series.length - 1];

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-labelledby", "chart-svg-title chart-svg-desc");

  const title = document.createElementNS(NS, "title");
  title.id = "chart-svg-title";
  title.textContent = "Wykres: 1 " + code + " w " + quote + " z ostatnich 30 dni";
  const desc = document.createElementNS(NS, "desc");
  desc.id = "chart-svg-desc";
  desc.textContent = "Kurs " + (up ? "wzrósł" : "spadł") + " z " + fmt(first.v) + " do " + fmt(last.v) + " " + quote +
    " (od " + fmtDate(first.t) + " do " + fmtDate(last.t) + "). Najniższy " + fmt(lo) + ", najwyższy " + fmt(hi) + " " + quote + ".";
  svg.append(title, desc);

  const shapes = document.createElementNS(NS, "g");
  shapes.setAttribute("aria-hidden", "true");
  shapes.innerHTML =
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity="0.35"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#g)"/>' +
    '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" vector-effect="non-scaling-stroke"/>';
  svg.appendChild(shapes);

  chartEl.innerHTML = "";
  chartEl.appendChild(svg);

  // Podpisy: min, max, daty
  const info = document.createElement("div");
  info.className = "muted";
  info.style.cssText = "display:flex;justify-content:space-between;font-size:12px;margin-top:2px";
  const l = document.createElement("span");
  l.textContent = fmtDate(first.t) + " · min " + fmt(lo) + " · max " + fmt(hi) + " " + quote;
  const r = document.createElement("span");
  r.textContent = fmtDate(last.t);
  info.append(l, r);
  chartEl.style.height = "auto";
  svg.style.height = "150px";
  chartEl.appendChild(info);

  // Podpowiedź po najechaniu myszą
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.style.display = "none";
  tip.setAttribute("aria-hidden", "true");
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
scheduleChart();
refreshBtn.addEventListener("click", loadRates);
document.addEventListener("visibilitychange", tick);
loadRates();
setInterval(tick, 5000);
