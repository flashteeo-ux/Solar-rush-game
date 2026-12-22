# Solar Rush · Vom Prototyp zum Produkttest

Der erste Test für **Beyond Gravity** prüft, ob neue Spieler den ersten Looping schaffen und im zweiten Versuch gezielt mehr Turbofelder ansteuern. Wer auf der sicheren Linie bleibt, kommt ins Ziel. Wer die türkisfarbenen Felder am Rand erwischt und den gespeicherten Schub in der nächsten Geraden einsetzt, kann gewinnen.

## Was die Charts für die Gestaltung bedeuten

| Beobachtung im Dezember 2026 | Entscheidung für das Spiel | Was ein Spieltest noch klären muss |
| --- | --- | --- |
| [Steam](trends-pc.md) meldete bei BeamNG.drive einen Sprung von Rang 50 auf 32. Geometry Dash erreichte fast 50.000 gleichzeitig aktive Spieler in der Tagesspitze. | Sichtbarer Rückstoß, kurze Fahrten und sofortiger Neustart mit R. | Fühlt sich ein Fehler nachvollziehbar an und lädt er zum nächsten Versuch ein? |
| [PlayStation](trends-global.md) verzeichnete Rocket League über fünf Monate in den Top 7 der Gratisdownloads in beiden untersuchten Regionen. | 13 Rivalen und ein klarer Platzierungsvergleich. | Wird der Platzkampf oder die Jagd auf die Bestzeit häufiger wiederholt? |
| [Apples deutsche iPhone-Charts](trends-global.md) zeigten Sled Surfers auf Platz 1 der kostenlosen Rennspiele. | Gleichzeitiges Lenken und Boosten mit zwei Daumen, automatisch beschleunigender Gleiter. | Funktioniert das auf kleinen echten Geräten mit wechselnder Bildrate? |

Diese Daten betreffen verschiedene Plattformen und Kennzahlen. Rabatte, Neuerscheinungen, Feiertage und Updates können Ausschläge erklären. Die Platzierungen belegen weder die Nachfrage nach Solar Rush noch einen Unternehmenswert.

## Was schon messbar ist

Version 4 umfasst [100 Kurse in zwölf Welten](strecken.md), drei Fahrmodelle, einen lokalen Streckeneditor, Einzelspiel und Online-Rennen. Die [Recherche](upgrade-recherche.md) dokumentiert die Grundlagen für KI, Synchronisation und Zeitmessung.

Die [Fahrstrategien](balance.csv) und [Trainingsläufe](training.csv) vergleichen feste Eingabemuster. Die vereinfachte Einsteigerstrategie entscheidet viermal pro Sekunde über die Lenkung. Der Trainingsvergleich misst den mittleren Fortschritt der Gegner nach 20 Sekunden auf demselben Kurs. Beide Reihen lassen sich im Projektverzeichnis für alle 100 Strecken neu erzeugen.

```sh
node tests/balance.mjs > docs/balance.csv
node tests/balance.mjs --training > docs/training.csv
```

Für reale Aussagen zur Schwierigkeit fehlen noch Beobachtungen mit Spielern. Die automatisierten Tests decken unter anderem die Phasen des Eliminators, die Teamwertung, die Flugbahnen und die Aktualisierung der Wochenliga ab.

## Nächste Entscheidungen vor einer größeren Investition

1. **Verständlichkeit prüfen.** Beobachte zunächst zwölf neue Spieler, je zur Hälfte mit Tastatur und Touchscreen. Erkläre vorab nur das Ziel. Notiere pro Person, ob sie ein Turbofeld erkennt, bewusst ein zweites ansteuert und ein Rennen beendet. Falls das Feld oft übersehen wird, teste eine kurze animierte Demonstration vor dem Start.
2. **Wiederspielreiz messen.** Vergleiche in getrennten Gruppen den direkten Start ins Gegner-Rennen mit dem Einstieg ins Zeitfahren. Miss abgeschlossene Fahrten, freiwillige Wiederholungen und Zeitverbesserungen bei der dritten Fahrt. Lege Stichprobe und Entscheidungsschwelle vor dem größeren Versuch fest.
3. **Technik auf Geräten prüfen.** Nutze aktuelle und ältere Smartphones, einen Rechner mit integrierter Grafik und physische Controller. Protokolliere Ladezeit, einzelne langsame Frames, Eingabeverzögerung und Speicherwachstum nach 20 Neustarts. Priorisiere Geräte, auf denen das Lenken spürbar verzögert ist.
4. **Online-Betrieb erproben.** Miss die Verzögerung bei acht Piloten über mehrere Regionen. Prüfe einen Verbindungsabbruch, Gastgeberwechsel durch Neueröffnung und den Wochenwechsel am Montag. Kontrolliere dabei, dass frühere Bestzeiten erhalten bleiben.
5. **Wiederkehr messen.** Miss, wie viele Spieler am Folgetag zum Tagessprint zurückkehren. Bei häufiger Wiederholung lohnt sich ein Test mit teilbaren Bestfahrten. Vor größerem Online-Betrieb sind Lasttests, Moderation, Datenaufbewahrung und laufende Kosten zu klären.

**Finanzmodell für eine spätere Entscheidung.** Bei einem angenommenen Nettoerlös von 20 Euro pro zahlender Person wären für eine Milliarde Euro Nettoerlös 50 Millionen zahlende Personen nötig. Dieses Rechenbeispiel beschreibt die Größenordnung. Daraus folgt weder eine Bewertung noch ein Gewinn. Erst nach Tests mit echten Spielern lassen sich Bindung, Vertriebskosten, Zahlungsbereitschaft und laufende Ausgaben sinnvoll schätzen.
