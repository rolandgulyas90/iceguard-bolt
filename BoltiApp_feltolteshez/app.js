// IceGuard bolti app (2026-10-18.40) – statikus, a szerverre nem lép be. Aláírt, sablonos e-mailt készít, amit a
// telefon levelezőjében kell elküldeni. Terv: IceGuard/tervek/bolti_eszkoz_terv.md. A szerver oldali párja:
// iceguard/bolti_level.py – a kész válaszok sorrendje és az aláírás módja ott ugyanez.
"use strict";

const VALASZOK = {
  NYUGTA: ["Rátettük a takarót / becsuktuk az ajtót", "Pakolás volt, azóta visszahűlt",
           "Átraktuk az árut másik hűtőbe", "Hívtuk a szerelőt"],
  HIBA: ["Nem hűt rendesen", "Jeges, deres", "Nem záródik az ajtó / takaró", "Zajos, furcsa hangja van"],
  KIKAPCS: ["Takarítás – 2 órára", "Kézi leolvasztás – 1 órára", "Áruátrendezés – 3 órára",
            "Nem használjuk – amíg vissza nem kapcsoljuk"],
};
const TIPUS_NEV = {TESZT: "Próbalevél", NYUGTA: "Nyugtázás", HIBA: "Hiba bejelentése", LELTAR: "Leltár / áruátvétel",
                   KIKAPCS: "Kikapcsolás"};
const LEIRAS_MIN = 15;
const ELVALASZTO = "--- Ide írhatsz még, ha valamit kihagytál: ---";
const TAR = "igbolt", TAR_KULDVE = "igbolt-kuldve";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const normal = s => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();

// --- tároló (iPhone-on a főképernyős app és a Safari külön tárol – mindkettő a QR-ból / linkből töltődik) ---------
function olvas(kulcs, alap) { try { return JSON.parse(localStorage.getItem(kulcs)) ?? alap; } catch { return alap; } }
function ir(kulcs, ertek) { try { localStorage.setItem(kulcs, JSON.stringify(ertek)); } catch {} }
let cfg = olvas(TAR, null);

// --- kódolás, aláírás ---------------------------------------------------------------------------------------------
function b64dek(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const b = atob(s);
  return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)));
}
function hexBajt(h) { return Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16))); }
async function hmac(kulcsHex, adat) {
  const k = await crypto.subtle.importKey("raw", hexBajt(kulcsHex), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(adat));
  return [...new Uint8Array(s)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function alairtOlvas(link) {           // "adat.aláírás" – a szerver a telefon kulcsával írta alá
  const i = link.lastIndexOf(".");
  if (i < 0 || !cfg) return null;
  const p = link.slice(0, i), sig = link.slice(i + 1).toLowerCase();
  if (await hmac(cfg.k, p) !== sig) return null;
  return JSON.parse(b64dek(p));
}
function kanonikus(m) {
  return Object.keys(m).filter(k => k !== "ALAIRAS").sort().map(k => `${k}=${normal(m[k])}`).join("\n");
}
function isoHelyi(d) {
  const p = n => String(n).padStart(2, "0"), o = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:` +
         `${p(d.getSeconds())}${o >= 0 ? "+" : "-"}${p(Math.floor(Math.abs(o) / 60))}:${p(Math.abs(o) % 60)}`;
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map(x => x.toString(16).padStart(2, "0")).join("");
}

// --- a levél ------------------------------------------------------------------------------------------------------
const SORREND = ["VERZIO", "TIPUS", "BOLT", "ESZKOZ", "AZON", "IDO", "RIASZTAS", "HUTO", "VALASZ", "KEZDET", "VEGE", "LEIRAS"];
async function level(tipus, mezok, targyVege) {
  const m = {VERZIO: "1", TIPUS: tipus, BOLT: cfg.bolt, ESZKOZ: String(cfg.e), AZON: uuid(), IDO: isoHelyi(new Date())};
  for (const [k, v] of Object.entries(mezok)) if (v !== null && v !== undefined && normal(v) !== "") m[k] = normal(v);
  m.ALAIRAS = await hmac(cfg.k, kanonikus(m));
  const sorok = SORREND.filter(k => k in m).map(k => `IG-${k}: ${m[k]}`);
  sorok.push(`IG-ALAIRAS: ${m.ALAIRAS}`, ELVALASZTO, "");
  const targy = `[IG-${tipus}] ${cfg.bolt}${targyVege ? " – " + targyVege : ""}`;
  return {targy, href: `mailto:${cfg.cim}?subject=${encodeURIComponent(targy)}&body=${encodeURIComponent(sorok.join("\r\n"))}`,
          azon: m.AZON};
}

// --- képernyők ----------------------------------------------------------------------------------------------------
function kepernyo(html) { $("#app").innerHTML = html; window.scrollTo(0, 0); }
function fej(cim, vissza = true) {
  return `<header class="fej">${vissza ? '<button class="vissza" data-ide="fo" aria-label="Vissza">‹</button>' : ""}
    <div><div class="bolt">${esc(cfg ? cfg.bolt + (cfg.nev ? " · " + cfg.nev : "") : "IceGuard")}</div><h1>${esc(cim)}</h1></div></header>`;
}

function nincsBeallitva(uzenet) {
  kepernyo(`${'<header class="fej"><div><div class="bolt">IceGuard</div><h1>Bolti telefon</h1></div></header>'}
    <main><div class="kartya">${uzenet ? `<p class="hiba">${esc(uzenet)}</p>` : ""}
    <p>Ez a telefon még nincs beállítva.</p>
    <p>Az IceGuard admin felületén (Üzletek → az üzlet → Bolti telefon) megjelenő <b>QR-kódot</b> olvasd be a telefon
      kamerájával.</p></div></main>`);
}

function fo() {
  const ma = new Date().toDateString();
  const kuldve = olvas(TAR_KULDVE, []).filter(x => new Date(x.ts).toDateString() === ma);
  kepernyo(`${fej("Bolti telefon", false)}<main>
    <p class="segit">Riasztásnál a levélben kapott <b>Nyugtázás</b> linkre koppints.</p>
    <button class="nagy" data-ide="hiba"><span class="ikon">⚠</span>Hibát jelentek</button>
    <button class="nagy" data-ide="leltar"><span class="ikon">▦</span>Leltár / nagy áruátvétel lesz</button>
    <button class="nagy" data-ide="kikapcs"><span class="ikon">⏸</span>Kikapcsoltunk egy hűtőt</button>
    <button class="nagy masodlagos" data-ide="telefon"><span class="ikon">☎</span>Telefonszámok</button>
    <section class="kartya"><h2>Ma elküldve</h2>${kuldve.length ? `<ul class="lista">${kuldve.reverse().map(x =>
      `<li><span>${new Date(x.ts).toLocaleTimeString("hu-HU", {hour: "2-digit", minute: "2-digit"})}</span> ${esc(x.mit)}</li>`).join("")}</ul>
      <p class="kicsi">A rögzítésről visszaigazoló levél jön. Ha nem jön meg fél órán belül, küldd el újra.</p>` :
      '<p class="kicsi">Ma még nem küldtél semmit.</p>'}</section>
    <button class="szoveg" data-ide="teszt">Próbalevél küldése</button>
    </main>`);
}

function telefon() {
  const t = cfg.t || [];
  kepernyo(`${fej("Telefonszámok")}<main>${t.length ? t.map(([ki, nev, tel]) =>
    `<a class="nagy telefon" href="tel:${esc(tel.replace(/[^\d+]/g, ""))}"><span class="ikon">☎</span><span><b>${esc(ki)}</b>
      ${nev ? `<br><span class="kicsi">${esc(nev)}</span>` : ""}<br>${esc(tel)}</span></a>`).join("") :
    '<div class="kartya"><p>Még nincs megadva telefonszám. Az irodában adják meg.</p></div>'}</main>`);
}

function hutoValaszto(nev = "huto", mindKell = false) {
  return `<label class="mezo">Melyik hűtő?<select name="${nev}" ${mindKell ? "" : "required"}>
    ${mindKell ? '<option value="">Az egész bolt</option>' : '<option value="">– válaszd ki –</option>'}
    ${(cfg.h || []).map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join("")}</select></label>`;
}
function valaszGombok(lista, kotelezo) {
  return `<fieldset class="valaszok"><legend>${kotelezo ? "Mi történt?" : "Válassz, ha illik (nem kötelező):"}</legend>
    ${lista.map((v, i) => `<label class="valasz"><input type="radio" name="valasz" value="${i}" ${kotelezo ? "required" : ""}><span>${esc(v)}</span></label>`).join("")}
  </fieldset>`;
}
function leirasMezo(kerdes) {
  return `<label class="mezo">${esc(kerdes)} <span class="kicsi">(kötelező, a saját szavaiddal)</span>
    <textarea name="leiras" rows="4" required minlength="${LEIRAS_MIN}" placeholder="Írd le röviden, mi történt és mit csináltatok."></textarea>
    <span class="kicsi szamlalo"></span></label>`;
}

function urlap(cim, belso, tipus, osszerak) {
  kepernyo(`${fej(cim)}<main><form class="kartya" novalidate>${belso}
    <p class="hiba" hidden></p>
    <button class="nagy elsodleges" type="submit">Levél előkészítése</button></form></main>`);
  const f = $("form"), hiba = f.querySelector(".hiba"), ta = f.querySelector("textarea");
  if (ta) {
    const sz = f.querySelector(".szamlalo");
    const frissit = () => { const n = normal(ta.value).length; sz.textContent = n < LEIRAS_MIN ? `még ${LEIRAS_MIN - n} karakter` : "✓"; };
    ta.addEventListener("input", frissit); frissit();
  }
  f.addEventListener("submit", async ev => {
    ev.preventDefault();
    hiba.hidden = true;
    const adat = Object.fromEntries(new FormData(f));
    let h = null;
    for (const el of f.querySelectorAll("[required]")) if (!el.checkValidity()) { h = "Tölts ki minden kötelező mezőt."; break; }
    if (!h && ta) {
      const l = normal(adat.leiras);
      const valasz = adat.valasz !== undefined && VALASZOK[tipus] ? VALASZOK[tipus][+adat.valasz] : null;
      if (l.length < LEIRAS_MIN) h = `Írd le a saját szavaiddal, mi történt (legalább ${LEIRAS_MIN} karakter).`;
      else if (valasz && l.toLowerCase() === normal(valasz).toLowerCase()) h = "A leírás ne a kész válasz legyen – írd le, mi történt.";
    }
    let kesz = null;
    if (!h) { try { kesz = osszerak(adat); } catch (e) { h = e.message; } }
    if (h) { hiba.textContent = h; hiba.hidden = false; return; }
    kuldes(tipus, kesz.mezok, kesz.targy, kesz.mit);
  });
}

async function kuldes(tipus, mezok, targyVege, mit) {
  const l = await level(tipus, mezok, targyVege);
  const lista = olvas(TAR_KULDVE, []).filter(x => Date.now() - x.ts < 3 * 86400e3);
  lista.push({ts: Date.now(), mit: `${TIPUS_NEV[tipus]}: ${mit}`, azon: l.azon});
  ir(TAR_KULDVE, lista.slice(-50));
  kepernyo(`${fej("Már csak el kell küldeni")}<main><div class="kartya">
    <ol class="lepes"><li>Koppints a lenti gombra: megnyílik a levelező, a levél kitöltve.</li>
      <li>Ott nyomd meg a <b>Küldés</b> gombot.</li>
      <li>Pár percen belül visszaigazoló levél jön: „Rögzítve”.</li></ol>
    <p class="kicsi">A levél jelölt sora alá még írhatsz, de a fölötte lévő sorokat ne írd át – akkor nem tudjuk rögzíteni.</p>
    <a class="nagy elsodleges" href="${esc(l.href)}">Levél megnyitása</a>
    <button class="nagy masodlagos" data-ide="fo">Kész, vissza</button></div></main>`);
}

function nyugta(d) {
  urlap(`${d.h} – nyugtázás`, `<p><b>${esc(d.h)}</b>${d.l ? `<br><span class="kicsi">${esc(d.l)}</span>` : ""}
      ${d.k ? `<br><span class="kicsi">Mióta: ${new Date(d.k * 1000).toLocaleString("hu-HU")}</span>` : ""}</p>
    ${valaszGombok(VALASZOK.NYUGTA, false)}${leirasMezo("Mit csináltatok?")}
    <p class="kicsi">Ez a HACCP-naplóba kerül.</p>`, "NYUGTA",
    a => ({mezok: {RIASZTAS: d.r, VALASZ: a.valasz ?? "", LEIRAS: a.leiras}, targy: `${d.h} – esemény #${d.r}`, mit: d.h}));
}
function hiba() {
  urlap("Hibát jelentek", `${hutoValaszto()}${valaszGombok(VALASZOK.HIBA, false)}${leirasMezo("Mi a baj vele?")}`, "HIBA",
    a => { const n = hutoNev(a.huto); return {mezok: {HUTO: a.huto, VALASZ: a.valasz ?? "", LEIRAS: a.leiras}, targy: n, mit: n}; });
}
function leltar() {
  const most = new Date(), p = n => String(n).padStart(2, "0");
  const ertek = d => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  urlap("Leltár / nagy áruátvétel", `${hutoValaszto("huto", true)}
    <label class="mezo">Mettől?<input type="datetime-local" name="kezdet" required value="${ertek(most)}"></label>
    <label class="mezo">Meddig?<input type="datetime-local" name="vege" required value="${ertek(new Date(+most + 4 * 3600e3))}"></label>
    ${leirasMezo("Mi lesz pontosan?")}<p class="kicsi">Addig nem jön értesítés a pakolás miatti melegedésről (legfeljebb 16 óra).</p>`, "LELTAR",
    a => {
      const k = new Date(a.kezdet), v = new Date(a.vege);
      if (!(v > k)) throw new Error("A vége legyen a kezdet után.");
      const n = a.huto ? hutoNev(a.huto) : "az egész bolt";
      return {mezok: {HUTO: a.huto, KEZDET: isoHelyi(k), VEGE: isoHelyi(v), LEIRAS: a.leiras}, targy: n, mit: n};
    });
}
function kikapcs() {
  urlap("Kikapcsoltunk egy hűtőt", `${hutoValaszto()}${valaszGombok(VALASZOK.KIKAPCS, true)}${leirasMezo("Miért, mi történt?")}
    <p class="kicsi">Amíg ki van kapcsolva, nem küldünk értesítést róla; utána magától visszaáll.</p>`, "KIKAPCS",
    a => { const n = hutoNev(a.huto); return {mezok: {HUTO: a.huto, VALASZ: a.valasz, LEIRAS: a.leiras}, targy: n, mit: n}; });
}
function teszt() { kuldes("TESZT", {LEIRAS: "Próbalevél a bolti telefonról"}, "próbalevél", "próbalevél"); }
function hutoNev(id) { return ((cfg.h || []).find(([i]) => String(i) === String(id)) || [0, "?"])[1]; }

const KEPEK = {fo, telefon, hiba, leltar, kikapcs, teszt};
document.addEventListener("click", ev => {
  const g = ev.target.closest("[data-ide]");
  if (g && cfg) { ev.preventDefault(); KEPEK[g.dataset.ide](); }
});

// --- indulás: QR-beállítás, frissítés, nyugtázó link ------------------------------------------------------------
async function indul() {
  const h = location.hash.slice(1);
  const [kulcs, ertek] = [h.split("=")[0], h.slice(h.indexOf("=") + 1)];
  try {
    if (kulcs === "beallitas") {
      const uj = JSON.parse(b64dek(ertek));
      if (!uj.k || !uj.e || !uj.bolt || !uj.cim) throw new Error("hiányos beállítás");
      // a főképernyős app induló címe ez a link: régebbi beállítás nem írhatja felül az újabbat (frissítés után)
      if (!cfg || cfg.e !== uj.e || (uj.ts || 0) > (cfg.ts || 0)) {
        const elso = !cfg || cfg.e !== uj.e;
        cfg = uj; ir(TAR, cfg);
        if (elso) {
          fo();
          $("main").insertAdjacentHTML("afterbegin", `<div class="ok"><b>Beállítva: ${esc(cfg.bolt)}.</b> Most tedd ki a
            főképernyőre (iPhone: Megosztás → Hozzáadás a főképernyőhöz), majd küldj egy próbalevelet (lent).</div>`);
          return;
        }
      }
    } else if (kulcs === "frissites" || kulcs === "n") {
      if (!cfg) return nincsBeallitva("Előbb a QR-kóddal be kell állítani ezt a telefont.");
      const d = await alairtOlvas(ertek);
      if (!d || d.e !== cfg.e || d.bolt !== cfg.bolt) {
        history.replaceState(null, "", location.pathname);
        return nincsBeallitva("Ez a link nem ennek a telefonnak szól (vagy sérült). Nyisd meg a bolti telefonon kapott levélből.");
      }
      history.replaceState(null, "", location.pathname);
      if (kulcs === "frissites") {
        if ((d.ts || 0) > (cfg.ts || 0)) { cfg = {...cfg, nev: d.nev, h: d.h, t: d.t, ts: d.ts}; ir(TAR, cfg); }
        fo();
        $("main").insertAdjacentHTML("afterbegin", '<p class="ok">A beállítás frissítve.</p>');
        return;
      }
      return nyugta(d);
    }
  } catch (e) {
    return nincsBeallitva("A link nem olvasható: " + e.message);
  }
  if (!cfg) return nincsBeallitva();
  fo();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
window.addEventListener("hashchange", indul);
indul();
