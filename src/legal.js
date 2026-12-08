/* Datele operatorului și textele legale (EN/RO).
   Când ai un email de contact, completează-l mai jos la `email` și publică din nou. */
export const LEGAL = {
  owner: 'stefanp',
  project: 'PASGames Studios',
  email: 'pasgamesstudio@proton.me',
  updated: '2026-12-07',
  authority: { ro: 'Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (ANSPDCP), www.dataprotection.ro', en: 'the Romanian data protection authority (ANSPDCP), www.dataprotection.ro' }
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const contact = l => LEGAL.email
  ? `<a href="mailto:${esc(LEGAL.email)}">${esc(LEGAL.email)}</a>`
  : (l === 'ro' ? '<em>adresa de email de contact va fi publicată în curând</em>' : '<em>a contact email address will be published soon</em>');

const PRIVACY = {
  en: l => `
<p class="upd">Last updated: ${LEGAL.updated}</p>
<h4>Who is responsible</h4>
<p>Become a General is made by <b>${esc(LEGAL.owner)}</b>, an independent developer acting as a private individual. “${esc(LEGAL.project)}” is a project name, not a company. Contact: ${contact(l)}.</p>
<h4>What data we use</h4>
<ul>
<li><b>Guest account:</b> a random player ID and the call sign you play under. No email is needed to play.</li>
<li><b>Game data:</b> your matches (date, map, place, eliminations, time survived), XP, rank, wins and kills.</li>
<li><b>Email (optional):</b> only if you choose “Save progress with email”, so you can sign in on other devices.</li>
<li><b>Technical data:</b> your IP address and browser details appear in the logs of the services that host the game and its database, for security and abuse prevention.</li>
<li><b>Stored in your browser:</b> your language choice, your sign-in session and, in offline mode, your local profile. These are needed for the game to work and are not used for tracking.</li>
</ul>
<h4>Why</h4>
<p>To run the game, your account, your progress and the leaderboard (the service you ask for), and to keep the game secure and fair (legitimate interest). We do not sell your data and the game currently shows no ads and uses no tracking or advertising cookies. If that changes, we will ask for your consent first.</p>
<h4>What is public</h4>
<p>Your call sign, rank, XP, wins and kills appear on the public leaderboard. Your email is never shown.</p>
<h4>Who processes it for us</h4>
<p><b>Supabase</b> (database and sign-in, hosted in the EU), <b>GitHub Pages</b> (website hosting) and, once enabled, an email delivery service for sign-in links. Some of these providers are based outside the EU and work under the safeguards required by the GDPR, such as Standard Contractual Clauses.</p>
<h4>How long</h4>
<p>As long as your account exists. You can delete it at any time in <b>Profile → Delete account</b>, which removes your account, call sign, email and match history. Guest accounts with no activity for 12 months may be deleted.</p>
<h4>Children</h4>
<p>The game contains stylised combat and is recommended for ages 12+. To add an email you must be at least 16, or have permission from a parent or guardian.</p>
<h4>Your rights</h4>
<p>You can ask to access, correct, delete or export your data, to restrict or object to its use, by writing to the contact above. You can also complain to ${LEGAL.authority.en}.</p>`,
  ro: l => `
<p class="upd">Ultima actualizare: ${LEGAL.updated}</p>
<h4>Cine răspunde</h4>
<p>Become a General este realizat de <b>${esc(LEGAL.owner)}</b>, dezvoltator independent, persoană fizică. „${esc(LEGAL.project)}” este numele proiectului, nu o societate. Contact: ${contact(l)}.</p>
<h4>Ce date folosim</h4>
<ul>
<li><b>Contul de invitat:</b> un ID de jucător generat aleatoriu și numele de cod sub care joci. Nu ai nevoie de email ca să joci.</li>
<li><b>Datele de joc:</b> meciurile tale (data, harta, locul, eliminările, timpul supraviețuit), XP-ul, gradul, victoriile și eliminările.</li>
<li><b>Emailul (opțional):</b> doar dacă alegi „Salvează progresul cu email”, ca să poți intra de pe alte dispozitive.</li>
<li><b>Date tehnice:</b> adresa IP și detalii despre browser apar în jurnalele serviciilor care găzduiesc jocul și baza de date, pentru securitate și prevenirea abuzurilor.</li>
<li><b>Salvate în browserul tău:</b> limba aleasă, sesiunea de autentificare și, în modul local, profilul local. Sunt necesare ca jocul să funcționeze și nu sunt folosite pentru urmărire.</li>
</ul>
<h4>De ce</h4>
<p>Ca să funcționeze jocul, contul, progresul și clasamentul (serviciul pe care îl ceri) și ca jocul să rămână sigur și corect (interes legitim). Nu vindem datele, iar jocul nu afișează în prezent reclame și nu folosește cookie-uri de urmărire sau de publicitate. Dacă acest lucru se schimbă, îți vom cere întâi acordul.</p>
<h4>Ce este public</h4>
<p>Numele de cod, gradul, XP-ul, victoriile și eliminările apar în clasamentul public. Emailul nu este afișat niciodată.</p>
<h4>Cine le prelucrează pentru noi</h4>
<p><b>Supabase</b> (baza de date și autentificarea, găzduite în UE), <b>GitHub Pages</b> (găzduirea site-ului) și, când va fi activat, un serviciu de trimitere a emailurilor de autentificare. Unii furnizori au sediul în afara UE și lucrează cu garanțiile cerute de GDPR, cum ar fi clauzele contractuale standard.</p>
<h4>Cât timp</h4>
<p>Cât timp există contul. Îl poți șterge oricând din <b>Profil → Șterge contul</b>: se șterg contul, numele de cod, emailul și istoricul meciurilor. Conturile de invitat fără activitate timp de 12 luni pot fi șterse.</p>
<h4>Copii</h4>
<p>Jocul conține lupte stilizate și este recomandat de la 12 ani. Ca să adaugi un email trebuie să ai cel puțin 16 ani sau acordul unui părinte ori tutore.</p>
<h4>Drepturile tale</h4>
<p>Poți cere acces la date, corectarea, ștergerea sau exportul lor, restricționarea sau opoziția la prelucrare, scriind la adresa de contact de mai sus. Poți depune și o plângere la ${LEGAL.authority.ro}.</p>`
};

const TERMS = {
  en: () => `
<p class="upd">Last updated: ${LEGAL.updated}</p>
<ul>
<li>Become a General is free to play and provided “as is”, without guarantees that it will always be available or free of bugs.</li>
<li><b>Play fair:</b> no cheating, bots, exploits, or tampering with the game or its server. Results obtained this way may be removed.</li>
<li><b>Call signs</b> must not be offensive or hateful and must not impersonate other people. We may rename or remove accounts that break these rules.</li>
<li>Leaderboards may be reset and game rules may change as the game develops.</li>
<li>The game, its code and graphics belong to ${esc(LEGAL.owner)}. Third-party components are listed under Credits.</li>
<li>To the extent the law allows, we are not liable for indirect damages or loss of progress.</li>
<li>Romanian law applies.</li>
</ul>`,
  ro: () => `
<p class="upd">Ultima actualizare: ${LEGAL.updated}</p>
<ul>
<li>Become a General este gratuit și este oferit „ca atare”, fără garanția că va fi mereu disponibil sau fără erori.</li>
<li><b>Joc corect:</b> fără trișare, boți, exploatarea erorilor sau modificarea jocului ori a serverului. Rezultatele obținute așa pot fi șterse.</li>
<li><b>Numele de cod</b> nu trebuie să fie jignitoare sau instigatoare la ură și nu trebuie să imite alte persoane. Conturile care încalcă aceste reguli pot fi redenumite sau șterse.</li>
<li>Clasamentele pot fi resetate, iar regulile jocului se pot schimba pe măsură ce jocul evoluează.</li>
<li>Jocul, codul și grafica aparțin lui ${esc(LEGAL.owner)}. Componentele terților sunt enumerate la Credite.</li>
<li>În limita permisă de lege, nu răspundem pentru daune indirecte sau pierderea progresului.</li>
<li>Se aplică legea română.</li>
</ul>`
};

const CREDITS = {
  en: () => `
<p><b>Game design and development:</b> ${esc(LEGAL.owner)} (${esc(LEGAL.project)}).</p>
<p>All graphics and sounds are generated in code, made for this game.</p>
<h4>Open-source components</h4>
<ul>
<li><b>Phaser 3</b> game framework, © Richard Davey, Phaser Studio Inc., MIT License</li>
<li><b>supabase-js</b>, © Supabase, MIT License</li>
<li><b>Vite</b> build tool, © VoidZero Inc. and Vite contributors, MIT License</li>
<li><b>Black Ops One</b> font, © Sorkin Type (James Grieshaber), SIL Open Font License 1.1</li>
<li><b>Barlow Condensed</b> font, © The Barlow Project Authors, SIL Open Font License 1.1</li>
<li>Soldier, rock, crate, tree, box, rug, bed and house decor artwork: PASGames Studios (made with AI image tools)</li>
<li>Ground textures (Grass 004, Ground 037, Ground 048, Ground 080, Snow 006) from <b>ambientCG.com</b>, Creative Commons CC0 1.0</li>
</ul>
<p>The MIT License allows use, copying, modification and distribution of the software, provided the copyright notice and license are kept.</p>`,
  ro: () => `
<p><b>Concept și dezvoltare:</b> ${esc(LEGAL.owner)} (${esc(LEGAL.project)}).</p>
<p>Toată grafica și toate sunetele sunt generate din cod, create pentru acest joc.</p>
<h4>Componente open source</h4>
<ul>
<li><b>Phaser 3</b>, motor de joc, © Richard Davey, Phaser Studio Inc., licență MIT</li>
<li><b>supabase-js</b>, © Supabase, licență MIT</li>
<li><b>Vite</b>, unealtă de build, © VoidZero Inc. și contribuitorii Vite, licență MIT</li>
<li>Fontul <b>Black Ops One</b>, © Sorkin Type (James Grieshaber), SIL Open Font License 1.1</li>
<li>Fontul <b>Barlow Condensed</b>, © The Barlow Project Authors, SIL Open Font License 1.1</li>
<li>Desenele pentru soldați, pietre, lăzi, copaci, cutii, covoare, paturi și decor: PASGames Studios (realizate cu instrumente AI de imagine)</li>
<li>Texturile de teren (Grass 004, Ground 037, Ground 048, Ground 080, Snow 006) de pe <b>ambientCG.com</b>, Creative Commons CC0 1.0</li>
</ul>
<p>Licența MIT permite folosirea, copierea, modificarea și distribuirea programului, cu păstrarea notei de copyright și a licenței.</p>`
};

export function legalHTML(kind, lang) {
  const set = { privacy: PRIVACY, terms: TERMS, credits: CREDITS }[kind];
  return (set[lang] || set.en)(lang);
}
