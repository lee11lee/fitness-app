# Trainingsplan – Fitness-Web-App

Persönlicher Wochenplan als Web-App (PWA), läuft komplett im Browser und kostenlos auf GitHub Pages.

## Funktionen
- **Übungsbibliothek** mit 144 Übungen: Bilder, Ausgangsposition, Schritt-für-Schritt-Ausführung, „Darauf achten", häufige Fehler, YouTube-Link (Suche oder eigener eingebetteter Link). Eigene Übungen anlegbar.
- **Wochenplan** Mo–So mit Sätzen, Wiederholungen, Gewicht, Pause und Notiz pro Übung.
- **Wochen einzeln planen**: unten zwischen früheren, dieser und den nächsten sieben Wochen blättern. Der Coach ändert eine, mehrere oder alle acht Wochen auf einmal, eine leere Woche kannst du auch aus der Vorwoche kopieren. Am Montag rückt der vorbereitete Plan nach, frühere Wochen bleiben gespeichert.
- **Woche planen ohne Coach**: Die App stellt eine Woche selbst zusammen (`js/planner.js`), je Tag mit Geräten, ohne Geräte oder frei. Sie beachtet Beschwerden, Ziele, Erfahrung und Zeit aus „Über dich“ (`js/fit.js`) und den Sport der Woche. Jeder Tag lässt sich mit „Zeit und Geräte“ für ein Datum umstellen oder kürzen (`js/adapt.js`), der eigentliche Plan bleibt gemerkt.
- **Geführt**: Eine sanfte Stimme leitet durch Aufwärmen, Yoga und Dehnen (`js/training/guided.js`). Der Ablauf entsteht aus den Übungen des Tages, Gemini schreibt zu jeder Übung einmal einen Text und spricht ihn, die Aufnahme bleibt gespeichert, die 3D-Figur gleitet von Übung zu Übung (`js/flow3d.js`). Genaue Anleitungen mit links und rechts, passend zur Figur, stehen in `js/training/guided-cues.js`. Alle Ansagen werden vorab geladen; fehlt eine noch, bleibt man so lange in der Haltung. Ohne Gemini gibt es einfache Texte zum Mitlesen.
- **Balance**: stellt die letzten sieben Tage (nur Gemachtes) und die nächsten sieben (Plan) nebeneinander, je mit einer von vier Stufen (Einseitig, Lückenhaft, Solide, Rund), Balken und 3D-Figur in Grün, Gelb und Rot, und sagt in ein paar Sätzen, ob man etwas ändern muss (`js/rating.js`, `lastDays()` und `nextDays()` in `js/weeks.js`). Schlägt bis zu drei passende Übungen vor (`js/complement.js`), mit oder ohne Geräte, eintragbar auf heute, morgen oder einen anderen Tag (`js/dialogs/offers.js`). „Mit Coach besprechen“ schickt dem Coach, was fehlt, er antwortet mit eintragbaren Übungen. Zugeklappt darunter: Sätze je Muskel, Hinweise wie Drücken gegen Ziehen, im Expertenmodus Zahlen und Bewegungsmuster. Die Figur ist vorgerendert (`img/balance/`, neu bauen mit `node tools/balancefigur/bauen.js`).
- **Sport im Wochenplan**: Rund 50 Sportarten und Kurse oder eine eigene Sportart mit Dauer und Intensität eintragen. Die Belastung ist grob geschätzt (`js/sports.js`), zählt im Balance-Check mit (Sauna nicht, sie ist Erholung), zeigt passende Ausgleichsübungen, und der Coach plant drumherum. Vergangener Sport lässt sich im Plan und im Rückblick nachträglich abhaken oder ergänzen, der Rückblick rechnet ihn nach Dauer und Anstrengung bei den Muskeln mit.
- **Nachträglich abhaken**: vergessene Übungen und Sport an jedem vergangenen Tag, im Plan oder im Rückblick (`js/dialogs/log-dialog.js`).
- **Kurzer Ausgleich** (`js/counter.js`): „Kurz gegensteuern“ in der Balance für heute oder morgen, „+ Ausgleich“ an Sporttagen. Wählt nach fehlenden Wochensätzen, müden Muskeln, Sportart und Geräten, umschaltbar ohne oder mit Geräten, auf Wunsch nur Dehnen. „+ Kraft“, „+ Dehnen“ und „Aussuchen“ legen mehr dazu, „+ Mehr Ausgleich“ erweitert einen schon eingetragenen. Beschwerden aus „Über dich“ werden beachtet. Zählt in Balance und Verlauf, läuft im Programm aber nicht weiter.
- **Training-Modus**: Satz für Satz, Gewicht/Wdh. eintragen, Pausen-Timer. Beim ersten Satz einer Übung am Tag wird vorgelesen, wie man sich hinstellt und worauf man achten muss.
- **Freie Reihenfolge**: „Später“ schiebt die restlichen Sätze ans Ende, unter „Reihenfolge“ wählt man die nächste Übung. „Im Wechsel“ (`day.mix`, im Plan unter „Mehr“ oder nur heute im Training) macht reihum je einen Satz: schwere Übungen zuerst am Stück, Dehnen zum Schluss, halbe Pause zwischen verschiedenen Muskeln (`mixStage()` und `mixRest()` in `js/goals.js`, Ablauf in `js/training/session.js`).
- **3D-Vollbild im Training**: „Vollbild“ an der Figur zeigt sie groß, dazu nur Übungsliste, Satz, Wiederholungen, Gewicht und Zeit (`js/views/workout-full.js`). Bleibt über alle Übungen an, bis man es schließt.
- **Aufwärmen**: pro Tag eine kurze, zu den Muskeln passende Übungsliste (`js/warmup.js`), an reinen Sporttagen passend zur Sportart und ohne Geräte, dazu Aufwärmsätze vor einzelnen Übungen. Zählt nicht in Balance und Verlauf.
- **Startpläne und Teilen**: fertige Pläne (`js/plans.js`), Ganzkörpertage immer mit Kniebeuge, Hüftbeuge sowie Drücken und Ziehen horizontal und vertikal, Schweres zuerst mit Aufwärmsatz, eigener Plan als Link. Der Plan steckt hinter dem `#` im Link und geht an keinen Server.
- **Anstrengung (RPE)**: nach jedem Satz freiwillig ein Regler von 1 bis 10 mit Farbverlauf (`entry.rpe`, `effortSlider()` in `js/dialogs/history-dialog.js`). Bis 6 gilt als leicht, ab 9 als hart (`effort()` in `js/progress.js`). Alte Antworten in drei Stufen stehen weiter in `entry.feel`.
- **Steigerung und Rückblick**: Vorschlag fürs nächste Gewicht, wenn alle Sätze das obere Ziel erreicht haben, Kalender mit Wochenwerten und Bestwerten.
- **Erholung**: eigene Seite neben der Balance (`js/recovery.js`, `js/ui/recovery-page.js`). Zeigt an der 3D-Figur, welche Muskeln bereit sind: nach drei oder mehr Sätzen an einem Tag zwei Tage Pause, nach weniger einer, Sport zählt mit. Weist darauf hin, wenn ein Ruhetag fehlt oder derselbe Muskel an zwei Tagen hintereinander hart dran ist, und trägt Erholung wie Spazieren (`rest` in `js/sports.js`) an ruhigen Tagen ein. Der Coach kennt diesen Stand.
- **Entwicklung**: dritte Seite im Reiter „Balance“ für 4 Wochen, 12 Wochen oder ein Jahr (`js/development.js`, `js/ui/development-page.js`). Zeigt, wie oft man trainiert, das Trainingsvolumen je Woche (bewegtes Gewicht oder Sätze), das Trainingsgewicht je Übung als Kurve und was der Körper im Vergleich zum Zeitraum davor bekommt. Im Expertenmodus dazu Sätze je Muskel und im Verlauf jeder Übung eine Kurve mit geschätzter Maximalkraft.
- **3D-Figur**: `models/figur4.bin`, gebaut mit `tools/modell/muskeln.py` (Muskeln aus BodyParts3D, Ursprung und Ansatz, Schichten) und `node tools/modell/bauen.mjs`. `js/muscle-focus.js` legt je Übung Ziel- und Hilfsmuskeln fest. Im Expertenmodus zeigt ein Knopf nur den Zielmuskel oder die Schicht darüber.
- **Nach Muskel suchen**: Muskel an der Figur antippen (`js/dialogs/muscle-finder.js`, Bilder in `img/muskeln/`, neu bauen mit `node tools/balancefigur/bauen.js`), dann stehen Isolationsübungen vor Übungen für mehrere Muskeln (`isIsolation()` in `js/traits.js`). Im Expertenmodus dazu Fachnamen und Muskelanteile (`js/muscle-parts.js`). Isolationsübungen: `js/exercises-iso.js`, ihre 3D-Bewegungen: `js/motions3d-iso.js`.
- **Coach-Chat** mit Google Gemini (Standard, kostenloser Schlüssel von aistudio.google.com) oder Anthropic Claude (Opus 5.5, eigener API-Schlüssel): bewertet den Plan mit Profil, Balance-Check und Trainingsverlauf und kann einen neuen Plan vorschlagen, den man mit einem Tipp übernimmt. Schlüssel werden nur im Browser gespeichert. „Fehlerbericht kopieren“ (`js/coach/report.js`) sammelt bei einer falschen Antwort, was der Coach wusste, ohne Schlüssel und Profil.

- **Einseitige Übungen**: `js/exercises-single.js`, ihre 3D-Bewegungen in `js/motions3d-single.js`. Zusätzliche Felder dort: `category`, `contraction`, `tendon`, `unilateral`. Welche älteren Übungen einseitig sind, steht in `js/sides.js`. Links und rechts liegen im selben Satz des Protokolls unter `sides: { L: { reps, weight }, R: { reps, weight } }`, ältere Einträge ohne `sides` bleiben gültig. Der Vergleich der Seiten steht im Verlauf der Übung.
- **Muskelwissen**: Ursprung, Ansatz und Funktion (`js/anatomy.js`) sowie Bewegungstabelle und Regeln zum Ableiten von Übungen (`js/anatomy-coach.js`), abgeglichen mit DocCheck Flexikon und Kenhub. Beides bekommt der Coach mit jeder Anfrage.
- **Normal- und Expertenmodus**: umschaltbar in den Einstellungen (`isExpert()` in `js/store.js`). „Normal“ blendet Fachwerte aus (Trainingsziele, Aufwärmsätze und Supersätze einstellen, Hebel, Muskeldetails, Tabellen in Balance). Der Modus ändert nur die Anzeige, nie Plan oder Ablauf.

- **Testplan**: in den Einstellungen ein- und ausschaltbar (`js/test-mode.js`). Die App arbeitet dann in einer getrennten Ablage mit Beispieldaten (`js/test-data.js`), die echten Daten bleiben unberührt.

## iPhone und Audio im Hintergrund
- In Safari öffnen → Teilen → „Zum Home-Bildschirm".
- Sprachansagen kommen von Gemini (eigener Schlüssel) als Audiodatei und mischen sich mit laufender Musik. Sie brauchen die App im Vordergrund; deshalb hält die App den Bildschirm während des Trainings an.
- Der Pausen-Timer wird als Audiodatei abgespielt und piept auch bei gesperrtem iPhone. Dabei kann laufende Musik kurz pausieren (abschaltbar in den Einstellungen).

## Daten
Alles liegt im `localStorage` des Browsers. Über Einstellungen → Sichern/Wiederherstellen als JSON exportieren.

## Aufbau
Kein Build: Der Browser lädt `index.html`, die Dateien in `css/` und die ES-Module in `js/` direkt.

| Ort | Inhalt |
|---|---|
| `js/app.js` | Start der App, zeigt zuerst nur den Plan |
| `js/extras.js` | Alles andere (übrige Reiter und Fenster), lädt direkt danach |
| `js/*.js` | Daten und Rechenregeln ohne Anzeige: gespeicherter Zustand (`store.js`, `validate.js`), Wochen, Verlauf, Übungen, Pläne, Ziele, Balance, Ton, Stimme, 3D-Modell |
| `js/views/` | Die fünf Reiter, je eine Klasse |
| `js/dialogs/` | Alle Fenster |
| `js/ui/` | Bausteine der Oberfläche: Router, Aktionen, Fenster, Tippen, Wischen, Sortieren, Listen, Bilder |
| `js/training/` | Laufendes Training: Stand (`session.js`), Ablauf (`workout.js`), Ansagen, Haltetimer, geführter Teil (`guided*.js`) |
| `js/coach/` | Coach-Chat: Gespräch, Werkzeuge, Vorgaben, Verbindung zu Gemini |
| `js/system/` | Versionen und Offline-Speicher |

Vier Designs, umschaltbar in den Einstellungen: `css/style.css` ist Design 1 und die Grundlage, `css/design2.css` enthält nur, was in Design 2 und Mint anders ist, `css/palettes.css` die Farben von Mint (Aufbau wie Design 2) und Taubenblau (Aufbau wie Design 1). `js/ui/design.js` kennt alle Designs und die Wahl, sie liegt je Gerät unter `fitnessapp.design`. Farben der 3D-Figur: `LOOKS` in `js/muscle3d.js`. Neue Oberflächen in allen vier ansehen.

Knöpfe tragen `data-action="name"`. Das zuständige Modul meldet dafür mit `actions.register({ name: … })` eine Funktion an.

Neue Version: `js/version.js` und `version.json` hochzählen, oben in `js/updates.js` einen Eintrag ergänzen, `CACHE` in `sw.js` erhöhen. Neue Dateien gehören in `CORE` in `sw.js`, und was schon der Plan braucht, zusätzlich als `modulepreload` in `index.html`. `tests/statisch.mjs` prüft beide Listen.

## Sicherheit
- API-Schlüssel liegen nur im Browser und gehen nur an den jeweiligen Anbieter. In die Sicherung kommen sie nur auf Wunsch.
- Die Content-Security-Policy in `index.html` legt fest, welche Skripte laufen und wohin Daten gehen dürfen. Neue Dienste dort eintragen.
- Daten aus Sicherungen und vom Coach prüft `clean()` in `js/validate.js`, Texte werden vor dem Anzeigen maskiert.
- Bibliotheken liegen fest in `js/vendor/`; nur der YouTube-Player kommt von youtube.com.

## Lokal starten
```
python3 -m http.server 8000
```

## Tests
```
cd tests && npm ci && npx playwright install chromium && npm test
```
Laufen auf GitHub bei jedem Pull Request (`.github/workflows/tests.yml`), verteilt auf vier Rechner (`TEIL=1/4 npm test`). Einzeln: `node planung.js`, mit Bildern: `SHOTS=/tmp/bilder node planung.js`. Rechenregeln ohne Browser stehen in `statisch.mjs` und `logik.mjs`. `statisch.mjs` prüft auch alle 3D-Bewegungen: Niemand schwebt, und die Fußsohlen-Regel gilt (Zehen zeigen wie das Knie, höchstens 30° daneben, die Sohle kippt nicht weiter, als ein Sprunggelenk kann).

Bilder: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense / Public Domain).
Körperkarte: [js-rich-body-highlighter](https://github.com/crmapache/js-rich-body-highlighter) (MIT), Bilder in `img/anatomy/`, Umrisse in `js/bodypaths.js`.
Schriften: [Barlow](https://github.com/jpt/barlow) und [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (beide SIL Open Font License), liegen in `fonts/`.
Vorschaubilder in `img/thumb/`, `img/sport/` (gebaut mit `tools/sportbilder/bauen.js`), für Design 2 in `img/nacht/` (`tools/vorschaubilder/bauen.js`) und `img/3d/`: aus dem 3D-Muskelmodell gerendert, BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (vereinfacht), Bilder unter derselben Lizenz.
