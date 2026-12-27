# Solar Rush 10.0 · Messprotokoll

## Wie die Werte zustande kommen

Diese Messungen stammen aus Chromium mit SwiftShader auf einem Linux-Rechner ohne hardwarebeschleunigtes WebGL. Die Framerate eines anderen Geräts kann stark abweichen. Die Spielsimulation läuft mit 120 Zeitschritten pro Sekunde und wird getrennt von der Bildausgabe aktualisiert. Die Netzwerklaufzeit ist die Zeit vom Senden einer Eingabe bis zur verarbeiteten Antwort im Browser. Der Abstand zwischen Antworten beschreibt die am Client ankommenden Updates. Er ist keine feste Server-Tickrate.

## Grafik

`tests/fleet.mjs` stellt acht Gleiter und acht Raketen in dieselbe Kamera. Das Fenster misst 800 × 450 CSS-Pixel. Die unten genannten Pixelmaße sind die interne Auflösung am Ende des Tests. Die Automatik kann diese während des Tests reduzieren.

| Test | Darstellung | Pixel | Zeichenaufrufe pro Bild | FPS |
| --- | --- | --- | --- | --- |
| `SCALE=1 FRAMES=8 node tests/fleet.mjs` | Detail GL | 800 × 450 | 254 | 1,3 |
| `AUTO=1 FRAMES=300 node tests/fleet.mjs` | Vector GL | 448 × 252 | 2 | 60,1 |

Detail GL nutzt die vollständigen Schiffsmodelle und Materialien. Vector GL zeichnet vereinfachte Fahrzeuge und Umgebung mit perspektivischer Kamera, Tiefentest, Streckengeometrie und Projektilen. Die Messung des kurzen Detaildurchlaufs zeigt einen Engpass. 60 FPS mit allen Effekten wurden auf diesem Rechner nicht erreicht. Für eine Aussage über echte Grafikkarten sind längere Messungen auf den jeweiligen Geräten erforderlich.

`node tests/horizon.mjs` rendert den Freiflug, alle drei Katastrophen und den Blick aus dem Regencockpit in der Detailansicht. Die fünf Situationen liefen ohne gemeldeten WebGL-Fehler. `node tests/tour.mjs` prüft Start und Bedienung bei 320 × 568, 640 × 320, 320 × 666 und 1280 × 720 ohne die 3D-Ausgabe.

## Multiplayer

`FLEET=1 node tests/network-logic.mjs` startet acht unabhängige Chromium-Clients und einen Zuschauer im selben lokalen Raum. Alle acht Fahrer lieferten dieselbe Reihenfolge. Der Zuschauer sah acht Ergebnisse. Die Wiederholung ließ sich öffnen und schließen. Die Revanche mit der gewählten Strecke startete in einer neuen Lobby. Für diesen Funktionstest ist die Grafik ausgeschaltet.

`node tests/flight-online.mjs` fährt ein privates Raketenrennen mit einem grafischen Browser und sieben automatisierten HTTP-Piloten. Die FPS gelten für den einen Browser. Im lokalen Test vor der letzten HUD-Anpassung erreichte der Browser 58,3 FPS bei zuletzt 384 × 216 internen Pixeln. Der Median der WebSocket-Laufzeit lag bei 15 ms, der Antwortabstand bei 40 ms. Alle acht Piloten beendeten das Rennen. Diese Werte gelten ausschließlich für die lokale Verbindung.

## Öffentliche Website

Die folgenden Messungen stammen aus privaten, ungewerteten Raketenrennen auf der öffentlichen Website. Alle Rennen nutzten acht Pilotensitzungen mit einem WebGL-Browser über WebSocket und sieben automatisierten HTTP-Piloten. Die FPS beschreiben die Browserausgabe über den ganzen Lauf. Die anderen Zeitwerte sind Mediane. Die Cloud-Testumgebung verbindet sich über ihren Netzwerkproxy mit der Website.

| Durchlauf | FPS | Interne Pixel am Ende | Eingabe bis Antwort | Abstand der Antworten |
| --- | --- | --- | --- | --- |
| Erste Version | 59,9 | 448 × 252 | 404 ms | 69 ms |
| Zusammengelegter Datenbankzugriff | 59,9 | 448 × 252 | 427 ms | 51 ms |
| Veröffentlichung 10.0 | 59,7 | 384 × 216 | 170 ms | 41 ms |

Im letzten Durchlauf erreichten acht von acht Piloten das Ziel. Von 949 WebSocket-Antworten nutzten 936 den zusammengelegten Datenbankzugriff. Der Median der Zeitdifferenz aufeinanderfolgender bestätigter Simulationsstände betrug 42 ms. Die sichtbare Schildreaktion dauerte bei der gemessenen Tasteneingabe 61 ms. Bei den sieben HTTP-Piloten lag der Median der Antwortzeit bei 399 ms und das 95. Perzentil bei 537 ms. Diese Piloten verwenden den HTTP-Pfad des Lasttests und messen keine Grafik.

Der Worker maß für die Verarbeitung der WebSocket-Nachrichten einschließlich der Wartezeit auf die Datenbank 158 ms im Median. Der Median der verbleibenden Zeit pro Anfrage betrug 12 ms. Die Messung isoliert die Datenbankzeit innerhalb des Workers nicht. Die Laufzeit von unter 100 ms wurde öffentlich nicht erreicht. Die Werte einzelner Läufe schwanken, Standort und gleichzeitige Last sind nicht kontrolliert. Kurze Abstände zwischen Bestätigungen sind auch bei höherer Laufzeit möglich, da sich mehrere Eingabepakete gleichzeitig auf dem Weg befinden.

Der letzte Build bestand 743 automatisierte Tests. Nach dem Hochladen wurde die öffentliche HTML-Datei byteweise gegen die lokale Ausgabe geprüft. Die Tests der Werkstatt, Freischaltungen und der lokalen Serverdatenbank verwenden isolierte Profile.
