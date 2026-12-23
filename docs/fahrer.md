# Gegner in Solar Rush 5.4

Die 13 Rivalen teilen sich vier Fahrstile. Geduldige Fahrer sparen mehr Energie, Sprinter setzen den Turbo früh ein. Techniker halten mittlere Reserven. Herausforderer wagen sich in kleinere Lücken. Jeder Stil bevorzugt eine Seite, wenn zwei Spuren ähnlich gut sind.

Vor einem Überholversuch schätzt der Fahrer die Positionen der nahen Fahrzeuge bis zu 0,52 Sekunden im Voraus. Er prüft auch den rückwärtigen Verkehr und hält eine gewählte Linie kurz, um Pendeln zu vermeiden. Wenn beide Seiten besetzt sind, geht der Fahrer vom Gas und spart Turbo. Nach dem Ausscheren wartet er, bis das Heck am Gegner vorbei ist, solange das nächste Tor und der vorausfahrende Verkehr das zulassen. Vor engen Toren hat die freie Durchfahrt Vorrang. In Kurven zählen Innenlinie, Turbofelder und der Ausgang zum nächsten Tor. Für den Zielsprint geben Fahrer ihre Reserven frei.

Auf **Einsteiger** reagieren die Rivalen langsamer und fahren mit weniger Leistung. **Sport** hält das Feld im klassischen Rennen beim Start länger in Formation. In Raketenrennen fahren schon auf Sport zwei besonders starke Rivalen auf Elite-Niveau. Bei einer Raketenwarnung können Fahrer eine freie Spur abseits des Zielpunkts ansteuern. Bei einem engen Tor oder dichtem Verkehr können sie stattdessen den Schild aktivieren. Auf **Elite** prüft das ganze Feld häufiger Überholchancen und plant den Turbo aggressiver ein.

## Vergleich mit Version 5.3

`node tests/pilots.mjs` simuliert pro Modus jeweils 30 Sekunden auf zwölf Kursen mit identischen Spielerbefehlen. Die Strecke ist der Mittelwert pro KI-Pilot, höchstens bis zum Ziel. Kontakte zählen für das gesamte Feld. Für einen neuen Kontakt müssen beide Gleiter zuvor mindestens 0,3 Sekunden ohne Berührung gefahren sein. Die letzte Spalte summiert die Sekunden mit manuellem Turbo hinter einem weniger als elf Meter entfernten Fahrzeug auf ähnlicher Linie. Die Höchstgeschwindigkeiten blieben gleich.

| Modus | Meter vorher → nachher | Kontakte | Kollisionen der KI mit Barrieren | Turbo im Verkehr in Sekunden |
| --- | ---: | ---: | ---: | ---: |
| Sport | 2.854 → 2.991 | 542 → 415 | 11 → 5 | 185 → 120 |
| Elite | 3.291 → 3.322 | 494 → 235 | 18 → 7 | 269 → 21 |
| Raketenrennen auf Sport | 2.787 → 2.952 | 591 → 452 | 10 → 5 | 180 → 42 |

Für den Vergleich wurde dasselbe Messskript auch mit dem Quellstand `626af06` ausgeführt. Die Tests messen Fahrverhalten der lokalen KI. Online steuern Menschen ihre Gleiter selbst.

## Messung auf 100 Strecken

`node tests/racecraft.mjs` fährt pro Stufe jede Strecke einmal im klassischen Rennen mit frischem Lernstand. Die einfache Steuerung entscheidet viermal pro Sekunde ohne manuellen Turbo. Die präzise Steuerung korrigiert die Lenkung 120-mal pro Sekunde und fordert durchgehend Turbo an.

| Gegner | Steuerung | Siege | Podestplätze inkl. Siege | Mittlerer Platz |
| --- | --- | ---: | ---: | ---: |
| Einsteiger | Einfach | 63 | 96 | 1,58 |
| Sport | Präzise | 100 | 100 | 1,00 |
| Elite | Präzise | 4 | 29 | 5,27 |

Die Ergebnisse gelten für die simulierten Eingaben. Sie liefern keine Siegchancen für echte Spieler oder Raketenrennen. Nur Sport und Elite nutzen hier identische Eingaben. Ältere Messungen zu weiteren Fahrweisen auf Sport stehen in [balance.csv](balance.csv). `node --test tests/racecraft.test.js` prüft Überholen, blockierte Tore, Raketenausweichen, Energiereserven und die drei Stufen.

## Was die Fahrer lernen

Nach abgeschlossenen lokalen Rennen aktualisieren die Fahrer pro Strecke gemeinsame Spurwerte und merken sich, wo der Spieler fehlerfrei beschleunigt hat. Wiederholte Beobachtungen zählen stärker als einzelne Versuche. Bewertet wird die tatsächlich durchfahrene Spur. Die frühere [Trainingsmessung](training.csv) zeigt für sechs Läufe je Strecke den mittleren Fortschritt nach 20 Sekunden. Im sechsten Lauf lag das Feld nach 20 Sekunden auf allen 100 Strecken weiter vorn als im ersten, im Mittel um 77,81 Meter. Kollisionen und andere Linien können einzelne Läufe verschlechtern. Der Speicher bleibt lokal, und Zeitfahren sowie Online-Rennen trainieren die Gegner nicht.
