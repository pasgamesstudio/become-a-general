# Become a General

Battle royale 2D, văzut de sus, care rulează în browser. Sari din elicopter cu un pistol și o lopățică, găsești arme, harta secretă și lansatorul lansatorul de rachete îngropat, distrugi turelele bazei neutre, furi tancul și urci în grad de la Soldat la General.

Jocul e în engleză, cu română la alegere (butonul EN / RO din meniu).

## Ce conține proiectul

```
index.html              meniul, HUD-ul și dosarele (profil, clasament, final)
src/main.js             legătura dintre meniu, joc, profil și clasament
src/i18n.js             toate textele, în engleză și română
src/progression.js      gradele, XP-ul, penalizările și protecția gradului
src/backend.js          profilul și salvarea: Supabase (online) sau localStorage (local)
src/style.css           aspectul
src/ui/hud.js           HUD-ul din timpul meciului și miniharta
src/ui/insignia.js      insignele de grad (SVG)
src/game/Play.js        scena jocului: harta, apa, baza, zona, controalele
src/game/entities.js    soldatul (și boții), tancul, turelele
src/game/config.js      arme, mărimi de hartă, constante
src/game/textures.js    toată grafica, desenată din cod
src/game/audio.js       sunetele, generate din cod
supabase/schema.sql     baza de date: tabele, securitate, calculul XP și clasamentul
.github/workflows/      publicarea automată pe GitHub Pages
```

## 1. Rulare pe calculatorul tău

1. Instalează **Node.js** (versiunea LTS) de pe nodejs.org.
2. Deschide un terminal în folderul proiectului și rulează o singură dată:
   ```
   npm install
   ```
3. Pornește jocul în modul de lucru:
   ```
   npm run dev
   ```
   Deschide adresa afișată (de obicei http://localhost:5173). Orice modificare în cod apare imediat.

Fără server, jocul merge în **mod local**: profilul, gradul și XP-ul stau doar în acel browser, iar clasamentul te arată doar pe tine.

## 2. Serverul: Supabase (PostgreSQL + login)

1. Fă-ți cont pe supabase.com și creează un proiect nou (planul gratuit e suficient la început).
2. **SQL Editor** → lipește tot conținutul din `supabase/schema.sql` → **Run**. Totul se creează în schema **`bag`** (fiecare joc al studioului are schema lui; conturile din `auth` sunt comune).
3. **Project Settings → Data API → Exposed schemas**: adaugă **`bag`** și salvează (altfel jocul nu poate apela funcțiile).
4. **Authentication → Sign In / Providers**:
   - activează **Allow anonymous sign-ins** (așa primește fiecare jucător un ID automat, fără email);
   - lasă activ providerul **Email** (pentru „Salvează progresul cu email”).
5. **Authentication → URL Configuration**: la *Site URL* și *Redirect URLs* pune adresa site-ului tău (de exemplu `https://numele-tau.github.io/become-a-general/`) și `http://localhost:5173` pentru teste.
6. **Project Settings → API Keys**: copiază *Project URL* și cheia *anon public*.
7. Pune adresa și cheia publishable în `.env.production` (folosit la publicare) și, pentru teste locale, în `.env` (copie după `.env.example`).

Cheia „anon” e publică prin natura ei. Datele sunt protejate de securitatea la nivel de rând (RLS) și de faptul că jocul scrie doar prin funcțiile din `schema.sql`.

### Cum funcționează conturile
- La prima pornire, jucătorul primește automat un **cont de invitat** și un nume de tipul `Soldier-4821`, pe care îl poate schimba din Profil.
- Din Profil poate **salva progresul cu email**: primește un link, iar contul de invitat devine permanent, cu tot progresul.
- Pe alt dispozitiv folosește **„Intră de pe alt dispozitiv”** cu același email.

### Recomandat după lansare
- Supabase → Authentication → **Attack Protection**: activează CAPTCHA, ca să nu se creeze conturi anonime în masă.
- Conturile de invitat fără niciun meci se pot șterge periodic (de exemplu cele mai vechi de 30 de zile).

## 3. Publicare pe site (GitHub Pages, gratuit)

1. Creează un repository pe GitHub și urcă proiectul (fără `node_modules`, `dist` și `.env`, care sunt deja în `.gitignore`).
2. **Settings → Pages → Source: GitHub Actions**.
3. La fiecare push pe `main`, jocul se construiește și se publică singur. Adresa apare în tab-ul **Actions** și în **Settings → Pages**.

Build manual: `npm run build` creează folderul `dist/` (asta e versiunea de urcat oriunde, inclusiv zip pentru portaluri).

## Hărțile
Fiecare meci generează o hartă nouă pornind de la un **seed** (un număr): același seed și același teren dau exact aceeași hartă. Asta e baza pentru multiplayer, unde serverul va trimite seed-ul tuturor jucătorilor.
- **Teren:** vară, toamnă, iarnă sau deșert (aleatoriu sau ales din meniu). Fiecare are culorile, copacii și apa lui. Iarna apa e înghețată, iar în deșert nu e râu, ci oaze.
- **Sate și drumuri:** 2–4 sate, legate între ele și de poarta bazei prin drumuri de pământ. Pe drum te miști cu 20% mai repede. Unde drumul trece peste apă se construiește automat un pod.
- **Teren greu:** nisip moale, noroi, zăpadă adâncă sau dune, unde mergi cu 40% mai încet (tancul cu 30%). Prin apă mergi cu 55% mai încet, pe gheață cu 20%.
- O hartă anume se poate rejuca din adresă: `?seed=4242&biome=winter`. Seed-ul apare în meniul de pauză și la finalul meciului.

## Campania

- Două moduri în meniu: **Campanie** și **Battle Royale**. XP-ul și gradele vin din amândouă.
- 10 misiuni gândite, apoi misiuni generate la nesfârșit (src/campaign.js), tot mai grele:
  1–2 eliminare (10, 15 inamici) · 3 documente secrete + extragere · 4 sabotaj antene · 5 bomba îngropată + tancul inamic ·
  6 comandantul · 7 turelele avanpostului · 8 ține steagul · 9 eliminare 20 · 10 turele + comandant.
- Inamicii păzesc obiectivele sau patrulează; dacă te văd sau aud împușcături, alertează echipa.
- Plata pe misiune: 200 + 150 × nivel. Banii se cheltuie în cartierul general:
  teren → jeep → baracă → radio / infirmerie / armurerie → mitralieră, poligon, sprijin aerian, buncăr, depozit de rachete, heliport,
  apoi antrenamente fără limită (prețul crește de 1,5 ori pe nivel). Fiecare cumpărătură dă un bonus în misiuni.
- Totul se salvează pe server (bag.campaign); banii și XP-ul se calculează în bag.complete_mission și bag.buy_item.
  Dacă schimbi recompensele sau prețurile în src/campaign.js, schimbă-le și în supabase/schema.sql.

## Telefon

- Joystick-ul din stânga te mișcă. Pui degetul pe hartă: soldatul se întoarce acolo și trage cât ții apăsat.
- Grenada și lovitura aeriană merg spre ultimul loc atins.

## Reguli de progres

- **XP pe meci:** participare 20, supraviețuire 1 la 10 secunde, eliminare 50, jucător real eliminat 100, victorie 300 / top 3: 100 / prima jumătate (top 10 la peste 20 de jucători): 50, hartă 25, lansatorul de rachete dezgropat 50, turelă 40, tanc furat 30. Maximum 1.000 XP pe meci.
- **Penalizare** (doar dacă ai terminat în a doua jumătate a clasamentului): mort sub 2 minute −60, sub 4 minute −30, dezertare (ieșire din meci) −90. Recruții (Soldat–Caporal) nu sunt penalizați, subofițerii 50%, ofițerii 100%, generalii 150%.
- **Protecția gradului:** nu cobori sub un grad câștigat. Generalii pot pierde doar stelele.
- **18 grade**, de la Soldat (0 XP) la General (250.000 XP, cam 1.000 de meciuri), apoi până la 5 stele de general (+50.000 XP fiecare).
- Calculul se face și în browser (pentru afișare), și pe server (`submit_match`), unde se plafonează valorile primite. Valoarea serverului e cea care contează.

## Partea legală
- **Operator:** datele (nume, email de contact) sunt în `src/legal.js`. Când ai un email de contact, completează `email: '...'` și publică din nou.
- În meniu și în Profil sunt linkuri către **Confidențialitate**, **Termeni** și **Credite** (EN/RO).
- **Ștergerea contului:** Profil → Șterge contul (două apăsări). Pe server rulează `bag.delete_my_account()`, care șterge profilul, meciurile și contul de login.
- **Filtru de nume:** numele jignitoare sunt refuzate atât în joc, cât și pe server (`bag.name_ok`).
- **Vârsta:** pentru salvarea cu email, jucătorul confirmă că are cel puțin 16 ani sau acordul unui părinte.
- **Fonturile** sunt incluse în joc (pachetele `@fontsource`), deci nu se mai trimite adresa IP a jucătorului la Google.
- După orice actualizare a `supabase/schema.sql`, rulează din nou tot fișierul în SQL Editor (e sigur, nu pierde date) și verifică în **Data API → Exposed functions** că funcțiile noi sunt expuse.

## Urmează (Faza 2)
Multiplayer cu 8–10 jucători reali pe meci (Node.js + Colyseus), cu serverul de joc care decide loviturile, XP-ul pentru eliminările reale și clasamentul doar din meciuri multiplayer.
