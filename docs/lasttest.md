# Solar Rush 5.2 – Lasttest der Raketenrennen

## Ergebnisse

Der Test startet eine eigene Node-24-Instanz auf der lokalen Loopback-Adresse, mit eigener SQLite-Datei und echten HTTP-Anfragen. Die Testmaschine hat ein CPU-Kontingent von vier Kernen. Die Zeiten enthalten die lokale HTTP-Verarbeitung. Internetlaufzeit, Mobilfunk und der Datenbankdienst der öffentlichen Website sind hier nicht enthalten.

| Lauf | Im Ziel | Fahrpakete | Fehler | Median | 95. Perzentil | 99. Perzentil | Maximum |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ein Raum mit 8 Piloten | 8/8 | 2.182 | 0 | 15 ms | 26 ms | 50 ms | 125 ms |
| 24 Räume mit jeweils 8 Piloten | 192/192 | 38.348 | 0 | 71 ms | 251 ms | 375 ms | 2.007 ms |

Im großen Lauf feuerten die Piloten 1.679 Raketen. Der Server registrierte 1.087 Treffer, 564 abgewehrte Angriffe und sieben Ausweichmanöver. Ein Flug endet beim Zieleinlauf des Piloten, deshalb sind Abschüsse und aufgelöste Trefferereignisse nicht immer gleich zahlreich. Die Clients warteten wie im Spiel nach jeder Antwort 130 ms bis zum nächsten Fahrpaket. Der Median zwischen zwei Antworten betrug 146 ms im Einzelraum und 203 ms bei 24 Räumen. Bei Spitzenlast können einzelne Gegner kurz springen oder Warnungen verspätet erscheinen.

### Vergleich bei 16 Sekunden Fahrzeit

Derselbe lokale Test mit 24 Räumen und Node-HTTP-Clients ergab auf dem Ausgangsstand 6800976 insgesamt 81 abgebrochene Piloten und 2.733 erfolgreiche Fahrpakete. Die überarbeitete Version verarbeitete 10.562 Pakete ohne Abbruch. Die durchschnittliche Größe einer erfolgreichen Antwort sank von 9.565 auf 5.600 Byte. Die Zahl an aktiven Piloten und abgefeuerten Raketen änderte sich durch die Abbrüche. Dieser Vergleich beschreibt zwei konkrete Läufe. Er ist keine garantierte Kapazitätsgrenze.

### Was geändert wurde

- Der lokale Server hält die HTTP-Verbindungen über den Countdown offen. Er fasst gleichzeitige Schreibvorgänge mehrerer Piloten in Transaktionen zusammen und bestätigt sie nach dem Commit. Die SQLite-Einstellungen für dauerhafte Speicherung bleiben unverändert.
- Der gemeinsame Servercode liest Gegner und Raum für ein Fahrpaket mit einer Abfrage. Bei konkurrierenden Wiederholungen gewinnt nur eine Aktualisierung. Weitere Anfragen erhalten den bestätigten Stand. Unveränderte Gegnerdaten werden nur einmal dekodiert.
- Der Browser erhält pro Streckenereignis eine Ziffer für Treffer und eingesammelte Turbofelder. Er kennt bereits die Geometrie. Der Server behält ältere Raketen für noch ausstehende Trefferprüfungen, sendet zur Darstellung aber nur aktuelle Flugbahnen.
- Die 3D-Darstellung bündelt die Leuchtspuren aller Raketen in einem Zeichenvorgang. In der Einstellung **Automatisch** nutzen Online-Raketenrennen bei Software-WebGL oder anhaltend langsamen Bildern eine einfachere perspektivische Ansicht. Sie nutzt die Flugbahn der Strecke, verzichtet auf detaillierte Modelle, individuelle Lacke und Umgebungseffekte. **Hoch** und **Reduziert** behalten die volle 3D-Szene bei.

### Browser und Grafik

Acht getrennte Chromium-Profile spielten in einem privaten Raum bis ins Ziel. Alle bestätigten dieselben Zeiten und dieselbe Reihenfolge. Dieser Test ersetzt nur die 3D-Ausgabe. Im separaten Grafiktest mit acht Gleitern und acht Raketen bei 800 × 450 erreichte die vollständige Szene auf dem reinen Software-Renderer rund 0,5 FPS. Die automatische vereinfachte Darstellung erreichte in der Messung über 120 bewegte Bilder 60,1 FPS. Diese Messungen beschreiben die Testmaschine und unterschiedliche Detailstufen. Sie erlauben keine Vorhersage für einen bestimmten Gaming-PC oder ein Smartphone.

Im vollständigen lokalen Rennen auf Velocity Bay mit einem sichtbaren Chromium-Spiel und sieben HTTP-Piloten erreichte die automatische Ansicht 38,9 FPS über 1.797 Bilder. 95 % der Bildabstände lagen bei höchstens 50 ms. Die sieben Piloten feuerten 46 Raketen. Der Browser zeigte zwei eigene Treffer und alle acht Ergebnisse an.

## Tests wiederholen

Nach `npm ci` und `npm run build` im Projektordner ausführen. Für die Browserprüfungen benötigt man Chromium unter /usr/bin/chromium oder einen Pfad in BROWSER_PATH.

```sh
npm test
npm run test:load -- 1 90
npm run test:load -- 24 16
npm run test:load -- 24 90
npm run test:eight
npm run test:fleet
AUTO=1 FRAMES=120 npm run test:fleet
npm run test:flight-online
```

Die beiden Parameter des Lasttests legen die Raumzahl und die maximale Fahrzeit in Sekunden fest. Ab 90 Sekunden verlangt der Test, dass alle Piloten ins Ziel kommen. Die Ausgabe enthält bei ms und gapMs jeweils Median, 95. Perzentil, 99. Perzentil und Maximum. Der Lasttest akzeptiert keine öffentliche Zieladresse. Die Tests sollten für vergleichbare Messungen nacheinander laufen.
