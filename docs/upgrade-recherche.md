# Solar Rush 3 · Recherche zu Rennen und Online-Wertung

Alle verlinkten Quellen wurden am **19. Dezember 2026** abgerufen. Die Spalte rechts enthält Entscheidungen und Prüfvorschläge für Solar Rush. Die Beispiele aus anderen Spielen belegen weder eine bestimmte Spielerzahl noch eine zu erwartende Nachfrage.

## Was hält ein Rennen interessant?

| Befund | Anwendung in Solar Rush |
| --- | --- |
| Nintendo beschreibt bei [FAST RMX](https://www.nintendo.com/us/store/products/fast-rmx-switch/) 30 Strecken und Online-Rennen mit bis zu acht Fahrern. Bei [Fast Fusion](https://www.nintendo.com/us/store/products/fast-fusion-switch-2/) dienen Sprünge dem Überholen. | Die 24 Kurse sollen unterschiedliche Entscheidungen verlangen. Beim Test eines Sprungs darauf achten, ob sich die Landespur früh genug erkennen lässt. Im Looping muss eine Bande auch über Kopf klar vom Fahrweg zu unterscheiden sein. |
| Die [Herbstkampagne 2026 von Trackmania](https://www.trackmania.com/campaigns) listet 25 Strecken. Die [Strecke des Tages](https://www.trackmania.com/track-of-the-day) hat einen eigenen Kalender. | Feste Kursziele lassen sich über viele Versuche verfolgen. Der Tagessprint bietet eine kurze neue Aufgabe. Für faire Vergleiche brauchen alle Teilnehmer desselben Tages dieselbe Streckenvariante. |
| Wurman und Kollegen kombinieren in ihrer [Studie in Nature vom 9. Februar 2022](https://www.nature.com/articles/s41586-021-04357-7) Renntempo, taktisches Überholen und Rücksicht auf andere Fahrer beim Training mit tiefen neuronalen Netzen. | Die 13 Rivalen in [ai.js](../src/ai.js) verwenden ein kleineres Verfahren. Nach abgeschlossenen Rennen aktualisieren sie pro Kurs die Bewertung der Spuren anhand von Tempo, Treffern und Turbofeldern. Sie berücksichtigen, wo der Spieler erfolgreich Schub einsetzt. Dieses lokale Lernen kann einzelne Entscheidungen auch verschlechtern. Zum Vergleich dieselbe Eingabefolge mit frischem und trainiertem Profil fahren und Zeiten sowie Treffer prüfen. |

Als Vorbild für die Spurwahl dient das im [Vowpal-Wabbit-Tutorial](https://vowpalwabbit.org/docs/vowpal_wabbit/python/latest/tutorials/python_Contextual_bandits_and_Vowpal_Wabbit.html) erläuterte Prinzip der kontextabhängigen Aktionswahl. Wer links an einem Hindernis vorbeifliegt, kann nur diese Entscheidung bewerten. Erst wenn ein anderer Pilot rechts vorbeifliegt, gibt es auch für diese Seite einen Messwert. Das Spiel berechnet die Bewertungen selbst in JavaScript.

## Was macht ein Online-Ergebnis glaubwürdig?

- **Fremde Gleiter.** [Gabriel Gambetta](https://www.gabrielgambetta.com/entity-interpolation.html) erklärt anhand eines Rennwagens, wann kurze Bewegungsvorhersagen funktionieren. [Glenn Fiedler, 30. November 2014](https://gafferongames.com/post/snapshot_interpolation/) beschreibt die Glättung durch gepufferte Zustände und die Grenzen von Vorhersagen bei Kollisionen. Für den Test Pakete verzögern und vertauschen. Ein altes Paket darf einen Gegner nicht vor den letzten Kontrollpunkt zurückversetzen.
- **Zeitmessung.** Laut [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) unterbrechen Browser die Bildaktualisierung in Hintergrundtabs häufig. Ein gemeinsamer Startzeitpunkt und eine Prüfung nach Fokusverlust verhindern, dass die Rennuhr eines Teilnehmers unbemerkt stehen bleibt.
- **Bestzeiten.** [Steamworks](https://partner.steamgames.com/doc/features/leaderboards) dokumentiert aufsteigende Wertung, Millisekunden, das Behalten der Bestleistung und ausschließlich serverseitige Einträge. Für Solar Rush empfiehlt sich je Kurs und Pilot die niedrigste geprüfte Zeit. Das Nachfahren der Eingaben kann eine erfundene Zielzeit erkennen. Es beweist weder menschliche Eingabe noch eindeutige Identität.
- **Auslastung.** Laut [Cloudflare](https://developers.cloudflare.com/d1/platform/limits/) verarbeitet eine einzelne D1-Datenbank Abfragen nacheinander. Die [Entfernung zum primären Standort](https://developers.cloudflare.com/d1/best-practices/read-replication/) beeinflusst die Latenz. Für einen größeren öffentlichen Betrieb sind parallele Tests aus mehreren Regionen nötig.

## Was bringt die Grafik am meisten voran?

Die Three.js-Dokumentation empfiehlt für [Metall und Lack](https://threejs.org/docs/pages/MeshStandardMaterial.html) eine Umgebungsmap. Bei [planaren Spiegelungen](https://threejs.org/docs/pages/Reflector.html) kostet höhere Auflösung Rechenzeit. Deshalb bei der Abnahme zuerst Fahrbahn, Hindernisse und Lenkreaktion im vollen Feld prüfen. Auf schwächeren Geräten kann die Spiegelung gröber ausfallen. Für die Kamera im Looping sind die lokale Tangente und die Orientierung entlang der Strecke entscheidend, wie die [Kurvenreferenz](https://threejs.org/docs/pages/Curve.html) veranschaulicht.
