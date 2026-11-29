# IceGuard bolti app

A bolti telefonra telepíthető egyszerű webapp: a dolgozók innen nyugtázzák a hűtők riasztását, jelentenek hibát, jelzik a
leltárt és a kikapcsolást. Nem lép be az IceGuard szerverre: aláírt, kitöltött e-mailt készít, amit a telefon
levelezőjében kell elküldeni.

- A kódban nincs titok. A telefon kulcsa csak a beállító QR-kódban van, a link `#` utáni részében. Ez a rész a
  tárhelyre nem jut el, a böngésző helyi tárolójában marad.
- A szerver oldali párja: `IceGuard/iceguard/bolti_level.py` és `bejovo.py`. A kész válaszok sorrendje és az aláírás
  módja a kettőben azonos (teszt: `BoltiTelefon.test_bolti_app_ugyanazt_irja_ala`).

## Közzététel (GitHub Pages)

1. GitHub → **New repository**, név pl. `iceguard-bolt`, **Public**.
2. **Add file → Upload files:** a mappa összes fájlja (`index.html`, `app.js`, `style.css`, `sw.js`,
   `manifest.webmanifest`, ikonok). Utána **Commit changes**.
3. **Settings → Pages →** Source: *Deploy from a branch*, Branch: `main` / `(root)` → **Save**.
4. Pár perc múlva él a cím: `https://<felhasználónév>.github.io/iceguard-bolt/`. Ezt kell megadni az IceGuardban:
   **Beállítások → Bolti telefon → A bolti app címe**.

Új változatnál a módosított fájlokat ugyanígy kell feltölteni. Az `index.html`-ben és az `sw.js`-ben a `?v=` számot és
a `CACHE` nevét emelni kell, hogy a telefonok biztosan az újat töltsék be.
