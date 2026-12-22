# Welche Spiele legen auf Steam zu?

**Stand 18. Dezember 2026, 07:18 UTC.** Für **SOLAR RUSH** ist vor allem eine Frage spannend. Riskieren Spieler vor der Kurve eine enge Linie, um den Turbo aufzuladen und ihre Bestzeit zu schlagen? Die Steam-Daten zeigen Publikum für Fahrphysik, Timing und wechselnde Herausforderungen. Ob diese Kombination Spaß macht, müssen Spieltests zeigen.

## Wer gewinnt beim Umsatz?

In den [weltweiten Steam-Wochencharts vom 8. bis 15. Dezember](https://store.steampowered.com/charts/topsellers/global/2026-12-8) fielen drei Titel auf.

| Spiel | Umsatzrang Vorwoche → Berichtswoche | Kontext |
| --- | ---: | --- |
| Path of Exile 2 | 49 → 1 | Das Action-Rollenspiel meldete am 13. Dezember den [Start der Vollversion](https://steamcommunity.com/games/2694490/announcements/detail/561424071056688652). |
| Project Zomboid | 94 → 17 | Das Survival-Spiel erhielt am 14. Dezember [Build 42.23](https://steamcommunity.com/games/108600/announcements/detail/711168758665709394). |
| [Dirt Town](https://store.steampowered.com/app/5275590/) | 21 → 18 | Spieler verändern das Gelände mit schweren Maschinen und bauen eigene Strecken. |

Dirt Town lag in derselben Woche in [Deutschland auf Platz 12](https://store.steampowered.com/charts/topsellers/DE/2026-12-8), in [Österreich auf Platz 7](https://store.steampowered.com/charts/topsellers/AT/2026-12-8) und in der [Schweiz auf Platz 8](https://store.steampowered.com/charts/topsellers/CH/2026-12-8). Das ist ein lokaler Hinweis auf Interesse an interaktiver Fahrphysik. Den Anteil einzelner Spielmechaniken am Umsatz kann man daraus nicht bestimmen.

## Welche Spiele werden viel gespielt?

Die [Steam-API „GetMostPlayedGames“](https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/) meldete für den 17. Dezember 2026 folgende Werte. Steam führt den Rang und die Spitze gleichzeitig aktiver Spieler getrennt. Die Auswahl umfasst vier für das Spielkonzept interessante Titel.

| Spiel | Rang Vorwoche → aktuell | Gleichzeitige Spieler in der Spitze | Interessante Mechanik |
| --- | ---: | ---: | --- |
| [BeamNG.drive](https://store.steampowered.com/app/284160/) | 50 → 32 | 31.118 | Sichtbare Folgen von Kollisionen |
| [Geometry Dash](https://store.steampowered.com/app/322170/) | 20 → 17 | 49.767 | Hindernisfolgen einüben und das Timing verbessern |
| [Forza Horizon 6](https://store.steampowered.com/app/2483190/) | 60 → 58 | 21.141 | Abwechslungsreiche Fahrumgebungen |
| [Slay the Spire 2](https://store.steampowered.com/app/2868840/) | 9 → 9 | 108.059 | In jeder Runde andere Risiken abwägen |

Die API aktualisiert sich laufend. Der ausgewertete Stand trägt den Zeitstempel `rollup_date = 1797465600`. Die Spalten nutzen `last_week_rank`, `rank` und `peak_in_game`. Die [Live-Ansicht](https://store.steampowered.com/charts/mostplayed) sortiert nach der momentanen Spielerzahl und kann andere Ränge zeigen. Das [Update für BeamNG.drive vom 15. Dezember](https://steamcommunity.com/games/284160/announcements/detail/739316257306707904) und laufende Rabattaktionen erschweren langfristige Schlüsse.

## Was im Prototyp zu prüfen ist

Auf der ersten der drei Sprintstrecken könnten zwei Gruppen dieselbe Kurve fahren. Eine Gruppe findet das Turbo-Feld auf der sicheren Linie, die andere dicht an der Bande. Die Gegner und die Beschleunigung bleiben gleich. Wie viele Spieler starten freiwillig einen zweiten Versuch? Treffen sie das Feld gezielter und verbessern sie ihre Zeit? Wenn die meisten erneut an derselben Stelle kollidieren, sollte die Kurve früher erkennbar sein. Die Steam-Ränge allein liefern keine Umsatzprognose für ein neues Browserspiel.
