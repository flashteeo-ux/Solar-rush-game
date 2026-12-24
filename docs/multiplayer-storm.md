# Solar Rush 8.0 · Multiplayer und Fähigkeiten

## Änderungen

Der Browser wartet auf stabilen Verbindungen kürzer bis zum nächsten Paket. Bei Raketenrennen beträgt das reguläre Mindestintervall 100 ms, sonst 120 ms. Die Zahl gleichzeitiger Anfragen steigt bei stabiler Antwortzeit schrittweise von zwei auf maximal vier. Ein zusätzlicher Platz bleibt für zeitkritische Eingaben verfügbar. Bei starken Schwankungen fällt das Fenster auf zwei reguläre Anfragen zurück. Überlappende Pakete enthalten alle noch unbestätigten Eingaben. Der Server überspringt bereits verarbeitete Ticks.

Der Browser fordert mit `compact: 2` kleinere Antworten an. Im Raketenrennen steht der eigene Zustand einmal im Server-Snapshot. Gegner werden abhängig von der gemessenen Verbindung für 480 bis 850 ms vorausberechnet, dann abgebremst. Kleine Positionskorrekturen nach dem erneuten Simulieren unbestätigter Eingaben klingen nur in der Darstellung ab. Physik, Treffer und Zielzeit bleiben davon unabhängig.

## Reproduzierbare Prüfungen

- `npm test` prüft unter anderem 13 Fähigkeiten, Protokollgrenzen, Wiederholungen und die gemeinsame Abklingzeit.
- `node tests/tour.mjs` prüft die Auswahl, das Wiederherstellen und den Einsatz des Nachbrenners auf vier Bildschirmgrößen.
- `FLEET=1 node tests/network-logic.mjs` startet acht lokale Chromium-Clients ohne 3D-Rendering. Alle acht zeigten die gleiche Zieltabelle. Die Revanche funktionierte.
- `LAG_TEST=1 node tests/network-logic.mjs` verzögert Antworten um 340 oder 850 ms. Beide Browser verarbeiteten jeweils 41 vertauschte Antworten bei maximal drei parallelen Anfragen und erreichten die gleiche Zieltabelle.
- `node tests/load.mjs 12 90` verwendet ausschließlich einen temporären lokalen Server. 96 von 96 Piloten beendeten das Rennen. 40 444 Anfragen, null Fehler, Laufzeit 55,4 s, Median 16 ms und 95. Perzentil 111 ms. Diese Werte messen die lokale SQLite-Umgebung.
- `node tests/flight-online.mjs` nutzt standardmäßig einen lokalen Server. Der öffentliche Einzeltest mit `SOLAR_PRIVATE_MATCH=1` nutzt einen gerenderten Chromium-Client und sieben unabhängige HTTP-Clients in einem privaten Raum ohne KI. Die sieben Clients aktivieren zusammen alle zehn neuen Fähigkeiten und prüfen die Bestätigung durch den Server. Die Bildrate gilt nur für den gerenderten Client in FastView.

## Öffentliche Messungen

Die Abstände zwischen erfolgreichen Antworten und die Laufzeit einer einzelnen Anfrage (RTT) sind verschiedene Größen. Die Messungen stammen aus der Cloud-Testumgebung über einen Proxy. Einzelne Rennen sind keine Garantie für andere Geräte und Verbindungen.

| Messung | Median Antwortabstand | Median RTT | FPS |
| --- | ---: | ---: | ---: |
| Vor dem Update | 194 ms | 365 ms | 60,0 |
| Mit zehn zusätzlichen Fähigkeiten und parallelem lokalen Test | 141 ms | 393 ms | 57,9 |
| Nach dem Update mit den ursprünglichen Testeingaben, ohne parallele Last | 135 ms | 390 ms | 59,8 |
