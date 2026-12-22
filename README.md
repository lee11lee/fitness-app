# Trainingsplan – Fitness-Web-App

Persönlicher Wochenplan als Web-App (PWA), läuft komplett im Browser und kostenlos auf GitHub Pages.

## Funktionen
- **Übungsbibliothek** mit 90 Übungen: Bilder, Ausgangsposition, Schritt-für-Schritt-Ausführung, „Darauf achten", häufige Fehler, YouTube-Link (Suche oder eigener eingebetteter Link). Eigene Übungen anlegbar.
- **Wochenplan** Mo–So mit Sätzen, Wiederholungen, Gewicht, Pause und Notiz pro Übung.
- **Balance-Check**: Sätze pro Muskelgruppe und Woche, Bewegungsmuster (Kniebeuge, Hinge, einbeinig, Drücken/Ziehen horizontal und vertikal, Core), Drücken-vs-Ziehen- und Vorder-vs-Rückseite-Verhältnis, Vorschläge mit einem Tipp zum Hinzufügen.
- **Training-Modus**: Satz für Satz, Gewicht/Wdh. eintragen, Pausen-Timer. Beim ersten Satz einer Übung am Tag wird vorgelesen, wie man sich hinstellt und worauf man achten muss.
- **Coach-Chat** mit Google Gemini (Standard, kostenloser Schlüssel von aistudio.google.com) oder Anthropic Claude (Opus 5.5, eigener API-Schlüssel): bewertet den Plan mit Profil, Balance-Check und Trainingsverlauf und kann einen neuen Plan vorschlagen, den man mit einem Tipp übernimmt. Schlüssel werden nur im Browser gespeichert.

## iPhone und Audio im Hintergrund
- In Safari öffnen → Teilen → „Zum Home-Bildschirm".
- Sprachansagen nutzen die eingebaute Sprachausgabe von iOS. Die läuft nur, solange die App im Vordergrund ist; deshalb hält die App den Bildschirm während des Trainings an.
- Der Pausen-Timer wird als Audiodatei abgespielt und piept auch bei gesperrtem iPhone. Dabei kann laufende Musik kurz pausieren (abschaltbar in den Einstellungen).

## Daten
Alles liegt im `localStorage` des Browsers. Über Einstellungen → Sichern/Wiederherstellen als JSON exportieren.

## Lokal starten
```
python3 -m http.server 8000
```

Bilder: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense / Public Domain).
Körperkarte: [js-rich-body-highlighter](https://github.com/crmapache/js-rich-body-highlighter) (MIT), Bilder in `img/anatomy/`, Umrisse in `js/bodypaths.js`.
Schrift: [Barlow](https://github.com/jpt/barlow) (SIL Open Font License), liegt in `fonts/`.
Vorschaubilder in `img/thumb/` (und `img/3d/`): aus dem 3D-Muskelmodell gerendert, BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (vereinfacht), Bilder unter derselben Lizenz.
