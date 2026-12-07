/* Traduceri: engleza e implicită, româna se alege din meniu și se ține minte în browser. */
const DICT = {
  en: {
    'lang.name': 'English',
    'you': 'You',
    'base.label': 'NEUTRAL BASE · GUARDED',
    'turret.name': 'Base turret',
    'w.pistol': 'Pistol', 'w.smg': 'SMG', 'w.shotgun': 'Shotgun', 'w.rifle': 'Assault rifle', 'w.sniper': 'Sniper rifle', 'w.javelin': 'Rocket launcher',

    'feed.tankDestroyed': 'The tank was destroyed!',
    'feed.turretDown': 'Turret destroyed · {n} left',
    'feed.allTurrets': 'All base turrets destroyed!',
    'feed.mapFound': 'You found the secret map!',
    'feed.cache': 'You dug up the rocket launcher!',
    'feed.youKilledBy': '{a} eliminated you',
    'feed.youZone': 'You died outside the zone',
    'feed.youKilled': 'You eliminated {b}',
    'feed.killed': '{a} eliminated {b}',
    'feed.zone': '{b} died outside the zone',

    'loot.rockets': '+{n} rockets', 'loot.ammo': '+{n} rounds',
    'loot.javelin': 'Rocket launcher · {n} rockets (key 3)',
    'loot.grenades': '+{n} grenades', 'loot.grenade': '+{n} grenade',
    'loot.map': 'Secret map!', 'loot.medkit': 'Medkit', 'loot.vest': 'Body armor',

    'float.nothing': 'Nothing new',
    'float.mapHint': 'Find the red X on the minimap and dig there (F)',
    'float.cache': 'Secret cache! Open the bag (E)',
    'float.tank': 'You stole the tank!',
    'float.holeDone': 'Foxhole ready. Stand still to hide.',
    'float.heal': '+50 health', 'float.noGrenades': 'No grenades',
    'float.inHole': 'Already in a foxhole', 'float.noDigWater': "You can't dig in water",

    'hud.alive': 'alive', 'hud.kills': 'kills', 'hud.hp': '{n} health', 'hud.vest': '{n} armor',
    'hud.medkits': 'Medkits:', 'hud.grenades': 'Grenades:', 'hud.shovel': 'Shovel', 'hud.dig': 'dig a foxhole',
    'hud.reloading': 'reloading…', 'hud.slotFree': 'Empty slot', 'hud.slotEmpty1': 'find a bag', 'hud.slotEmpty2': 'anti-tank rocket',
    'hud.jump': 'Jump now!', 'hud.pause': 'Pause', 'hud.minimap': 'Minimap',

    'goal.map': 'A secret map is hidden in one of the houses.',
    'goal.dig': 'You have the map: dig at the red X (F).',
    'goal.turrets': 'Destroy the base turrets and steal the tank.',
    'goal.cache': 'Take the launcher from the bag by the hole.',
    'msg.heli': 'The helicopter is crossing the map. Press Space or click to jump.',
    'msg.air': 'Steer the parachute with W A S D. Landing in {s} s',
    'msg.outZone': "You're outside the zone! Run to the circle.",
    'msg.turrets': 'The base turrets are firing at you! Only the rocket launcher can destroy them.',
    'msg.tank': 'Tank · armor {hp} / {max} · W/S drive, A/D turn, click fire, E exit',
    'msg.waterTank': 'The tank crosses water very slowly.',
    'msg.water': 'Wading through water: you move slower. Bridges are faster.',
    'msg.dig': 'Digging a foxhole… {p}% (moving stops you)',
    'msg.hidden': "You're hidden in the foxhole. Enemies only see you up close.",
    'msg.zoneWait': 'Zone closes in {t} · {goal}',
    'msg.zoneShrink': 'The zone is closing! Stay inside the circle.',
    'msg.zoneFinal': 'Final zone',
    'prompt.crate': 'E — open the crate', 'prompt.tankLocked': 'Tank locked: destroy all base turrets first',
    'float.tankLocked': 'The turrets still guard the tank',
    'msg.noLandBase': 'No landing inside the neutral base: the wind pushes you outside the fence.',
    'prompt.dig': 'F — dig here for the launcher', 'prompt.tank': 'E — get in the tank',
    'prompt.swap': 'E — take {w} (swap weapon)', 'prompt.bag': 'E — open the bag',

    'menu.tagline': 'Jump from the helicopter with just a pistol and a shovel. Find weapons, rocket launchers in crates and a buried cache, take out the turrets, steal the tank, be the last soldier standing, and climb from Private to General.',
    'menu.chooseMap': 'Choose the map',
    'tc.move': 'move', 'tc.aim': 'aim · push to fire', 'tc.use': 'use', 'tc.dig': 'dig', 'tc.nade': 'grenade',
    'tc.reload': 'Reload', 'tc.swap': 'Swap', 'tc.heal': 'Heal',
    'tc.rotate': 'Turn your phone sideways for a better view.',
    'menu.touchNote': 'On a phone: left stick moves, right stick aims and fires when pushed far. Buttons: E use (bags, tank, jump), F dig, G grenade. Best played sideways.',
    'menu.terrain': 'Terrain',
    'biome.random': 'Random', 'biome.summer': 'Summer', 'biome.autumn': 'Autumn', 'biome.winter': 'Winter', 'biome.desert': 'Desert',
    'map.info': 'Map: {biome} · {size} · seed {seed}',
    'msg.rough.summer': 'Soft sand: you move slower.', 'msg.rough.autumn': 'Deep mud: you move slower.',
    'msg.rough.winter': 'Deep snow: you move slower.', 'msg.rough.desert': 'Sand dunes: you move slower.',
    'msg.ice': 'Frozen water: the ice holds, but you move a little slower.',

    'size.mica': 'Small', 'size.medie': 'Medium', 'size.mare': 'Large',
    'size.mica.d': '10 opponents · quick fights', 'size.medie.d': '18 opponents · balanced', 'size.mare.d': '28 opponents · lots to explore',
    'menu.start': 'Board the helicopter', 'menu.profile': 'Profile', 'menu.leaderboard': 'Leaderboard',
    'keys.jump': '<kbd>Space</kbd>/<kbd>click</kbd> jump from the helicopter',
    'keys.move': '<kbd>W A S D</kbd> move / parachute / tank',
    'keys.aim': '<kbd>Mouse</kbd> aim, <kbd>click</kbd> shoot',
    'keys.use': '<kbd>E</kbd> open a bag / enter the tank',
    'keys.dig': '<kbd>F</kbd> dig a foxhole with the shovel',
    'keys.nade': '<kbd>G</kbd> throw a grenade at the cursor',
    'keys.switch': '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>Q</kbd> switch weapon (3 = rocket launcher)',
    'keys.misc': '<kbd>R</kbd> reload · <kbd>H</kbd> medkit',
    'keys.pause': '<kbd>Esc</kbd> pause',
    'menu.note': 'Every match builds a new map: villages linked by roads (faster), rivers, lakes and rough ground (slower). Stand still in a foxhole to hide: enemies only spot you up close and bullets hurt much less. Keyboard and mouse for now.',

    'pause.title': 'Paused', 'pause.text': 'The game is paused. Press Esc or the button below to continue.',
    'pause.resume': 'Continue', 'pause.quit': 'Quit to menu',
    'pause.quitWarn': 'Leaving now counts as a desertion and costs XP.',

    'end.win': 'Victory!', 'end.lose': 'You were eliminated',
    'end.winSub': 'The last soldier standing on the map.',
    'end.loseSub': 'Next time grab a better weapon before the first fights, dig in, or steal the tank from the neutral base.',
    'end.place': 'place', 'end.kills': 'kills', 'end.time': 'time survived',
    'end.again': 'Play again', 'end.menu': 'Choose another map',
    'end.xpTitle': 'Service record', 'end.total': 'Total', 'end.saving': 'Saving your record…',
    'end.promoted': 'Promoted to {rank}!', 'end.demoted': 'Lost a star: {rank}',
    'end.floor': 'Rank protection: you never drop below a rank you earned.',
    'end.next': '{xp} XP to {rank}', 'end.max': 'Highest rank reached',
    'end.local': 'Saved on this device. Connect the server for the global leaderboard.',
    'end.err': "Couldn't reach the server. Your result was not counted.",
    'end.quit': 'You left the match early.',

    'xp.part': 'Participation', 'xp.surv': 'Survival ({s})', 'xp.kills': 'Eliminations × {n}', 'xp.realKills': 'Players eliminated × {n}',
    'xp.win': 'Victory', 'xp.top3': 'Top 3', 'xp.top10': 'Top 10', 'xp.topHalf': 'Top half',
    'xp.map': 'Secret map found', 'xp.cache': 'Rocket launcher dug up', 'xp.turrets': 'Turrets destroyed × {n}', 'xp.tank': 'Tank stolen',
    'xp.cap': 'Match cap (max 1,000 XP)',
    'xp.penEarly': 'Died in under 2 minutes', 'xp.penMid': 'Died in under 4 minutes', 'xp.penQuit': 'Deserted the match',
    'xp.rookie': 'Recruit: no death penalty until Sergeant',

    'prof.title': 'Soldier profile', 'prof.name': 'Call sign', 'prof.save': 'Save',
    'prof.nameRules': '3–16 characters: letters, digits, _ - .',
    'prof.nameTaken': 'That name is taken.', 'prof.nameSaved': 'Name saved.', 'prof.nameBad': 'Use 3–16 letters, digits, _ - .',
    'prof.matches': 'matches', 'prof.wins': 'wins', 'prof.kills': 'kills', 'prof.xp': 'total XP',
    'prof.nameBlocked': 'That name is not allowed. Choose another one.',
    'acc.age': 'I am 16 or older, or I have permission from a parent or guardian.',
    'acc.ageNeeded': 'Please confirm your age first.',
    'acc.delete': 'Delete account', 'acc.deleteConfirm': 'Tap again to delete everything (profile, rank, matches, email)',
    'acc.deleted': 'Account deleted. You are playing as a new guest.', 'acc.deleteErr': "Couldn't delete the account. Try again later.",
    'legal.title': 'Legal', 'legal.privacy': 'Privacy', 'legal.terms': 'Terms', 'legal.credits': 'Credits',
    'prof.ladder': 'All ranks', 'prof.close': 'Close',
    'acc.title': 'Account',
    'acc.local': 'Offline mode: your progress is stored only in this browser.',
    'acc.guest': 'Guest account: progress is saved on this device. Add your email to keep it on any device.',
    'acc.email': 'Saved with {email}. Your progress follows you on any device.',
    'acc.emailPh': 'your@email.com',
    'acc.saveEmail': 'Save progress with email', 'acc.loginEmail': 'Log in on another device', 'acc.signOut': 'Sign out',
    'acc.sentSave': 'Check your inbox and click the link to confirm.',
    'acc.sentLogin': 'Check your inbox for the login link.',
    'acc.err': 'Something went wrong. Check the address and try again.',
    'acc.errRate': 'Too many emails were sent in a short time. Wait a while (up to an hour) and try again.',
    'acc.errExists': 'This email already has an account. Use “Log in on another device” to load that progress.',
    'acc.errNoAccount': 'No account uses this email yet. Use “Save progress with email” first.',

    'lb.title': 'Leaderboard', 'lb.all': 'All time', 'lb.week': 'This week', 'lb.wins': 'Wins', 'lb.kills': 'Kills',
    'lb.player': 'Soldier', 'lb.v.all': 'XP', 'lb.v.week': 'XP', 'lb.v.wins': 'Wins', 'lb.v.kills': 'Kills',
    'lb.local': 'The global leaderboard appears once the game is connected to its server. For now you only see yourself.',
    'lb.loading': 'Loading…', 'lb.empty': 'No results yet. Be the first!', 'lb.mine': 'Your position: #{pos}',
    'lb.week.note': 'Weekly XP counts gains minus penalties and resets every Monday.'
  },
  ro: {
    'lang.name': 'Română',
    'you': 'Tu',
    'base.label': 'BAZĂ NEUTRĂ · PĂZITĂ',
    'turret.name': 'Turela bazei',
    'w.pistol': 'Pistol', 'w.smg': 'Pistol-mitralieră', 'w.shotgun': 'Pușcă cu alice', 'w.rifle': 'Pușcă de asalt', 'w.sniper': 'Lunetă', 'w.javelin': 'Lansator de rachete',

    'feed.tankDestroyed': 'Tancul a fost distrus!',
    'feed.turretDown': 'Turelă distrusă · mai sunt {n}',
    'feed.allTurrets': 'Toate turelele bazei au fost distruse!',
    'feed.mapFound': 'Ai găsit harta secretă!',
    'feed.cache': 'Ai dezgropat lansatorul de rachete!',
    'feed.youKilledBy': '{a} te-a eliminat',
    'feed.youZone': 'Ai murit în afara zonei',
    'feed.youKilled': 'L-ai eliminat pe {b}',
    'feed.killed': '{a} l-a eliminat pe {b}',
    'feed.zone': '{b} a murit în afara zonei',

    'loot.rockets': '+{n} rachete', 'loot.ammo': '+{n} gloanțe',
    'loot.javelin': 'Lansator de rachete · {n} rachete (tasta 3)',
    'loot.grenades': '+{n} grenade', 'loot.grenade': '+{n} grenadă',
    'loot.map': 'Harta secretă!', 'loot.medkit': 'Trusă medicală', 'loot.vest': 'Vestă antiglonț',

    'float.nothing': 'Nimic nou',
    'float.mapHint': 'Caută X-ul roșu pe minihartă și sapă acolo (F)',
    'float.cache': 'Ascunzătoarea secretă! Deschide geanta (E)',
    'float.tank': 'Ai furat tancul!',
    'float.holeDone': 'Groapa e gata. Stai nemișcat ca să te ascunzi.',
    'float.heal': '+50 viață', 'float.noGrenades': 'Nu ai grenade',
    'float.inHole': 'Ești deja într-o groapă', 'float.noDigWater': 'Nu poți săpa în apă',

    'hud.alive': 'în viață', 'hud.kills': 'eliminări', 'hud.hp': '{n} viață', 'hud.vest': '{n} vestă',
    'hud.medkits': 'Truse:', 'hud.grenades': 'Grenade:', 'hud.shovel': 'Lopată', 'hud.dig': 'sapă groapă',
    'hud.reloading': 'reîncarcă…', 'hud.slotFree': 'Slot liber', 'hud.slotEmpty1': 'caută o geantă', 'hud.slotEmpty2': 'rachetă antitanc',
    'hud.jump': 'Sari acum!', 'hud.pause': 'Pauză', 'hud.minimap': 'Minihartă',

    'goal.map': 'Într-o casă e ascunsă o hartă secretă.',
    'goal.dig': 'Ai harta: sapă la X-ul roșu (F).',
    'goal.turrets': 'Distruge turelele bazei și fură tancul.',
    'goal.cache': 'Ia lansatorul din geanta de la groapă.',
    'msg.heli': 'Elicopterul traversează harta. Apasă Space sau clic ca să sari.',
    'msg.air': 'Dirijezi parașuta cu W A S D. Aterizezi în {s} s',
    'msg.outZone': 'Ești în afara zonei! Fugi spre cerc.',
    'msg.turrets': 'Turelele bazei trag în tine! Doar lansatorul de rachete le poate distruge.',
    'msg.tank': 'Tanc · blindaj {hp} / {max} · W/S mers, A/D rotire, clic tun, E ieși',
    'msg.waterTank': 'Tancul trece prin apă foarte încet.',
    'msg.water': 'Treci prin apă: te miști mai încet. Pe pod mergi normal.',
    'msg.dig': 'Sapi o groapă… {p}% (dacă te miști, te oprești)',
    'msg.hidden': 'Ești ascuns în groapă. Te văd doar de foarte aproape.',
    'msg.zoneWait': 'Zona se strânge în {t} · {goal}',
    'msg.zoneShrink': 'Zona se strânge! Rămâi în interiorul cercului.',
    'msg.zoneFinal': 'Zona finală',
    'prompt.crate': 'E — deschide lada', 'prompt.tankLocked': 'Tanc blocat: distruge întâi toate turelele bazei',
    'float.tankLocked': 'Turelele încă păzesc tancul',
    'msg.noLandBase': 'Nu poți ateriza în baza neutră: vântul te împinge în afara gardului.',
    'prompt.dig': 'F — sapă aici după lansator', 'prompt.tank': 'E — urcă în tanc',
    'prompt.swap': 'E — ia {w} (schimbi arma)', 'prompt.bag': 'E — deschide geanta',

    'menu.tagline': 'Sari din elicopter doar cu un pistol și o lopățică. Găsești arme, lansatoare de rachete în lăzi și o ascunzătoare îngropată, distrugi turelele, furi tancul, rămâi ultimul soldat în picioare și urci în grad de la Soldat la General.',
    'menu.chooseMap': 'Alege harta',
    'tc.move': 'mișcare', 'tc.aim': 'țintă · împinge ca să tragi', 'tc.use': 'folosește', 'tc.dig': 'sapă', 'tc.nade': 'grenadă',
    'tc.reload': 'Reîncarcă', 'tc.swap': 'Armă', 'tc.heal': 'Trusă',
    'tc.rotate': 'Întoarce telefonul pe orizontală pentru o imagine mai bună.',
    'menu.touchNote': 'Pe telefon: joystick-ul stâng te mișcă, cel drept țintește și trage când îl împingi mult. Butoane: E folosește (genți, tanc, săritura), F sapă, G grenadă. Se joacă cel mai bine cu telefonul pe orizontală.',
    'menu.terrain': 'Teren',
    'biome.random': 'Aleatoriu', 'biome.summer': 'Vară', 'biome.autumn': 'Toamnă', 'biome.winter': 'Iarnă', 'biome.desert': 'Deșert',
    'map.info': 'Harta: {biome} · {size} · seed {seed}',
    'msg.rough.summer': 'Nisip moale: te miști mai încet.', 'msg.rough.autumn': 'Noroi adânc: te miști mai încet.',
    'msg.rough.winter': 'Zăpadă adâncă: te miști mai încet.', 'msg.rough.desert': 'Dune de nisip: te miști mai încet.',
    'msg.ice': 'Apă înghețată: gheața te ține, dar te miști puțin mai încet.',

    'size.mica': 'Mică', 'size.medie': 'Medie', 'size.mare': 'Mare',
    'size.mica.d': '10 adversari · lupte rapide', 'size.medie.d': '18 adversari · echilibrată', 'size.mare.d': '28 adversari · multă explorare',
    'menu.start': 'Urcă în elicopter', 'menu.profile': 'Profil', 'menu.leaderboard': 'Clasament',
    'keys.jump': '<kbd>Space</kbd>/<kbd>clic</kbd> sari din elicopter',
    'keys.move': '<kbd>W A S D</kbd> mișcare / parașută / tanc',
    'keys.aim': '<kbd>Mouse</kbd> ținești, <kbd>clic</kbd> tragi',
    'keys.use': '<kbd>E</kbd> deschide geanta / urcă în tanc',
    'keys.dig': '<kbd>F</kbd> sapă o groapă cu lopata',
    'keys.nade': '<kbd>G</kbd> aruncă o grenadă spre cursor',
    'keys.switch': '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>Q</kbd> schimbă arma (3 = lansator)',
    'keys.misc': '<kbd>R</kbd> reîncarcă · <kbd>H</kbd> trusă medicală',
    'keys.pause': '<kbd>Esc</kbd> pauză',
    'menu.note': 'Fiecare meci construiește o hartă nouă: sate legate prin drumuri (mai rapide), râuri, lacuri și teren greu (mai încet). Ca să te ascunzi, stai nemișcat în groapă: adversarii te văd doar de foarte aproape, iar gloanțele te rănesc mult mai puțin. Deocamdată pentru tastatură și mouse.',

    'pause.title': 'Pauză', 'pause.text': 'Jocul e oprit. Apasă Esc sau butonul de mai jos ca să continui.',
    'pause.resume': 'Continuă', 'pause.quit': 'Ieși în meniu',
    'pause.quitWarn': 'Dacă ieși acum, contează ca dezertare și pierzi XP.',

    'end.win': 'Victorie!', 'end.lose': 'Ai fost eliminat',
    'end.winSub': 'Ultimul soldat rămas în picioare pe hartă.',
    'end.loseSub': 'Data viitoare caută o armă mai bună înainte de primele lupte, sapă o groapă sau fură tancul din baza neutră.',
    'end.place': 'locul ocupat', 'end.kills': 'eliminări', 'end.time': 'timp supraviețuit',
    'end.again': 'Joacă din nou', 'end.menu': 'Alege altă hartă',
    'end.xpTitle': 'Foaia matricolă', 'end.total': 'Total', 'end.saving': 'Se salvează rezultatul…',
    'end.promoted': 'Ai fost avansat la gradul de {rank}!', 'end.demoted': 'Ai pierdut o stea: {rank}',
    'end.floor': 'Protecția gradului: nu cobori niciodată sub un grad câștigat.',
    'end.next': 'Încă {xp} XP până la {rank}', 'end.max': 'Ai atins gradul maxim',
    'end.local': 'Salvat pe acest dispozitiv. Conectează serverul pentru clasamentul general.',
    'end.err': 'Nu am putut contacta serverul. Rezultatul nu a fost înregistrat.',
    'end.quit': 'Ai părăsit meciul înainte de final.',

    'xp.part': 'Participare', 'xp.surv': 'Supraviețuire ({s})', 'xp.kills': 'Eliminări × {n}', 'xp.realKills': 'Jucători eliminați × {n}',
    'xp.win': 'Victorie', 'xp.top3': 'Top 3', 'xp.top10': 'Top 10', 'xp.topHalf': 'Prima jumătate',
    'xp.map': 'Hartă secretă găsită', 'xp.cache': 'Lansator dezgropat', 'xp.turrets': 'Turele distruse × {n}', 'xp.tank': 'Tanc furat',
    'xp.cap': 'Limită pe meci (max. 1.000 XP)',
    'xp.penEarly': 'Mort în mai puțin de 2 minute', 'xp.penMid': 'Mort în mai puțin de 4 minute', 'xp.penQuit': 'Dezertare din meci',
    'xp.rookie': 'Recrut: fără penalizare la moarte până la Sergent',

    'prof.title': 'Profilul soldatului', 'prof.name': 'Nume de cod', 'prof.save': 'Salvează',
    'prof.nameRules': '3–16 caractere: litere, cifre, _ - .',
    'prof.nameTaken': 'Numele e deja folosit.', 'prof.nameSaved': 'Nume salvat.', 'prof.nameBad': 'Folosește 3–16 litere, cifre, _ - .',
    'prof.matches': 'meciuri', 'prof.wins': 'victorii', 'prof.kills': 'eliminări', 'prof.xp': 'XP total',
    'prof.nameBlocked': 'Numele nu este permis. Alege altul.',
    'acc.age': 'Am cel puțin 16 ani sau am acordul unui părinte ori tutore.',
    'acc.ageNeeded': 'Confirmă întâi vârsta.',
    'acc.delete': 'Șterge contul', 'acc.deleteConfirm': 'Apasă din nou ca să ștergi tot (profil, grad, meciuri, email)',
    'acc.deleted': 'Contul a fost șters. Joci acum ca invitat nou.', 'acc.deleteErr': 'Nu am putut șterge contul. Încearcă mai târziu.',
    'legal.title': 'Informații legale', 'legal.privacy': 'Confidențialitate', 'legal.terms': 'Termeni', 'legal.credits': 'Credite',
    'prof.ladder': 'Toate gradele', 'prof.close': 'Închide',
    'acc.title': 'Cont',
    'acc.local': 'Mod local: progresul e salvat doar în acest browser.',
    'acc.guest': 'Cont de invitat: progresul e salvat pe acest dispozitiv. Adaugă emailul ca să-l ai pe orice dispozitiv.',
    'acc.email': 'Salvat cu {email}. Progresul te urmează pe orice dispozitiv.',
    'acc.emailPh': 'emailul@tau.ro',
    'acc.saveEmail': 'Salvează progresul cu email', 'acc.loginEmail': 'Intră de pe alt dispozitiv', 'acc.signOut': 'Deconectare',
    'acc.sentSave': 'Verifică emailul și apasă pe link ca să confirmi.',
    'acc.sentLogin': 'Verifică emailul: ți-am trimis linkul de intrare.',
    'acc.err': 'Ceva n-a mers. Verifică adresa și încearcă din nou.',
    'acc.errRate': 'S-au trimis prea multe emailuri într-un timp scurt. Așteaptă puțin (până la o oră) și încearcă din nou.',
    'acc.errExists': 'Emailul are deja un cont. Folosește „Intră de pe alt dispozitiv” ca să încarci acel progres.',
    'acc.errNoAccount': 'Niciun cont nu folosește încă acest email. Folosește întâi „Salvează progresul cu email”.',

    'lb.title': 'Clasament', 'lb.all': 'General', 'lb.week': 'Săptămâna asta', 'lb.wins': 'Victorii', 'lb.kills': 'Eliminări',
    'lb.player': 'Soldat', 'lb.v.all': 'XP', 'lb.v.week': 'XP', 'lb.v.wins': 'Victorii', 'lb.v.kills': 'Eliminări',
    'lb.local': 'Clasamentul general apare după ce jocul e conectat la server. Deocamdată te vezi doar pe tine.',
    'lb.loading': 'Se încarcă…', 'lb.empty': 'Încă nu sunt rezultate. Fii primul!', 'lb.mine': 'Poziția ta: #{pos}',
    'lb.week.note': 'XP-ul săptămânal adună câștigurile minus penalizările și se resetează în fiecare luni.'
  }
};

function load() { try { return localStorage.getItem('bag.lang'); } catch (e) { return null; } }
let lang = load() === 'ro' ? 'ro' : 'en';
const listeners = new Set();

export const getLang = () => lang;
export const locale = () => (lang === 'ro' ? 'ro-RO' : 'en-US');
export const num = n => Number(n).toLocaleString(locale());

export function t(key, vars) {
  let s = DICT[lang][key] ?? DICT.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

export function setLang(l) {
  lang = l === 'ro' ? 'ro' : 'en';
  try { localStorage.setItem('bag.lang', lang); } catch (e) { /* fără stocare: limba rămâne doar pentru sesiunea curentă */ }
  document.documentElement.lang = lang;
  applyStatic();
  listeners.forEach(fn => fn(lang));
}
export const onLang = fn => listeners.add(fn);

/* textele fixe din HTML: data-i18n = text simplu, data-i18n-html = text din dicționar cu <kbd>, data-i18n-ph = placeholder */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}
