# Gegner in Solar Rush 5

Die 13 Rivalen teilen sich vier Fahrstile. Geduldige Fahrer sparen mehr Energie, Sprinter setzen den Turbo früh ein. Techniker halten mittlere Reserven. Herausforderer wagen sich in kleinere Lücken. Jeder Stil bevorzugt eine Seite, wenn zwei Spuren ähnlich gut sind.

Vor einem Überholversuch schätzt der Fahrer die Positionen der nahen Fahrzeuge bis zu 0,42 Sekunden im Voraus. Er prüft auch den rückwärtigen Verkehr und hält eine gewählte Linie kurz, um Pendeln zu vermeiden. Vor engen Toren hat die freie Durchfahrt Vorrang. In Kurven zählen Innenlinie, Turbofelder und der Ausgang zum nächsten Tor. Für den Zielsprint geben Fahrer ihre Reserven frei.

Auf **Einsteiger** reagieren die Rivalen langsamer und fahren mit weniger Leistung. **Sport** hält das Feld im klassischen Rennen beim Start länger in Formation. In Raketenrennen fahren schon auf Sport zwei besonders starke Rivalen auf Elite-Niveau. Bei einer Raketenwarnung können Fahrer eine freie Spur abseits des Zielpunkts ansteuern. Auf **Elite** prüft das ganze Feld häufiger Überholchancen und plant den Turbo aggressiver ein.

## Messung auf 100 Strecken

`node tests/racecraft.mjs` fährt pro Stufe jede Strecke einmal im klassischen Rennen mit frischem Lernstand. Die einfache Steuerung entscheidet viermal pro Sekunde ohne manuellen Turbo. Die präzise Steuerung korrigiert die Lenkung 120-mal pro Sekunde und fordert durchgehend Turbo an.

| Gegner | Steuerung | Siege | Podestplätze inkl. Siege | Mittlerer Platz |
| --- | --- | ---: | ---: | ---: |
| Einsteiger | Einfach | 24 | 75 | 2,72 |
| Sport | Präzise | 100 | 100 | 1,00 |
| Elite | Präzise | 16 | 60 | 3,39 |

Die Ergebnisse gelten für die simulierten Eingaben. Sie liefern keine Siegchancen für echte Spieler oder Raketenrennen. Nur Sport und Elite nutzen hier identische Eingaben. Weitere Fahrweisen auf Sport stehen in [balance.csv](balance.csv). `node --test tests/racecraft.test.js` prüft Überholen, blockierte Tore, Raketenausweichen, Energiereserven und die drei Stufen.

## Was die Fahrer lernen

Nach abgeschlossenen lokalen Rennen aktualisieren die Fahrer pro Strecke gemeinsame Spurwerte und merken sich, wo der Spieler fehlerfrei beschleunigt hat. Wiederholte Beobachtungen zählen stärker als einzelne Versuche. Die [Trainingsmessung](training.csv) zeigt für sechs Läufe je Strecke den mittleren Fortschritt nach 20 Sekunden. Im sechsten Lauf lag das Feld nach 20 Sekunden auf allen 100 Strecken weiter vorn als im ersten, im Mittel um 77,81 Meter. Kollisionen und andere Linien können einzelne Läufe verschlechtern. Der Speicher bleibt lokal, und Zeitfahren sowie Online-Rennen trainieren die Gegner nicht.
