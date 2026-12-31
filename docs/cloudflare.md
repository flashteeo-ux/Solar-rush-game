# Solar Rush auf Cloudflare

[Spiel und Multiplayer](https://solar-rush-game.flashteeo.workers.dev/) laufen gemeinsam im Worker `solar-rush-game`. Die D1-Datenbank `solar-rush` ist als `DB` eingebunden. Weder die Cloud-Arbeitsumgebung noch ein ChatGPT-Abo oder Vercel sind für den laufenden Betrieb erforderlich. Das Cloudflare-Konto, die Bereitstellung und die Datenbank müssen aktiv bleiben. Es gelten die [Workers-Limits](https://developers.cloudflare.com/workers/platform/limits/) und die [D1-Kontingente](https://developers.cloudflare.com/d1/platform/pricing/).

## Spielstand übertragen

Browser speichern lokale Profile pro Adresse. Auf der bisherigen Seite im Apex Club unter **Spielstand als Datei** exportieren. Auf der neuen Seite die Datei importieren. Den lokalen Spielstand dort bei Bedarf zuerst sichern. Online-Konten und Ranglisten gehören zur jeweiligen Datenbank. Die Cloudflare-Datenbank wurde neu angelegt.

## Bestehenden Worker aktualisieren

GitHub enthält die Quellen. Ein Push allein aktualisiert den Worker nicht. Nur mit Zugriff auf das richtige Cloudflare-Konto ausführen. Die UUID der bestehenden Datenbank im D1-Dashboard nachsehen. Keine neue Datenbank anlegen. Für die gemeinsame Domain bleiben GAME_ORIGIN und VITE_RACE_SERVER ungesetzt.

```sh
npm ci
npm test
npx wrangler@4 login
D1_DATABASE_ID='UUID-der-bestehenden-Datenbank' node server/standalone-build.js
cd stage/standalone
npx wrangler@4 d1 migrations list solar-rush --remote
# Nur wenn neue Migrationen vorliegen, nach Prüfung anwenden
npx wrangler@4 d1 migrations apply solar-rush --remote
npx wrangler@4 deploy
```

Die Migrationen 0000 bis 0004 sind bereits angewendet. Bei einer neuen Veröffentlichung die Startseite und einen Raumlink prüfen. Der optionale Befehl `NODE_USE_ENV_PROXY=1 SOLAR_PRIVATE_MATCH=1 MIXED=1 node tests/flight-online.mjs` im Projektstamm spielt ein privates, ungewertetes Online-Rennen auf dem öffentlichen Worker. Lasttests immer lokal ausführen.
