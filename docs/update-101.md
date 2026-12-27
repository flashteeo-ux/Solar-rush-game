# Solar Rush 10.1 · Testprotokoll

## Online-Teamkampf

Über **Raketenrennen → Online mit Freunden → Teamkampf · 4 gegen 4** erstellst du ein privates Rennen. Die Teilnehmer werden beim Start abwechselnd Gold und Cyan zugeteilt, die restlichen Plätze füllen Bots auf. Die Zusammensetzung kann sich in der Lobby noch ändern. Wer im laufenden Rennen aussteigt, behält seinen Platz ohne Zielzeit. Bei der Revanche werden die Teams aus dem neuen Feld gebildet.

Der Server prüft Raketen und wertet die Platzierung von acht bis einem Punkt. Für jeden Treffer beim gegnerischen Team kommen zwei Punkte hinzu. Gleiche Zeiten erhalten dieselbe Platzwertung. Eine WebSocket-Vorschau zeigt die eigene Flugbahn der Rakete und den Schildstatus vor der Datenbankbestätigung. Diese Vorschau darf weder den Eingabepuffer leeren noch Punkte, Schäden oder Zielzeiten bestätigen. Der Browser verwirft überholte Antworten. Bei einer unterbrochenen Verbindung greift die bestehende HTTP-Ersatzverbindung. Auch bei einem Fehler während des Verbindungsaufbaus versucht der Client, WebSocket wiederherzustellen.

## Lokale Prüfungen

- `npm test` bestand mit 746 Tests. Die neuen Fälle betreffen die Zuordnung von Teammitgliedern, Verbindungsabbrüche, Gleichstand, Trefferwertung und die Trennung zwischen Vorschau und Bestätigung.
- `FLEET=1 SQUAD=1 node tests/network-logic.mjs` prüfte acht Chromium-Clients und einen Zuschauer ohne WebGL-Ausgabe. Alle acht Clients meldeten dieselbe Zielreihenfolge und den gleichen Endstand von 56 zu 46. Pause, Zeitsprung in der Wiederholung, Abstimmung und Revanche wurden geprüft.
- `MIXED=1 SQUAD=1 node tests/flight-online.mjs` nutzte einen gerenderten Chromium-Client, einen HTTP-Piloten und sechs serverseitige KI-Piloten. Alle acht erreichten das Ziel. Die KI feuerte 49 Raketen ab und blockte 21 Treffer. Im Browser wurden 58,2 FPS, 16 ms für die bestätigte Antwort und 3 ms für die Vorschau gemessen. Der Server lief auf demselben Rechner.
- `node tests/tour.mjs` prüfte die Oberfläche bei 320 × 568, 640 × 320, 320 × 666 und 1280 × 720 Pixeln mit ersetztem Renderer. `node tests/rocket.mjs` prüfte offline Raketen, Schilde und den Neustart mit WebGL.

## Grafik

Chromium mit SwiftShader zeichnete in einem Fenster von 800 × 450 Pixeln acht Gleiter und acht Raketen. Das ist ein Software-Renderer. Die Ergebnisse erlauben keine Aussage über ein konkretes Smartphone oder eine Gaming-Grafikkarte.

| Darstellung | Interne Auflösung am Ende | Zeichenaufrufe pro Bild | FPS |
| --- | --- | --- | --- |
| Detail GL 10.0 | 800 × 450 | 254 | 1,3 |
| Detail GL 10.1 | 800 × 450 | 171 | 3,1 |
| Vector GL 10.1 mit Automatik | 448 × 252 | 2 | 60,1 |

Die Messungen mit `SCALE=1 FRAMES=8 node tests/fleet.mjs` und `AUTO=1 FRAMES=300 node tests/fleet.mjs` zeigten keine WebGL-Fehler. Der kurze Detailtest dient dem Vergleich der Zeichenaufrufe. Das Zusammenfassen fester Rumpfteile spart rund 33 Prozent dieser Aufrufe. Die vereinfachte Ansicht hält die Flügelform auch über 75 Meter Entfernung stabil. Hoch und Ultra behalten die detaillierten Modelle. Das Ziel von 60 FPS bei voller Detailstufe bleibt auf der Testmaschine offen.

## Öffentliche Website

Die ausgelieferte HTML-Datei von [Solar Rush](https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/) stimmte bytegenau mit dem Build überein. Ein privates, ungewertetes Teamrennen mit einem gerenderten Chromium-Client über WebSocket und sieben automatisierten HTTP-Piloten endete mit acht Zielankünften. Gold erzielte 45 Punkte, Cyan 55. Der Test simuliert acht Teilnehmer, misst die Bildrate jedoch nur in einem Browser.

| Messgröße | Ergebnis |
| --- | --- |
| Durchschnitt über 2.754 Browserframes | 59,9 FPS in Vector GL, zuletzt 512 × 288 interne Pixel |
| Anteil der Bildabstände über 25 ms | 0,11 % |
| Lokale Schildanzeige nach Tastendruck | 4,5 ms bei einer Aktivierung |
| Vorläufige Waffenmeldung, Median bei 1.056 Meldungen | 8 ms |
| Bestätigte WebSocket-Antwort, Median bei 1.058 Antworten | 160 ms |
| Davon serverseitige Verarbeitung, Median | 149 ms |
| Abstand bestätigter Antworten, Median | 41 ms |
| Fortschritt der bestätigten Simulation pro Update, Median | 33 ms |
| HTTP-Eingaben der sieben Testpiloten, Median und 95. Perzentil | 355 und 415 ms |

Die angezeigte Netzwerklaufzeit nutzt bestätigte Antworten. Das Ziel unter 100 ms bleibt offen. Im Vergleichslauf von [10.0](horizon.md) betrug die Laufzeit 170 ms. Die Rennen fanden zu unterschiedlichen Zeiten und in unterschiedlichen Modi statt. Aus diesen Einzelmessungen lässt sich keine dauerhafte Verbesserung von 10 ms ableiten. Die nächste Optimierung sollte die Wartezeit für serverseitige Schreib- und Lesevorgänge senken.

![Öffentlicher Teamkampf mit Punktestand und eingeblendeten Leistungswerten](team-101.png)
