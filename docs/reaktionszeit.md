# Solar Rush 6.1 · Reaktion und Verbindung

## Was sich geändert hat

Die Browser verarbeiten die Eingaben für Schild und Rakete sofort. Der Server entscheidet über Treffer, Munition und Rennzeit. Bei einer abgelehnten Rakete erscheint die verbrauchte Munition wieder. Bis zu zwei Anfragen dürfen parallel laufen. Bei langsamen Verbindungen sendet der Browser die noch unbestätigten Eingaben erneut. Jeder Simulationsschritt zählt nur einmal. Eine ältere Antwort kann den bereits bestätigten Fortschritt nicht zurücksetzen.

## Ergebnisse

- Der lokale HTTP-Lasttest mit 24 Räumen und 192 simulierten Piloten erreichte 192 Zieleinläufe und 61.174 Fahranfragen ohne Fehler. Die Antwortzeit betrug im Median 17 ms und beim 95. Perzentil 153 ms. 88 Anfragen brauchten mehr als 500 ms. Die längste dauerte 722 ms. Das ist ein lokaler Servertest ohne Grafik.
- Acht parallele Browser mit deaktivierter 3D-Ausgabe sahen im Raketenrennen dieselbe Reihenfolge. Abstimmung und Beitritt zur Revanche funktionierten.
- Ein zweiter Test verzögerte die Fahrantworten künstlich um 340 oder 850 ms. Beide Browser erhielten jeweils 39 Antworten in vertauschter Reihenfolge. Sie meldeten dieselbe Zielreihenfolge und konnten in die Revanche wechseln.
- Der klassische Mehrspielertest bestätigte übereinstimmende Ergebnisse und gespeicherte Ranglisten. 710 automatisierte Tests liefen fehlerfrei.

## Wiederholen

Nach `npm ci` und `npm run build` jeweils einzeln ausführen. Für die Browserprüfungen wird Chromium benötigt.

```sh
npm test
node tests/load.mjs 24 90 8
CLASSIC=1 node tests/network-logic.mjs
FLEET=1 node tests/network-logic.mjs
LAG_TEST=1 node tests/network-logic.mjs
MIXED=1 node tests/flight-online.mjs
```

## Öffentliches Testrennen

Im privaten Raketenrennen der Version 6.1 mit einem Chromium-Browser, einem HTTP-Testspieler und sechs KI-Piloten kamen alle acht ins Ziel. Chromium erreichte im FastView-Modus durchschnittlich 59,5 FPS. Vom Tastendruck bis zur Änderung der Schildanzeige im DOM vergingen 46 ms. Die Zeit bis zur Darstellung am physischen Monitor wurde nicht gemessen.

Der Browser erhielt die Antworten auf seine 140 Fahranfragen in einem mittleren Abstand von 327 ms (Median). Die einzelne Anfrage benötigte im Median 616 ms bis zu den Antwort-Headern. Beim HTTP-Testspieler betrug der Median einschließlich JSON-Verarbeitung 595 ms. In Version 6.0 waren es beim HTTP-Testspieler 568 ms. Die Verbindung über die Cloud-Testumgebung blieb langsam. Der Vorteil der Überlappung liegt in häufigeren Aktualisierungen während langer Netzwerklaufzeiten. Die Werte sind Einzelmessungen und können je nach Netz und Standort abweichen.
