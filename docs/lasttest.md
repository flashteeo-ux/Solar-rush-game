# Solar Rush 5.5 – Online-Rennen mit KI

Im offenen oder privaten Raum legt der Gastgeber beim Start fest, ob die KI freie Plätze besetzen soll. Die Voreinstellung ergänzt auf acht. Die KI nimmt vor dem Start keinen Platz für Freunde weg. Beim Start wird die Zahl der Ersatzpiloten zusammen mit der Startzeit festgeschrieben. Die Schnellsuche bleibt ein Duell, der Weltranglauf ein Einzelrennen.

## Gemeinsamer Rennstand

Ein Raum mit freien Plätzen speichert die KI als gemeinsamen Datensatz in der vorhandenen Tabelle für Rennteilnehmer. Die Kennung `~field` ist für Menschen unerreichbar. Sie erscheint weder in der Startaufstellung noch in der Rangliste. Die Spalte `kit` dieses internen Eintrags speichert die Zahl der KI-Gleiter. Die eigentlichen Piloten haben eigene Kennungen, Namen, Fahrzeuge, Fahrstile, Munition und Zielzeiten.

Fahr- und Statusanfragen bewegen das Feld nach der gemeinsamen Serveruhr in 120 Simulationsschritten pro Sekunde. Bei zeitgleichen Anfragen kann nur ein Schreibvorgang den bisherigen Schritt ersetzen. Alle anderen lesen den bestätigten Stand. Nach dem Ziel des ersten Spielers laufen weitere Statusabfragen bis zur vollständigen Ergebnisliste. Ohne angeschlossene Spieler läuft kein Hintergrundrennen. Die KI benutzt dieselben Fahrentscheidungen wie im lokalen Sportmodus und die Trefferregeln der Online-Raketenrennen.

## Prüfungen

- Alle 700 automatisierten Tests bestanden. Die Tests in `tests/bots.test.js` prüfen unter anderem ein bis acht menschliche Teilnehmer, Abmeldungen vor dem Start, die ausgeschaltete Auffüllung, gleichzeitige Fahranfragen, Waffen und die Trennung der Ranglisten.
- In zwei lokalen Browserprofilen zeigten klassisches Rennen und Raketenrennen mit je sechs KI-Gegnern dieselbe Reihenfolge und dieselben Zeiten. Hier war nur die 3D-Ausgabe ersetzt. Ein Kontrolllauf mit acht Browserprofilen startete ohne KI und lieferte acht übereinstimmende Ergebnistabellen. Das klassische Rennen erzeugte zwei Ranglisteneinträge, das Raketenrennen keinen.
- Beim lokalen Lasttest mit 24 gleichzeitigen Raketenräumen erreichten 48 simulierte Netzwerkspieler und 144 KI-Piloten das Ziel. Die 13.220 Fahranfragen hatten keine Fehler. Die Antwortzeit über Loopback lag im Median bei 29 ms, im 95. Perzentil bei 61 ms und maximal bei 177 ms. Die Messwerte gelten für das lokale Node-Backend mit SQLite.

- Im privaten Raketenrennen auf der öffentlichen Website erreichten ein Chromium-Browser, ein HTTP-Testspieler und sechs KI-Gleiter das Ziel. Die KI feuerte 49 Raketen ab und blockte 20. Der Browser erreichte bei 800 × 450 mit automatischer vereinfachter Grafik und stummem Ton im Mittel 59,4 FPS. Bei 64 Fahrpaketen des zweiten Testspielers betrugen Median, 95. Perzentil und Maximum über den Testproxy 545, 618 und 897 ms. Die Bildrate eines einzelnen Browsers ist keine Garantie für andere Geräte. Die öffentliche Website wurde nicht mit 24 gleichzeitigen Räumen belastet.

## Lokal wiederholen

Nach `npm ci` und `npm run build` die Tests einzeln ausführen. Die Browserläufe benötigen Chromium. Die letzte Zahl des Lasttests ist die Zahl der Netzwerkspieler pro Raum.

```sh
npm test
CLASSIC=1 npm run test:network-logic
npm run test:network-logic
npm run test:eight
MIXED=1 npm run test:flight-online
npm run test:load -- 24 90 2
```

---


# Archiv der Messungen mit Solar Rush 5.3 – Raketenrennen mit acht Piloten

## Öffentlicher Spieltest

Der Chromium-Browser hat die [öffentliche Website](https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/) geladen und einen privaten Raum auf Velocity Bay erstellt. Sieben weitere Piloten fuhren über die echte HTTP-Schnittstelle. Alle acht erreichten das Ziel. Die sieben Testpiloten feuerten 50 Raketen. Der Browser zeigte fünf eigene Treffer und zwei abgewehrte Angriffe.

| Messung | Ergebnis |
| --- | ---: |
| Bilder während der Fahrt | 2.786 |
| Mittlere Bildrate | 59,3 FPS |
| Bildabstand am 95. und 99. Perzentil | 16,8 ms |
| Anteil der Bildabstände über 25 ms | 0,65 % |
| Fahrpakete der sieben HTTP-Piloten | 562 |
| Antwortzeit im Median | 386 ms |
| 95. Perzentil / Maximum | 444 / 681 ms |

Gemessen wurden die Abstände von `requestAnimationFrame` während der Fahrt auf einem Cloud-Rechner mit Software-WebGL, bei 800 × 450, stummem Ton und automatischer Grafik. Die vereinfachte Szene war am Ende intern 480 Pixel breit. Die Anzeige und Eingabeflächen blieben in voller Auflösung. Die Messung erfasst einen Browser mit sieben Netzwerkgegnern. Sie misst weder acht gleichzeitig gerenderte Bildschirme noch die tatsächliche Ausgabe auf einem physischen Monitor. Auf dem vorherigen Cloud-Rechner lag derselbe Spiel-Build lokal bei 54,8 FPS. Eine feste Bildrate für jedes Gerät lässt sich daraus nicht ableiten.

Ein separater öffentlicher Kurztest prüfte zwei parallele private Räume mit je zwei Piloten. Jede Antwort enthielt nur die Piloten des eigenen Raums. Raum eins registrierte einen Treffer, Raum zwei eine Schildabwehr. Bei 44 Fahrpaketen lagen Median, 95. Perzentil und Maximum bei 377, 418 und 441 ms. Diese Netzwerkwerte enthalten auch den Weg vom Testrechner über den ausgehenden Proxy zur Website.

## Lokaler Lasttest mit 24 Räumen

Die zwei folgenden Läufe nutzten dieselbe Cloud-Umgebung mit vier CPU-Kernen, Node 24, HTTP über Loopback und einer separaten SQLite-Datenbank. Die Clients warteten nach jeder Antwort 130 ms. Die Zeiten betreffen das lokale Backend. Der öffentliche Dienst verwendet einen Worker mit D1 und hat andere Laufzeiten.

| Lauf | Im Ziel | Pakete | Median | p95 | p99 | Maximum | Über 500 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Vor Auslagerung der Datenbankpflege | 192/192 | 55.526 | 14 ms | 65 ms | 133 ms | 620 ms | 192 |
| Mit Hintergrundthread | 192/192 | 58.360 | 12 ms | 36 ms | 77 ms | 237 ms | 0 |

Im abschließenden Lauf gab es keine Fehler. Der Server zählte 1.677 Abschüsse, 1.097 Treffer, 561 Schildabwehren und sieben Ausweichmanöver. Einzelne Raketen waren beim Zieleinlauf noch unterwegs. Der Abstand zwischen zwei Antworten eines Piloten betrug im Median 143 ms, am 95. Perzentil 168 ms und maximal 369 ms. Der Test prüft die Raumzuordnung, bestätigte Zielzeiten und die Trennung von der Wochenliga. Einzelne Läufe sind keine Kapazitätsgarantie.

Im separaten lokalen Browserlauf mit dem finalen Server und sieben HTTP-Gegnern erreichten alle acht das Ziel. Der Browser zeichnete 2.689 Bilder mit durchschnittlich 59,4 FPS. 0,45 % der Bildabstände überschritten 25 ms. Die 2.057 Fahranfragen der sieben Testpiloten brauchten im Median 12 ms, am 95. Perzentil 19 ms und maximal 62 ms. Alle 693 automatisierten Tests bestanden.

## Änderungen

- Der Browser speichert den Hintergrund und feste Streckenpunkte zwischen Bildern. Entfernte Abschnitte brauchen weniger Polygone. Bei wiederholten Verzögerungen senkt die Automatik die interne Auflösung. Hohe und reduzierte Qualität behalten die WebGL-Szene.
- Die Simulation läuft weiter mit 120 Schritten pro Sekunde. Die vereinfachte Ansicht aktualisiert die Anzeigen etwa alle 62 bis 67 ms. Bei ausbleibenden Paketen lässt das Spiel die geschätzte Bewegung der Gegner sanft auslaufen. Der Server bestätigt den Zieleinlauf.
- Neue Feuer- und Schildbefehle können das nächste Fahrpaket vorziehen. Pro Pilot bleibt höchstens eine laufende Fahranfrage offen. Der Server teilt unveränderliche Streckendaten und prüft pro Paket nur die relevanten anfliegenden Raketen.
- Der lokale Server wärmt die Simulation mit zwei flüchtigen Testräumen vor dem Start auf. Ein eigener Thread überträgt die SQLite-Protokolldaten in die Hauptdatei. Schreibvorgänge werden weiterhin erst nach dem Commit bestätigt.

## Tests wiederholen

Nach `npm ci` und `npm run build` die Messungen einzeln starten. Chromium wird unter `/usr/bin/chromium` oder über `BROWSER_PATH` gefunden.

```sh
npm test
npm run test:load -- 24 90
npm run test:flight-online
```

Die folgenden Befehle nutzen ausdrücklich den öffentlichen Spielserver. Sie sind für einzelne private Funktionstests durch den Betreiber vorgesehen. Der Lasttest bleibt lokal.

```sh
SOLAR_PRIVATE_MATCH=1 npm run test:flight-online
SOLAR_PRIVATE_MATCH=1 node tests/private-rooms.mjs
```

---

# Archiv der Messungen mit Solar Rush 5.2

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
