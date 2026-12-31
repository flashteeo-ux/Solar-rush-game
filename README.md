# Solar Rush 10.4 · Horizon

[**Jetzt auf Cloudflare spielen**](https://solar-rush-game.flashteeo.workers.dev/) · [Hosting und Updates](docs/cloudflare.md)

Spiel, WebSockets, Club und Ranglisten laufen im selben Cloudflare Worker mit D1. Beim Wechsel von der früheren Website im Apex Club unter **Spielstand als Datei** zuerst exportieren und auf der neuen Seite importieren. Der Import enthält keine Online-Konten, Freundeslisten oder Ranglisten.

[Multiplayer-Messungen 8.0](docs/multiplayer-storm.md) · [Reaktionszeiten und Lasttest 6.1](docs/reaktionszeit.md) · [Online-KI und frühere Messungen](docs/lasttest.md)

[Spiel-ZIP herunterladen](https://github.com/flashteeo-ux/Solar-rush-game/raw/refs/heads/main/downloads/Solar-Rush-10.4.zip) · [Recherche mit Quellen](docs/upgrade-recherche.md) · [100 Kurse mit Zielen](docs/strecken.md) · [Projektplan](docs/projektplan.md)

## Wie flüssig war dein Rennen?

Öffne nach einem Online-Rennen den **Rennbericht** unter der Ergebnistabelle. Der Bericht bleibt im Arbeitsspeicher und gehört zu diesem einen Lauf. Du kannst auch während der Fahrt unter **Einstellungen → FPS und Ping** die Live-Anzeige einschalten.

- **Bildrate und Bildabstand** zeigen, wie gleichmäßig dein Gerät Bilder ausgibt. Bei 60 FPS liegen etwa 16,7 ms zwischen zwei Bildern.
- **Antwortzeit** misst die Zeit vom Senden der Fahrbefehle bis zur Serverantwort. Der Median ist der mittlere Wert der sortierten Messungen. Der 95-Prozent-Wert macht Ausreißer sichtbar.
- **Serverzeit** erfasst den Teil, den der Server für WebSocket-Anfragen einschließlich Datenbank braucht. HTTP liefert diesen Teilwert nicht.
- **Neue Spielstände** misst den Abstand zwischen bestätigten Fortschritten. Werden mehrere Fahrbefehle gleichzeitig verarbeitet, können neue Spielstände schneller eintreffen als die Antwort auf einen einzelnen Befehl.

Der gehostete Server bündelt bei laufender WebSocket-Verbindung die Aktualisierung von Piloten, gegebenenfalls KI und das Lesen des Feldes in einer Datenbanktransaktion. Nach längeren Unterbrechungen und bei gewerteten Zieleinläufen greift der vollständige Prüfablauf. Lokal verwendet der Server weiterhin SQLite.

### Tests

`npm run test:fleet` zeigt acht Fahrzeuge und acht Raketen im selben 3D-Bild. `npm run test:eight` prüft acht getrennte Browserpiloten und einen Zuschauer mit vereinfachter Grafikausgabe. `npm run test:flight-online` prüft standardmäßig einen lokalen 3D-Client mit sieben simulierten Piloten und separaten Zuschauerabfragen. Mit `MIXED=1` füllen sechs KI-Piloten den Raum auf.

## Geisterduell mit Freunden

Öffne **Spielmodi → Geisterduell → Zeitfahren starten**. Nach dem Zieleinlauf kannst du deinen Flug mit **Geist teilen** als Link kopieren. Deine gespeicherte Bestzeit findest du auch später wieder im Geisterduell der gewählten Strecke.

Jeder mit dem Link kann die Herausforderung öffnen oder den Link ins Duellmenü einfügen. Kontrolliere Strecke und Zeit und wähle **Duell starten**. Die Aufnahme steckt hinter dem `#` im Link. Sie enthält Strecke, Zeit und Fahrspur und wird beim Aufruf nicht an den Server übertragen. Nur deine eigene Fahrt kann deinen lokalen Rekord verbessern. Geteilte Zeiten sind ungeprüft und zählen nicht für die Weltrangliste. Die Zeitkurve zeigt deinen Abstand an 101 Punkten entlang der Strecke. Über **Sektor trainieren** kannst du gezielt den größten Zeitverlust üben. Wähle anschließend **Zurück zum Duell** für die Revanche. Mit `npm run test:duel` lässt sich der Ablauf in zwei getrennten Browserprofilen testen.

## Sektortraining und Wiederholungen

1. Wähle eine Strecke und öffne **Spielmodi → Sektortraining**. Auf **Velocity Bay** findest du im ersten Viertel einen Looping und im dritten einen Sprung. Jeder der 400 Abschnitte beginnt mit 324 km/h und 65 % Turbo.
2. Folge der grünen Linie zu freien Spuren und Turbofeldern. Sie lässt sich vor dem Start und in der Pause abschalten. Die Lenkung bleibt bei dir.
3. Wiederhole den Abschnitt gegen deinen schnellsten Geist dieser Sitzung. Die Trainingsbestzeiten bleiben im lokalen Profil gespeichert. XP, normale Rekorde und die Onlinewertung bleiben unberührt.
4. Wenn du in einem klassischen Rennen oder Zeitfahren mehr als fünf Millisekunden auf einen deiner besten Sektoren verloren hast, führt die Ergebnisansicht direkt zum Abschnitt mit dem größten Rückstand.

Für jeden Abschnitt gibt es **Bronze, Silber und Gold**. Die Zielzeiten stammen aus 1.200 Referenzfahrten. Für Gold zählt die langsamste fehlerfreie Referenz der drei Fahrzeugklassen mit zwei Prozent Spielraum, auf die nächste Zehntelsekunde aufgerundet. Silber erlaubt zehn Prozent mehr Zeit als Gold, Bronze 25 Prozent. Mit `node tests/pace.mjs` kannst du die Vorgaben nachprüfen.

Unter **Ganzes Rennen ansehen → Momente** springst du kurz vor einen Drift-Boost, eine Kollision, eine Zwischenzeit oder das Ziel. Mit **C** oder der Kamerataste wechselst du zwischen Nahansicht, Weitwinkel und Cockpit. Auch ein pausiertes Bild lässt sich so aus einer anderen Perspektive betrachten. Deine Rennkamera bleibt erhalten.

Im **Zuschauermodus** wechselst du mit **← / →** oder den Pfeilen neben dem Pilotennamen zwischen aktiven Piloten. Getarnte Piloten überspringt die Auswahl. Der Wechsel wird lokal aus den laufenden Renndaten berechnet. Die Zuschaueransicht nutzt WebSocket mit bis zu zehn Abfragen pro Sekunde. Bei Verbindungsproblemen springt HTTP ein, bis der WebSocket wieder verfügbar ist.

Unter **Einstellungen → Ruhige Kamera** kannst du Erschütterungen, seitliches Kippen, Geschwindigkeitsschlieren und den Turbo-Zoom abschalten. Die Kamera folgt weiterhin den Loopings. Die Voreinstellung berücksichtigt die Bewegungspräferenz des Geräts.

Zum Testen nach `npm run build` prüft `npm run test:practice` das Training, die Wiederholung und den Wechsel zurück zum normalen Rennen in Chromium. `QUALITY=1 npm run test:practice` prüft die hohe Grafikstufe. `npm run test:eight` nutzt acht Rennclients und einen Zuschauer auf einem lokalen Server ohne 3D-Ausgabe.

## Streckensuche und Training

- In **Strecke wählen** findest du die 100 Kurse über Namen oder Nummer, zum Beispiel „Velocity“ oder „05“. Kombiniere die Suche mit Welt, Schwierigkeit und einem Kursfilter. Mit Enter wählst du den ersten Treffer.
- Das Herz speichert eine Strecke in den lokalen **Favoriten**. Fahrzeugfavoriten bleiben getrennt. Auf jeder Karte steht die persönliche Bestzeit des gewählten Modus, sobald du eine Zeit gefahren bist.
- Beim Zeitfahren mit Geist zeigt die Zahl unter „Geist“ deinen Abstand zur Bestzeit an der gleichen Stelle der Strecke. Minus bedeutet Vorsprung, Plus bedeutet Rückstand. Die Anzeige wird aus der Aufzeichnung interpoliert.

## Drift-Boost

Auch KI-Piloten nutzen den Drift-Boost zum Überholen. Sie warten die ersten 550 Meter ab und prüfen vor dem Schub erneut, ob die Ausfahrt frei ist. Im Teamkampf planen sie Driftüberholmanöver nur gegen die Gegenseite. In Online-Räumen berechnet der Server die Drifts der KI.

Halte beim Lenken **Leertaste** oder auf dem Handy **Drift**. Die Prozentanzeige über dem Tacho und die Füllung der Touch-Taste zeigen die Ladung. Lenke rechtzeitig gegen, damit du weiterdriften kannst. Ohne manuellen Turbo lädt der Drift zusätzlich 20 Energieeinheiten pro Sekunde.

Ein Ton signalisiert, dass der Schub bereit ist. Ein Doppelton meldet die volle Ladung. Nach dem Loslassen zeigt der Tacho die verbleibende Boost-Zeit. Auf dem Handy kannst du mit dem rechten Daumen direkt von Drift zur Bremse wechseln, um den Schub abzubrechen.

Achte vor einem Spurwechsel auf die Seitenpfeile. Ein goldener Pfeil zeigt einen aufholenden Piloten, zwei rote Pfeile ein Fahrzeug direkt neben dir. Mit der Spurvorschau in den Einstellungen kannst du die Pfeile ausschalten.

Lass ab 10 % los. Je länger du driftest, desto stärker und länger ist dein kostenloser Schub. Bei 100 % nach 1,5 Sekunden Rutschen hält er 1,6 Sekunden an. Bremsen und Kollisionen brechen ihn ab. Beim nächsten Drift kannst du nach Ende des Schubs wieder aufladen.

## Horizon 10.4 · Spurvorschau und stabilere Online-Rennen

[Jetzt spielen](https://solar-rush-game.flashteeo.workers.dev/) · [Mobile Rennansicht](docs/guide-104.png)

Unter der Zeit erscheint vor der nächsten Sperre oder dem nächsten Turbofeld die **Spurvorschau**. Das weiße Dreieck zeigt deine Position. Gestreifte Felder markieren Sperren, türkise Pfeile zeigen Turbo und goldene Pfeile zeigen die Energieroute im Sturm- oder Extremrennen. Die Meterzahl gibt die verbleibende Strecke an. Die Anzeige lässt sich auch in der Pause unter **Einstellungen → Spurvorschau** ausschalten. Sie lenkt und bremst nie für dich.

- **Touch** · Ziehe einen Daumen zwischen den Lenktasten hin und her und halte mit dem anderen den Turbo. Du kannst auch direkt zwischen Turbo und Bremse wechseln. Kurze Tastendrücke bleiben bis zum nächsten Simulationsschritt erhalten.
- **Grafik** · Die automatische Stufe verkleinert bei anhaltender Last zuerst die Auflösung. Im Performance-Modus sind Licht an den Streckenrändern, Fahrzeugschatten, Triebwerke und die Ziellinie besser erkennbar. Raketen folgen auch im Looping der lokalen Streckenausrichtung.
- **Verbindung** · Bricht ein WebSocket ab, wechselt das Spiel auf HTTP und versucht im laufenden Rennen einen Neuaufbau. Überlappende Eingabepakete werden beim Wechsel zusammengefasst. Bei längerer Funkstille erscheint ein Hinweis. Das Rennen läuft weiter.

### Tests für 10.4

Nach `npm ci` und `npm run build` prüfen `npm test` und `npm run test:touch` unter anderem alle Strecken, kurze Eingaben, zwei gleichzeitige Berührungen und die gespeicherte Anzeigeoption.

- `DROP_TEST=1 npm run test:eight` testet acht lokale Browser-Spieler und einen Zuschauer ohne 3D-Rendering. Der Gastgeber verliert absichtlich seine WebSocket-Verbindung. Der Test prüft den Wechsel auf HTTP, die Rückkehr zu WebSockets und identische Ergebnisse.
- `LAG_TEST=1 npm run test:network-logic` verzögert HTTP-Antworten um 340 oder 850 ms und vertauscht dadurch ihre Reihenfolge.
- `npm run test:flight-online` startet lokal einen Browser mit 3D-Grafik und sieben unabhängige HTTP-Piloten. Ein Lauf mit Software-WebGL im Modus Vector GL erreichte im Mittel 55,1 FPS und im Browser 17 ms mediane Paketlaufzeit bei einem medianen Abstand von 50 ms zwischen bestätigten Simulationsständen. Die interne Auflösung lag am Ende bei 384 × 216 Pixeln. Diese Messung gilt für den lokalen Test und erlaubt keine Vorhersage für die öffentliche Internetverbindung.

## Horizon 10.3 · Dein Hangar

[Jetzt spielen](https://solar-rush-game.flashteeo.workers.dev/) · [Hangar ansehen](docs/hangar-103.png)

Öffne **Hangar → Autos**, tippe auf ein Fahrzeug und wähle **Rennen starten**. Alle zehn Autos sind sofort verfügbar. Auf dem Handy kannst du durch die Liste wischen. Mit der Tastatur wechselst du mit den Pfeiltasten und bestätigst mit Enter. Ziehe am 3D-Modell, um es zu drehen.

- Mit dem Stern legst du Modelle in deinen **Favoriten** ab. Die Liste wird lokal gespeichert. Unter **Gleiter** zeigen gesperrte Fahrzeuge beim Antippen ihre Freischaltbedingung.
- Die **Werkstatt** speichert Lack, Effekt, Flügel, Düsen und Startnummer pro Modell. **Zurücksetzen** nimmt die Änderungen seit dem Öffnen der Werkstatt zurück.
- Im Hangar lädt ein neues Auto seinen Werkslack. Beim ersten Modellwechsel innerhalb der Werkstatt kannst du deinen aktuellen Lack mitnehmen. Gespeicherte Designs haben Vorrang.
- Die Farbfelder unter **Fahrverhalten** zeigen eine Vorschau. Ein verfügbarer Serienlack lässt sich beim Start übernehmen. Ein gesperrter Lack bleibt eine Vorschau.
- **Solaris**, **Falcon** und **Titan** bestimmen unabhängig von der Karosserie das Fahrverhalten.

## Horizon 10.2

[Jetzt spielen](https://solar-rush-game.flashteeo.workers.dev/) · [Alle zehn neuen Autos in Werksfarben](docs/autos-102.png)

Wähle **Hangar → Werkstatt → 10 neue Autos**. Mit den oberen Pfeilen vergleichst du die Modelle. Mit **Werkslack wählen** übernimmst du die zum Auto passende Lackierung. Alle zehn Karosserien stehen sofort zur Verfügung. Fahrverhalten und Kollisionen richten sich weiterhin nach dem gewählten Chassis. In klassischen Einzelrennen fahren bei der Wahl eines Autos auch vier KI-Rivalen mit neuen Karosserien.

- **27 Modelle** einschließlich der bisherigen Serie. Bestehende Modellnummern, Fahrzeuglevel und Podiumserfolge bleiben erhalten.
- **120 Lackierungen** mit vier anpassbaren Farben. Über die Reiter Werksfarben, Neon, Metall und Retro erreichst du die 40 neuen Lacke. Die unteren Pfeile blättern durch die gesamte Auswahl.
- **Drei neue Effekte** ergänzen Klarlack, Aurora und Meistergold. Rennstreifen, Zielflagge und Neonpuls funktionieren auch online. Die Performance-Ansicht vereinfacht die Muster und Details.
- Die Werkstatt speichert Änderungen im lokalen Browserprofil. Auf kleinen Bildschirmen kannst du den Bereich mit Flügeln, Düsen und Startnummer durch Scrollen erreichen.

![Gerenderte Fahrzeuge mit passenden Lackierungen](docs/autos-102.png)

Die Tests mit `npm test`, `node tests/workshop.mjs` und `node tests/airframes.mjs` prüfen unter anderem den Profilimport, die Zuschaueransicht auf dem lokalen Rennserver, die mobile Werkstatt und die Geometrie der Modelle. Mit `CARS=1 AUTO=1 FRAMES=300 node tests/fleet.mjs` kannst du acht Autos mit acht gleichzeitigen Raketen im selben Bild testen.

## Horizon 10.1

[Öffentlich spielen](https://solar-rush-game.flashteeo.workers.dev/) · [Tests und Messwerte](docs/update-101.md)

- **Raketenrennen → Online mit Freunden → Teamkampf · 4 gegen 4** öffnet einen privaten Raum. Teile den Link oder Code und starte das Rennen. Freie Plätze übernehmen KI-Piloten. Die Teams werden beim Start festgelegt. Jeder Zielplatz bringt acht bis einen Punkt, jeder gegnerische Treffer zwei Punkte. Bei gleicher Zeit teilen sich die Piloten den Platz. Die globale Zeitrangliste bleibt getrennt.
- Im Rennen siehst du dein Team links im Punktestand. Die Farbmarkierungen der Gleiter und das Radar zeigen Gold oder Cyan. **E** feuert auf Gegner, **Q** aktiviert den Schild. Auch Zuschauer sehen die Teamwertung.
- **Einstellungen → FPS und Ping** schaltet die Leistungsanzeige ein. Auf breiten Bildschirmen zeigt sie auch die Rendertechnik und interne Auflösung. Die Automatik kann jetzt auch im klassischen Einzelrennen, Raketenrennen, Teamrennen, Battle Royale, Ausscheidungsrennen und Bossduell auf die sparsame 3D-Ansicht wechseln. Wähle Hoch oder Ultra für die Detailansicht.
- **Ganzes Rennen ansehen** öffnet nach dem Zieleinlauf die Wiederholung mit Pause und Zeitleiste. Mit den Pfeiltasten oder den Schaltflächen springst du fünf Sekunden vor oder zurück. Leertaste pausiert und setzt die Wiedergabe fort. Die Tempotaste wechselt zwischen 1×, 2×, 0,25× und 0,5×. Beim Wechsel in einen anderen Tab pausiert die Wiedergabe.
- Raketenschüsse und Schilde reagieren lokal sofort. WebSocket liefert vor der endgültigen Datenbankantwort eine vorläufige Flugbahn und den Schildstatus. Nur bestätigte Daten zählen für Treffer, Platzierungen und Fortschritt.

## Horizon 10.0

[Jetzt spielen](https://solar-rush-game.flashteeo.workers.dev/) · [Messungen und Grenzen](docs/horizon.md)

![Regen über der Skyline mit acht sichtbaren Gleitern und einer Explosion](docs/horizon.jpg)

### So startest du

- **Einstellungen → Grafik** bietet Automatisch, Hoch, Ultra und Performance. Die automatische Ansicht wechselt im Online-Rennen bei Überlastung für den restlichen Lauf in eine vereinfachte 3D-Darstellung. Hoch und Ultra behalten die detailreichen Modelle. Ultra rendert mit höherer interner Auflösung.
- **Spielmodi → Horizon** bündelt die neuen Einzelspieler-Herausforderungen. In **Nova City** lenkst du frei mit A und D. Halte Turbo zum Steigen oder die Bremse zum Sinken. Die Anzeige führt dich jeweils zum nächsten der zwölf Ringe. **Battle Royale** entfernt bei jedem Schnitt den letzten der 14 Piloten. Im **Teamkampf** zählen die Plätze aller vier Teammitglieder und zwei Zusatzpunkte pro Raketentreffer. Die Zielerfassung verschont das eigene Team.
- Im **Extremrennen** warnt das HUD vor Lava, Tornados und einstürzenden Gebäuden. Nimm die goldene Spur mit gedrücktem Turbo, um auf geeigneten Abschnitten die nächste Sperre zu überfliegen. Im **Endlosrennen** verschärfen sich die Zeitlimits über mehrere Etappen. Die nächste Strecke startet automatisch. In der **Verfolgung** helfen Spurwechsel und Turbo gegen die Polizeigleiter.
- **Pilotenpass** zeigt deine Statistik, den Tagesbonus von 125 Credits und die wechselnden Monatsziele für 750 Credits. Der Tageswechsel erfolgt um Mitternacht UTC. Jedes Modell hat ein eigenes Level von 1 bis 100. Bei Level 5 eines Gleiters wird Helios verfügbar, nach zehn Rennsiegen Nachtfalke. Wähle das Modell im Hangar unter Werkstatt. Der Fortschritt bleibt im lokalen Browserprofil.
- **Ganzes Rennen ansehen** spielt den aktuellen Lauf ab dem Start mit Gleitern und Raketen ab. Die Aufnahme bleibt bis zum nächsten Rennen oder bis zur Rückkehr ins Menü im Arbeitsspeicher. Freiflug, automatische Endlos-Etappen und Zuschaueransicht erstellen keine Aufnahme.
- **Online** zeigt die Netzwerklaufzeit und die Verbindung an. Die Schnellsuche nutzt die bisherige Bestzeit auf dem Kurs und öffnet nach 20 Sekunden die Suche für andere Leistungsgruppen. Wer einen laufenden Raumcode kennt, kann über **Zuschauen** auch bei acht besetzten Plätzen folgen. Teile private Codes nur mit der gewünschten Gruppe.
- **Wochen-WM** wertet drei wechselnde Kurse von Montag bis Sonntag UTC. Für die **Weltsaison** zählen die besten bestätigten Zeiten pro Kurs im Kalendermonat. Für **Clan-Rennen** müssen mindestens zwei unterschiedliche Clan-Kürzel im Apex Club vertreten sein. Pro Clan geht die schnellste Zeit je Strecke in den Monatsrang ein. Mehr absolvierte Kurse haben Vorrang, bei Gleichstand entscheidet die kürzere Gesamtzeit. Raketenrennen bleiben ohne Ranglistenwertung.

### Grafik und Ton

Die Detailansicht verbindet tageszeitabhängige Beleuchtung mit Wolken, räumlichem Höhennebel und Reflexionen auf Glas und Lack. Auf Regenstrecken sind im Cockpit Tropfen sichtbar. Vegetation, Wasserfälle, Luftverkehr und Trümmer sind je nach Umgebung und Ereignis zu sehen. Klappen, Lackschäden und Triebwerksgeräusche reagieren auf das Rennen. Der Ton eines nahen Rivalen ändert sich mit Abstand und relativer Geschwindigkeit.

## Neu in 9.0

- **Grafik** · Die WebGL-Ansicht berechnet den Schatten des eigenen Gleiters in hoher Qualität. Metall, Carbon und Lack reflektieren das Umgebungslicht unterschiedlich. Sichtbare Flügelwirbel reagieren auf Drift, Turbo und Windschatten. Auf nassen Kursen zeichnen Tropfen kleine Wellen auf die Fahrbahn. Raketen erzeugen Feuerbälle, Schilde blaue Druckwellen. Die schnelle Ansicht für Online-Raketenrennen zeichnet Wetter, Lack und Explosionen vereinfacht.
- **Hangar → Werkstatt** · Wähle Sichelflügel und Ionenring-Düsen. Aurora lässt einen Farbverlauf über die Karosserie wandern. Erreiche mit demselben Modell auf fünf verschiedenen Strecken ein Podium in lokalen Feldrennen, um Meistergold zu erhalten. Jedes der 15 Modelle hat seine eigene Sammlung. Die Werkstatt zeigt den Fortschritt.
- **Sturmserie** · Überfliege auf geeigneten Abschnitten die nächste Sperre, indem du mit gedrückter Turbotaste über ein goldenes Feld fährst. Im Sonnensturm bringt Gold auch zwei Sekunden Schub. Die sechs Monatsränge von Bronze bis Legende belohnen jeden Aufstieg mit 150 CR.
- **Fahrgefühl** · In Sturmserie, Boss Rush und Duell kannst du nach etwa einer Sekunde dicht hinter einem Gegner zur Seite ziehen und einen kurzen Extraschub holen. Rivalen nutzen abhängig von ihrer Fahrweise Phase, Energiereserven oder einen Zwischensprint.
- **Rennleitung** · Aktiviere den deutschen Kommentator unter Einstellungen, wenn dein Browser Sprachausgabe unterstützt. Er verwendet die Stimmen des Geräts. Lokale Podiumsplätze bekommen eine Siegerehrung.
- **Online** · Privatcup und Raketencup umfassen drei Läufe. Teile den Raumcode oder lade Clubfreunde ein. Die Teilnehmer stimmen nach jedem Lauf über die Strecke ab und treten der Revanche bei. Die Gesamtwertung berücksichtigt nur menschliche Startplätze. Bestehende Freundeslisten und Clans bleiben im Club.
- **Übertragung** · Fahrbefehle und Serverantworten nutzen bei erfolgreichem Verbindungsaufbau einen WebSocket mit der Route `/api/live`. Die Serverphysik bleibt maßgeblich. Bei Verbindungsfehlern wechselt der Client für den Rest des Rennens zu HTTP. Die lokale Spiel-ZIP enthält die Laufzeitbibliothek `ws` samt Lizenz.

### Tests für Aurora

`npm test` prüft auch die Turnierwertung und die Freischaltungen. `npm run test:eight` prüft acht lokale Browser mit WebSockets bei ausgeschaltetem Renderer. `LAG_TEST=1 node tests/network-logic.mjs` prüft den HTTP-Ersatz bei vertauschten Antworten. Für die WebGL-Testbilder erst `npm run dev -- --port 5123`, dann `node tests/cinema.mjs` in einem zweiten Terminal ausführen. Die Aufnahmen nutzen definierte Testpositionen und einen inszenierten Treffer.

## Upgrades im Rennen

Unter **Einstellungen → Fähigkeiten** belegst du drei Plätze mit einer Auswahl aus 13 Fähigkeiten. Wähle zuerst die Taste, dann die Fähigkeit. Bereits belegte Fähigkeiten tauschen die Plätze. Die Auswahl bleibt lokal gespeichert.

- **Nachbrenner** aktiviert den Turbo für 2,8 Sekunden. **Reaktor** ermöglicht 6 Sekunden Turbo ohne Energieverbrauch. **Katapult** beschleunigt sofort auf rund 540 km/h.
- **Magnet** sammelt 6 Sekunden lang Turbofelder quer über die Strecke. **Verstärker** verdoppelt 7 Sekunden lang Energie und Turbodauer neuer Felder.
- **Panzer** schützt 5 Sekunden vor Schäden. **Leitplanke** lässt dich 8 Sekunden verlustfrei abprallen. **Reparatur** beendet einen Aufprall und stellt Fahrt und Stabilität wieder her.
- **Präzision** reduziert 6 Sekunden lang Kurvendrift. **Spurpilot** steuert 5 Sekunden zur nächsten freien Spur, solange du nicht selbst lenkst.

Die Tabelle zeigt die Standardbelegung. Drücke die Zahlentaste oder tippe auf die entsprechende Schaltfläche im Rennen. Jede Aktivierung startet eine gemeinsame Abklingzeit von 18 Sekunden. Im Multiplayer prüft der Server die Eingaben. Auf dem Controller entsprechen die Tasten dem Xbox-Layout.

| Taste | Controller | Wirkung |
| --- | --- | --- |
| 1 | L3 | Tarnung für 3,5 Sekunden. Gegner sehen dich weder auf der Strecke noch auf dem Radar. Raketen verfehlen dich, wenn du beim Einschlag getarnt bist. Dein eigener Gleiter bleibt als Orientierung sichtbar. |
| 2 | R3 | Phasenantrieb für 4 Sekunden. Du fliegst durch Sperren. Fahrbahnränder und Raketen bleiben gefährlich. |
| 3 | Steuerkreuz oben | Bis zu 45 Energiepunkte sofort. Bei vollem Akku bleibt die Fähigkeit bereit. |

## Zehn zusätzliche Fahrzeuge

Wähle **Hangar → Werkstatt → Modell**. Alle 14 Spezialmodelle verwenden die Fahreigenschaften des gewählten Grundmodells. Die Modellauswahl wird beim Start eines Online-Rennens übertragen. Lackierung und Anbauteile bleiben lokal.

| Raptor | Trident |
| --- | --- |
| ![Raptor](docs/model5.png) | ![Trident](docs/model6.png) |

| Halo | Arrow |
| --- | --- |
| ![Halo](docs/model7.png) | ![Arrow](docs/model8.png) |

| Scorpion | Orca |
| --- | --- |
| ![Scorpion](docs/model9.png) | ![Orca](docs/model10.png) |

| Comet | Mirage |
| --- | --- |
| ![Comet](docs/model11.png) | ![Mirage](docs/model12.png) |

| Atlas | Eclipse X |
| --- | --- |
| ![Atlas](docs/model13.png) | ![Eclipse X](docs/model14.png) |

## Weitere Modelle und Lackierungen

| Manta | Kestrel |
| --- | --- |
| ![Manta](docs/manta.png) | ![Kestrel](docs/kestrel.png) |
| **Hammerhead** | **Spectre** |
| ![Hammerhead](docs/hammerhead.png) | ![Spectre](docs/spectre.png) |

Die WebGL-Ansicht behält die Rümpfe und Anbauteile im gesamten sichtbaren Feld bei. Mit der Entfernung verblassen die Schatten und der Lichtschein auf der Strecke. Für volle Auflösung wähle **Einstellungen → Auflösung → Hoch**. Auf langsamer Hardware kann das die Bildrate senken. Im automatischen Modus kann das Online-Raketenrennen auf eine vereinfachte Ansicht wechseln. Andere Spieler sehen das gewählte Modell mit einer lokalen Lackierung.

## Neu in 8.0

Wähle zuerst eine Strecke und öffne **Spielmodi → Sturmserie**. In der Einzelspieler-Serie beginnt jeden UTC-Monat eine neue Saison. Sechs Kapitel führen von Bronze bis Legende. Deine Rivalen wechseln mit dem Rang. Ab 20, 50, 90, 140 und 200 Punkten gibt es jeweils 150 Credits. Nur dein bestes Ergebnis je Strecke zählt. Der Saisonrang wird im Profil gespeichert und ist unabhängig von der Online-Rangliste.

- Durchbrich mit aktivem Turbo drei Sperren. Einzelne Sperren schwingen seitwärts. An einer Gabelung der Fahrspuren liefert das blaue Feld Schub und das goldene 45 Energie. Die vier Turbo-Farben im Saisonmenü sind rein optisch.
- Nach einem klassischen Rennen, Zeitfahren oder Sturmrennen kannst du die ganze Fahrt erneut ansehen. Escape beendet die Wiederholung. Die Aufzeichnung bleibt im Arbeitsspeicher.
- Die Lenkung reagiert beim Gegenlenken und Loslassen schneller. Nässe, Reflexionen, Nebel und Niederschlag variieren je nach Strecke und Zeit. Die Kamera reagiert auf Tempo und Windschatten.
- Im Multiplayer dürfen neue Raketen- und Schildbefehle einen zusätzlichen Sendeplatz nutzen. Bei gleichmäßig langen Antwortzeiten steigt das reguläre Limit von zwei auf drei parallele Anfragen. Bei starken Schwankungen sinkt es wieder. Positionskorrekturen berücksichtigen die letzte bekannte Geschwindigkeit. Für einen Versionswechsel vor dem gemeinsamen Rennen die Seite auf allen Geräten neu laden.

## Erster Rennlauf

Im Hauptmenü zeigt **Erster Rennlauf** die Steuerung für Tastatur oder Touch. Öffne die Karte für eine kurze Einführung oder wähle direkt **Rennen starten**. Die vollständige Steuerung findest du jederzeit über das Gamepad-Symbol im Menü.

**Weiterfahren** startet die zuletzt gefahrene reguläre Strecke von der Startlinie im aktuell gewählten Rennen oder Zeitfahren. Durchblättern ändert diesen Schnellzugriff nicht. Online-Räume, Spezialregeln und Zwischenstände werden dabei nicht wiederhergestellt. Tagessprints, Verfolgungen und eigene Kurse ersetzen den gespeicherten Kurs nicht.

## Spielen ohne Internet

Entpacke die [Spiel-ZIP](https://github.com/flashteeo-ux/Solar-rush-game/raw/refs/heads/main/downloads/Solar-Rush-10.4.zip) vollständig. Für die Einzelspieler-Modi genügt **Solar-Rush-10.4.html**. Für den kompletten Club und Rennen im Heimnetz brauchst du Node.js 24. Der enthaltene Server benötigt keine weiteren Installationen.

| Modus | Start |
| --- | --- |
| Nur auf diesem Rechner | **Start.cmd** (Windows), **Start.command** (Mac/Linux) oder `node start.mjs` |
| Mit Freunden im WLAN | `node start.mjs --lan` im Ordner der entpackten ZIP. Alle öffnen dieselbe angezeigte Adresse |
| Öffentlich im Internet | [Webversion](https://solar-rush-game.flashteeo.workers.dev/) |

**Apex Club → Spielstand als Datei** überträgt deinen Fortschritt zwischen Browsern und Servern. Exportiere vor einem Wechsel eine JSON-Datei. Beim Import legt das Spiel eine lokale Sicherung an. Mit **Vorigen Stand laden** kannst du den Import rückgängig machen. Die Datei enthält keine Zugangscodes.

## Flux-Liga · Version 7.0

Öffne **Spielmodi → Flux-Liga**. Im Einzelspieler forderst du auf zwölf bestehenden Kursen jeweils einen anderen KI-Piloten heraus. Orbit ist sofort offen, Nova ab vier Sternen und Zenit ab zehn. Die Spur und die Entfernung zum nächsten Ring stehen unter der Rennzeit.

- Jeder der zehn Ringe bringt zwölf Energiepunkte. Drei Treffer in Folge geben dir 1,65 Sekunden Extraschub. Ein verpasster Ring unterbricht die Serie. Für deinen Gegner gelten dieselben Regeln.
- Zieleinlauf, Sieg und das Ringziel der Klasse (6, 7 oder 8 Treffer) bringen je einen Stern. Du kannst die Ziele in verschiedenen Läufen erreichen. Pro neuem Stern bekommst du einmalig 75 Credits.
- Die Liga speichert eigene Bestzeiten. Im klassischen Rennen und Zeitfahren zeigt die Auswertung deine ideale Zeit aus den vier schnellsten Sektoren und den größten Zeitverlust. Beide Modi haben eigene Sektorrekorde.

Deine Daten bleiben im jeweiligen Browserprofil. Beim Wechsel von einer älteren HTML-Datei zu einer neuen können Browser getrennte Speicher verwenden. Sichere dein Profil vor dem Wechsel über den Club.

## Apex Club · Version 6.2

Öffne **Apex Club → Konto → Jetzt registrieren**. Speichere den privaten Anmeldecode in einem Passwortmanager und klicke auf **Code gesichert · Weiter**. Wähle deinen öffentlichen Pilotennamen. Auf einem zweiten Gerät wählst du **Mit Code anmelden**. Du brauchst keine E-Mail und kein selbst gewähltes Passwort. Der Code gewährt vollständigen Zugriff. Er kann bei Verlust nicht wiederhergestellt werden. Teile nur den sechsstelligen Raumcode mit Freunden. Codes gelten nur für den Server, auf dem du sie erstellt hast.

### Schnellere Reaktionen im Rennen

Der Client sendet Eingaben während der Fahrt in zeitlich überlappenden Paketen mit einem dynamischen Limit von bis zu neun offenen Anfragen und einem reservierten Platz für dringende Eingaben. Bei längerer Antwortzeit passt er die Sendefrequenz an. Jedes Paket enthält alle noch nicht bestätigten Eingaben bis zur Paketgrenze. Veraltete Antworten setzen den Spielstand nicht zurück. Schild und Raketen werden lokal vorab dargestellt. Der Server bestätigt Schüsse, Treffer und Platzierungen. Bei abweichender Zielerfassung wird die vorläufige Anzeige berichtigt. Eine schnelle Bildrate und kurze Antwortzeiten hängen weiterhin vom Gerät und von der Verbindung ab.

### Tour und Community

Öffne **Apex Club** oben im Hauptmenü. Auf kleinen Bildschirmen heißt der Knopf **Apex**.

* **Tour** wechselt montags um 00:00 Uhr UTC. Fliege drei Etappen als Zeitflug, gegen KI und mit Raketen. Die beste Zeit jeder Etappe zählt. Der Sonnenstand und die Farbe des Horizonts ändern sich auf Tagesstrecken mit deinem Fortschritt.
* **Wertung** zeigt bis zu 100 Piloten. Zuerst zählt die Zahl abgeschlossener Etappen, dann die Gesamtzeit. Teile deine Zeiten bewusst über **Meine Zeiten teilen**. Die Community-Wertung basiert auf lokalen Angaben. Für servergeprüfte Zeiten nutze **Online → Weltrangliste**.
* **Freunde** verbindet zwei Profile über den exakten Pilotennamen. Nach Annahme der Anfrage kannst du in einer privaten Lobby Freunde direkt einladen. Der Empfänger öffnet **Freunde**, wählt den Raum und bestätigt mit **Beitreten**. Der offene Freunde-Bereich prüft alle fünf Sekunden auf neue Einladungen, solange du keinen Namen eingibst. Bei Verbindungsproblemen hilft **Aktualisieren**.
* **Clan** verbindet Piloten, die dasselbe Kürzel wählen. Jeder kann einem offenen Clan beitreten. Das Kürzel erscheint in der Wochenwertung.
* **Strecken** veröffentlicht deinen letzten Entwurf aus dem Editor. Andere Piloten können ihn bewerten und im Editor zum Testflug öffnen.
* **Konto** verwaltet Anmeldung und manuelle Serversicherungen. Beim Laden legt das Spiel zuerst eine lokale Kopie an. Melde dich auf gemeinsam genutzten Geräten ab. Der aktuelle Spielstand bleibt im Browser. Andere Personen am Gerät können ihn sehen.
* **Revanche** erscheint nach dem Online-Rennen. Jeder Pilot im Ziel hat eine Stimme und kann sie ändern. Der Gastgeber eröffnet die nächste private Lobby. Bei gleicher Stimmenzahl gewinnt die kleinere Kursnummer. Ohne Stimmen bleibt der Kurs. Der Modus bleibt immer erhalten.

### Betrieb

Rennen und Club verwenden denselben Spielserver. Lokal liegen alle gemeinsamen Daten in SQLite unter **data/league.sqlite**. Die öffentliche Website nutzt ihre eigene D1-Datenbank. Jeder Server führt eigene Konten, Ranglisten und Strecken. Es erfolgt kein automatischer Abgleich. Persönliche Einstellungen und aktuelle Spielstände bleiben im Browser.

Nur angemeldete Nutzer können Pilotennamen, Kürzel, veröffentlichte Kurse, Likes und geteilte Zeiten sehen. Serversicherungen sind auf die eigene Benutzer-ID beschränkt. Freunde und Einladungen sind nur für die beteiligten Konten sichtbar. Die Online-Kennung für die servergeprüften Rennen verbleibt im Browser. Bei einem Gerätewechsel wird diese Kennung nicht mit dem Server-Spielstand übertragen.

`npm test` umfasst die Spieltests und einen isolierten PostgreSQL-Test der Zugriffsregeln. `node tests/apex-browser.mjs` fährt alle Etappen mit beschleunigter Uhr ohne 3D-Ausgabe. `FLEET=1 node tests/network-logic.mjs` prüft acht Browser-Clients inklusive Abstimmung und Revanche auf einem lokalen Server. Diese Tests messen keine Grafikleistung.

## Raketenrennen mit Freunden

[Im Browser spielen](https://solar-rush-game.flashteeo.workers.dev/)

1. Wähle die Strecke und öffne **Raketenrennen → Online mit Freunden → Privater Raum für Freunde**. Alternativ findest du den Spezialmodus unter **Online**.
2. Teile über **Link kopieren** die Einladung. Der Link öffnet direkt die Einladung mit dem sechsstelligen Code, ohne auf die Rangliste zu warten. Deine Freunde drücken **Beitreten**. Jeder braucht ein eigenes Gerät oder Browserprofil. Wer den Link kennt, kann bis zum Start beitreten.
3. Der Gastgeber klickt auf **Rennen starten**. **Freie Plätze mit KI auffüllen** ist voreingestellt. Zu zweit startet ihr mit sechs KI-Gegnern, allein mit sieben. Über **Offener Raketenraum** können auch andere Spieler den Raum in der Liste finden.
4. **E** feuert auf einen Gegner vor oder neben dir in bis zu 240 Metern Entfernung. Halten löst weitere Schüsse aus. **Q** aktiviert den Schild für 1,2 Sekunden. Die Rakete verfolgt dich bis 0,35 Sekunden vor dem Einschlag. Nutze dann einen schnellen Spurwechsel. Felder laden Munition nach.

Der Server entscheidet über Ziel, Treffer und Rennzeit. Lag und Paketverluste können die sichtbare Warnzeit verkürzen. Das Zielergebnis zeigt Treffer, Abwehr und Ausweichmanöver. Die Raketenrennen zählen weder für Weltrangliste noch Wochenliga. Ein privater Raum ist in der öffentlichen Liste unsichtbar. Die Website selbst ist öffentlich.

## Infinity · Basisfunktionen

Wähle **Raketenrennen → Gegen KI starten** auf Velocity Bay. Starte mit drei Raketen und warte auf die Zielmarkierung. Feuere beim Ausfahren aus dem Looping auf einen Rivalen. Ein Treffer kostet ihn Tempo. Bei Raketenalarm kannst du spät die Spur wechseln oder den Schild aktivieren. Turbofelder laden je eine Rakete nach, maximal vier. Der Schild hält 1,2 Sekunden und lädt danach fünf Sekunden lang.

* In **Einstellungen → KI-Stärke** oder vor dem Raketenrennen wählst du Einsteiger, Sport oder Elite. Die 13 Rivalen prüfen beim Überholen den rückwärtigen Verkehr, nehmen vor blockierten Spuren Gas weg und nutzen freie Ausfahrten zum Beschleunigen. Auf Elite reagieren sie besonders schnell. [Fahrstile, Lernsystem und Testdaten](docs/fahrer.md)
* Unter **Spielmodi** warten drei neue Aufgaben. Gewinne bei **Boss Rush** zwei von drei Zwischenwertungen gegen wechselnde Rivalen. Bring beim **Frachttransport** mindestens die Hälfte der Ladung rechtzeitig ins Ziel. Verbinde in der **Stunt Arena** Drifts, Turbofelder und schnelle Stunts zu einer Serie mit bis zu fünffachem Multiplikator.
* Wähle im **Hangar → Sponsoren & Lacke** einen Vertrag. Für ein abgeschlossenes reguläres Einzelspiel erhältst du 50 Credits plus Vertragsbonus. Mit Orion bringen zwei Raketentreffer 100 zusätzliche Credits. Alle vier Sonderlacke sind rein kosmetisch. Die Speicherung erfolgt im Browser.
* Raketen gibt es im Spezialmodus online und gegen KI. Klassische Bestzeiten und Online-Rangläufe bleiben getrennt. Die ZIP enthält das Offline-Spiel. Für Online-Rennen wird eine gemeinsame Serverinstanz benötigt.

## Losfliegen

Öffne für den Einzelspieler **dist/index.html** im Projekt oder **Solar-Rush-10.4.html** aus der entpackten Spiel-ZIP mit einem aktuellen Browser mit WebGL 2. Die Offline-Datei enthält das komplette Einzelspiel mit Musik, Schriften und Gleitern. Falls der Browser lokale Dateien blockiert, verwende die Serverversion. Bei niedriger Bildrate hilft **Einstellungen → Auflösung → Reduziert**.

Für einen ersten Looping wähle **Velocity Bay**. Halte in der Mitte die Spur und nimm die beiden Turbofelder im Looping mit. Der Gleiter beschleunigt automatisch und folgt den Rampen. In der Luft kannst du seitlich lenken. Die Wände kosten Tempo. Hinter einem KI-Gleiter lädt der Windschatten deinen Turbo auf.

| Aktion | Tastatur | Gamepad |
| --- | --- | --- |
| Lenken | A und D oder ← und → | Linker Stick oder Steuerkreuz |
| Drift | Leertaste halten und lenken, zum Stabilisieren loslassen | Rechter Stick nach unten oder Steuerkreuz unten |
| Turbo | Umschalttaste halten | A oder RT |
| Bremsen | S oder ↓ | B oder LT |
| Rakete und Schild | E und Q | X und Y oder RB und LB |
| Pause oder Online-Ausstieg | Esc oder P | Start |
| Neustart im Einzelspiel | R | Im Pausenmenü |
| Strecke wechseln | ← oder → | LB oder RB |
| Kamera wechseln | C | Einstellungen |
| Ton oder Vollbild | M oder F | Menütasten auswählen |

Auf dem Touchscreen lenkst du mit dem linken Daumen. Bremse und Turbo liegen rechts. Der Browser kann für den Ton eine Berührung verlangen.

Mit **C** wechselst du zwischen Nahansicht, weiter Kamera und Cockpit. Unter **Pause → Fotomodus** kannst du im Einzelspiel die Kamera drehen, Höhe, Zoom und Neigung einstellen und mit **Foto speichern** ein PNG exportieren. Es gibt fünf Bildstile einschließlich Original. Browser ohne Filterunterstützung speichern das Original.

## Einzelspiel und Spielmodi

**Strecke wählen** öffnet 100 Kurse in zwölf Welten. Zusammen sind es 607,2 km mit 158 Loopings und 168 Sprüngen. Filtere nach Welt, Stunts oder offenen Zielen. Die ersten 24 Kurse bilden die Meisterschaft und die Grundlage für den Tagessprint.

| Modus | So spielst du |
| --- | --- |
| Rennen | Überhole 13 KI-Piloten. Beim ersten Podium auf jedem der ersten vier Kurse erhältst du eine Lackierung. |
| Zeitfahren | Schalte unter **Einstellungen → Modus** um. Ab der zweiten vollständigen Fahrt siehst du den Geist deiner Bestzeit. |
| Tagessprint | Fliege 2,4 km im Solaris. Für Gold, Silber oder Bronze brauchst du höchstens 22, 25 oder 29 Sekunden. Täglich um 00:00 UTC wechselt der Kurs. |
| Grand Prix | Sammle in 24 Rennen Punkte. Pro Lauf gibt es von Platz 1 bis 14 jeweils 25, 20, 16, 13, 11, 9, 8, 7, 6, 5, 4, 3, 2 und 1 Punkt. Bei Gleichstand entscheidet der letzte Lauf. |
| Teamrennen | Gold tritt gegen Cyan an. Alle sieben Platzierungen pro Team zählen. Platz 1 bringt 14 Punkte, Platz 14 einen. Ab 53 Punkten gewinnt dein Team. |
| Eliminator | Sobald die Spitze 14, 28, 42, 56, 70 oder 84 Prozent erreicht, scheiden jeweils die letzten zwei aus. Am Ende bleiben zwei Gleiter. |
| Duell gegen Apex | Miss dich im direkten Duell mit dem Spitzenpiloten. |
| Verfolgung | Wechsle die Spur und nutze Turbo, wenn dir die Verfolger zu nahe kommen. Bei 100 Prozent stoppt dich die Polizei. |
| Endlos-Staffel | Erreiche die Sektorgrenzen für mehr Zeit. Jedes Turbofeld bringt eine halbe Sekunde. Bis zu sechs Restsekunden nimmst du in die nächste Etappe mit. |
| KI-Zwilling | Beende ein Rennen oder Zeitfahren auf diesem Kurs. Dein Zwilling lernt pro 25 Meter deine Linie, Lenkung und Nutzung von Turbo und Bremse. Fordere seinen simulierten Geist heraus. |

Öffne **Spielmodi** für die Meisterschaft und die besonderen Wettbewerbe. Im Teamrennen, Eliminator und Apex-Duell liefert ein sauberer Drift bis zu zwölf Turboeinheiten. Lenke bei hoher Geschwindigkeit durch eine Kurve und lass die Lenkung wieder los. Bremsen und Bandenkontakt unterbrechen den Drift.

## Hangar und Streckeneditor

Im **Hangar** stehen drei Gleiter zur Wahl. Solaris ist ausgewogen, Falcon lenkt schneller ein und Titan verliert bei Treffern weniger Tempo. Neben den sechs regulären Lackierungen bietet die **Werkstatt** 120 weitere Designs. Unter **Hangar → Werkstatt → Modell** wählst du aus 16 weiteren Gleitern und 10 Autos. Die Rümpfe übernehmen die Fahreigenschaften des gewählten Gleiters. Passe vier Farben, Flügel, Düsen und die Startnummer von 00 bis 99 an. Die Werkstatt ändert nur das Aussehen.

Unter **Spielmodi → Streckeneditor** wählst du eine der 100 Vorlagen. Die Streckenform bleibt erhalten. Setze mit **Turbo**, **Barriere** und **Löschen** die Felder pro Spur. Ein neuer Startwert verteilt sie neu. Bis zu 50 Änderungen lassen sich zurücknehmen. **Speichern** sichert den Entwurf im Browser. Mit **Kopieren** und **Importieren** kannst du den Code weitergeben. **Testflug** startet ohne Wertung.

## Karriere und KI

- Die 300 Streckensterne kannst du über mehrere Fahrten sammeln. Unter **Spielmodi → Aufträge & Erfolge** findest du 200 Meilensteine in 20 Serien und je drei Tages- und Wochenaufträge. Die Tagesaufträge wechseln um Mitternacht UTC, die Wochenaufträge montags.
- Ein gewerteter Einzelspielabschluss bringt 50 XP, jedes Turbofeld 5 und jeder neue Stern 50. Im Rennen gibt es zusätzlich viermal die Platzierungspunkte, im Tagessprint ab Silber 50 Bonus-XP. Erfolge und Aufträge zahlen automatisch XP aus. Alle 500 XP steigst du ein Level auf.
- Die KI lernt nach vollständigen Rennen lokal pro Kurs. Sie bewertet Spurwahl, Treffer und Turboeinsatz. Auch nach Trainingsstufe 10 aktualisiert sie ihre Bewertungen. Online-Fahrten und Zeitfahren verändern die 13 Rivalen nicht. Dein persönlicher Zwilling lernt separat.
- Der Grand Prix speichert nach jedem Lauf. Bestzeiten, Lackierungen, Karriere und gültige 24er-Cups aus Version 3 bleiben beim selben Browserprofil und Ursprung erhalten. Eine andere Adresse oder ein neuer Dateipfad kann einen eigenen Speicherstand haben.

## Online fahren

Wähle eine Strecke, danach **Online**. Alle, die mitfahren, brauchen Zugriff auf dieselbe Serverversion. Ein Raumcode ändert die Freigabe der Website nicht.

- **Schnellduell** sucht einen zweiten Piloten auf demselben Kurs. Sobald ihr beide bereit seid, startet automatisch der Countdown.
- **Offener Raum** erscheint in der Liste. Mit **Aktualisieren** holst du neue Räume.
- **Privater Raum** ist nur über den sechsstelligen Code auffindbar. **Link kopieren** übernimmt den Code in den Einladungslink. Der zweite Pilot öffnet den Link und klickt auf **Beitreten**. Jeder Pilot braucht ein eigenes Gerät oder Browserprofil. In offenen und privaten Räumen ergänzt der Server beim Start das Feld auf acht Piloten. Die Lobby zeigt dem Gastgeber die freie Platzzahl an. Ohne KI braucht ihr mindestens zwei Menschen. Wer nach dem Start aussteigt, wird im laufenden Rennen nicht ersetzt.
- **KI-Piloten** tragen den Zusatz **KI** vor ihrem Namen. Alle sehen dieselben serverseitig gesteuerten Gegner auf Sport-Niveau. Im Raketenrennen schießen sie, laden Munition auf Turbofeldern nach und können ausweichen oder sich mit Schilden schützen. KI-Zeiten zählen nur für das jeweilige Rennen.
- **Weltranglauf** startet allein auf dem gewählten Kurs. Auch klassische private und offene Online-Rennen zählen. Der Server speichert pro Kurs und Pilotenkennung die schnellste Zeit. **Top 50** zeigt die besten Zeiten und den eigenen Rang. Zeitgleichheit ergibt denselben Rang.
- **Wochenliga** summiert die Punkte deiner besten Online-Zeit pro Kurs von Montag bis Sonntag UTC. Die ersten zehn Plätze bringen 100, 80, 60, 50, 40, 32, 25, 20, 15 und 10 Punkte. Ab Platz elf gibt es fünf Punkte. Die Punkte ändern sich mit der Platzierung. Die dauerhaften Bestzeiten bleiben beim Wochenwechsel erhalten.
- Die Gleiter kollidieren online nicht miteinander. Alle starten auf derselben Höhe. Die KI verteilt sich zum Start über die Breite der Strecke. Bei Überlappung werden andere Gleiter ausgeblendet. Online läuft die Uhr auch bei Esc weiter. Ein längerer Verbindungsabbruch beendet den Versuch. Ein Warteraum schließt nach fünf Minuten.

Der Browser erzeugt eine zufällige Kennung. Der Server leitet daraus eine pseudonyme ID ab. Der angezeigte Rufname, das verwendete Modell und die Bestzeit sind für Mitspieler sichtbar. Wenn du die Browserdaten löschst, verlierst du die Zuordnung zur bisherigen Kennung. Es gibt keine Kontenwiederherstellung. Eine separate Serverinstallation hat ihre eigene Datenbank. Bislang gibt es keine Absicherung gegen automatisiertes Fahren oder Mehrfachkonten.

## Eigener Server und Entwicklung

Node.js 24 enthält die SQLite-Laufzeit. Das entpackte Projekt enthält bereits die gebaute Version. Starte mit `npm start` im Projektverzeichnis. Öffne http://127.0.0.1:3000/. Der Server bindet standardmäßig nur an die lokale Adresse. Der optionale LAN-Modus öffnet den Port auf allen Netzwerkschnittstellen und verwendet unverschlüsseltes HTTP. Verwende ihn nur im vertrauenswürdigen Heimnetz. Für öffentlichen Betrieb braucht es HTTPS, Lasttests und Schutz gegen Missbrauch. Die Datenbank liegt in **data/league.sqlite**. Für Sicherungen den Server zuerst stoppen.

```sh
npm ci
npm test
npm run build
npm start
```

Mit `npm run dev` läuft die rein lokale Frontend-Entwicklung. Der Produktionsserver nutzt **dist/index.html**. Das Backend **server/api.js** prüft Eingabepakete, Spielzeit und Fortschritt mit derselben 120-Hz-Simulation wie der Client. Während des Rennens überträgt der Client die Steuerbefehle. Der Server speichert Zwischenstände für wiederholbare Anfragen und berechnet die Zielzeit. Die Bewegung entfernter Spieler wird zwischen Antworten geglättet. Die lokale SQLite-Datenbank aktualisiert **server/sqlite.js** beim Start anhand von `PRAGMA user_version`. Sichere bestehende Datenbanken vor dem Upgrade.

Für einen eigenen Cloudflare Worker erzeuge nach dem Frontend-Build mit `node server/build-worker.js` das Modul **stage/worker/index.js**. Binde die D1-Datenbank als **DB** ein. Führe ausstehende Migrationen genau einmal in Reihenfolge aus. **drizzle/0000_races.sql** legt Räume, Piloten und Bestzeiten an. **drizzle/0001_weekly.sql** ergänzt die Wochenwertung und den Index für die Schnellsuche. **drizzle/0002_club.sql** ergänzt den Club. Prüfe danach, ob zwei Browserprofile auf demselben Kurs ein Schnellduell starten und beide Zeiten in der Wochenliga erscheinen.

- **src/course.js**, **src/flight.js** und **src/race.js** berechnen Kurse, Flugbahnen und Bewegung. **src/ai.js** verwaltet das Training.
- **src/scene.js** verbindet Three.js, Beleuchtung, Wetter, 3D-Modelle und reduzierte Detailstufen. Reflexionen auf nassen Stadtpisten sind bei reduzierter Qualität und in Stunts deaktiviert.
- **art/solaris.blend** enthält das bearbeitbare Basismodell. **public/models/solaris.glb** ist der Export. Die Varianten werden in **src/bodykits.js** erzeugt. `blender -b -t 2 --python art/solaris.py` überschreibt die beiden Modelldateien. Manuelle Änderungen vorher sichern.
- **src/audio.js** erzeugt zwölf Musikvarianten, Motorgeräusche und Effekte für Absprung, Landung, Drift und Ausscheiden. Die Lizenztexte für Three.js und die Schriften stehen unter **Einstellungen → Lizenzen**.

## Tests

Für den Spezialmodus prüft `node --test tests/netcombat.test.js` unter anderem Wiederholungen von Paketen, Salven, Ausweichen und die Trennung von Ranglisten. `npm run test:network-rockets` startet zwei Chromium-Profile mit einer temporären SQLite-Datenbank und prüft den Beitritt per Link sowie beide Zielanzeigen. Auf Systemen ohne Grafikbeschleunigung ersetzt `npm run test:network-logic` nur die 3D-Darstellung und führt denselben Browsertest aus. Mit `SLOW_FRAMES=1 npm run test:network-rockets` bleiben die 3D-Szenen aktiv. Dabei liegen zwischen Grafikframes im Rennen mindestens 3,2 Sekunden. Der zweite Pilot setzt am Start Turbo ein, damit beide Gleiter unterschiedliche Positionen haben.

`npm test` prüft unter anderem die Übergänge an Loopings und Sprüngen, die KI, Lernfortschritte, Tagessprints, Speicherstände, Raumzugriff, doppelte Pakete und Zeitabgleich auf allen 100 Strecken. `npm run balance` und `node tests/balance.mjs --training` erzeugen neue Vergleichsdaten.

`node tests/club-browser.mjs` prüft Registrierung, Wiederanmeldung, Kontolöschung und Dateiübertragung in einer isolierten lokalen Datenbank. Für die Browserprüfungen verwende Chromium unter /usr/bin/chromium oder setze BROWSER_PATH. Nach `npm run build` prüft `npm run test:network` zwei gleichzeitige Clients mit eigener lokaler Testdatenbank auf Port 4176. `npm run test:rocket` testet Schuss, Schild und Wechsel zum klassischen Rennen. `npm run test:browser` sperrt das Netzwerk und testet die eingebettete HTML-Datei. `node tests/tour.mjs` prüft die Bedienoberfläche mit simuliertem 3D-Renderer. `node tests/workshop.mjs` prüft das Anpassen und Wiederherstellen der Designs mit WebGL. Für weitere Tests gegen eine laufende Instanz verwende etwa `URL=http://localhost:3000/ npm run test:touch`. Das funktioniert auch für `test:ghost`, `test:upgrade` und `test:visual`. Tests auf echten Mobilgeräten, mit physischen Controllern und über mehrere Kontinente stehen aus.
