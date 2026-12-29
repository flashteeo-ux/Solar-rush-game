# Solar Rush auf Vercel

Vercel liefert eine einzelne HTML-Datei aus. Sie enthält das Spiel, die 3D-Modelle und die Schriften. Die WebSocket-Verbindung und die HTTPS-Anfragen für Rennen, Club und Ranglisten gehen direkt an den Spielserver. Vercel führt keinen eigenen Rennserver aus.

## Veröffentlichung

1. Das GitHub-Repository im persönlichen Vercel-Konto importieren und dem Projekt den Namen `solar-rush-game` geben. Die tatsächlich zugeteilte Produktionsadresse im Dashboard kontrollieren. Der Hobby-Tarif ist nur für zulässige persönliche, nicht kommerzielle Nutzung gedacht.
2. Die Datei `vercel.json` startet `node server/vercel-build.js`. Das Ausgabeverzeichnis ist `stage/vercel`. Ohne weitere Einstellungen nutzt der Build den bisherigen Solar-Rush-Server.
3. Erst nach erfolgreicher Zuteilung am Rennserver `GAME_ORIGIN` auf die genaue HTTPS-Adresse der eigenen Vercel-Produktion ohne abschließenden Schrägstrich setzen. Keine Vorschauadressen freigeben. Vor Abgabe der Domain diese Freigabe entfernen.
4. Zwei Browserprofile öffnen, ein privates Raketenrennen starten und den erzeugten Raumlink im zweiten Profil verwenden. Im Rennbericht die WebSocket-Antworten kontrollieren.

## Unabhängiger Server

Für den Betrieb ohne ChatGPT-Hosting braucht auch der Multiplayer einen eigenen Anbieter. Mit einem eigenen Cloudflare-Konto lassen sich der Worker und eine neue D1-Datenbank betreiben. Die jeweiligen Kontolimits prüfen. Die folgenden Befehle erstellen eine neue Datenbank und veröffentlichen einen eigenen Worker. Nur für ein neues Projekt im eigenen Konto ausführen.

```sh
npm ci
npx wrangler@4 login
npx wrangler@4 d1 create solar-rush
export D1_DATABASE_ID='UUID-der-neuen-Datenbank'
export GAME_ORIGIN='https://solar-rush-game.vercel.app'
node server/standalone-build.js
cd stage/standalone
npx wrangler@4 d1 migrations apply solar-rush --remote
npx wrangler@4 deploy
```

Für die freigegebene Domain den echten Wert aus Schritt 1 verwenden. Die URL des bereitgestellten Workers als `VITE_RACE_SERVER` auf Vercel setzen und neu bauen. Ohne Vercel liefert der Worker das Spiel auch auf seiner eigenen Adresse aus. Beide Variablen enthalten öffentliche Adressen. Keine Zugangsdaten im Browser-Build ablegen.

Die neue Datenbank startet leer. Alte Ranglisten und Konten bleiben beim bisherigen Server. Bei einem Domainwechsel unter **Spielstand als Datei** die Karriere auf der alten Seite exportieren und auf der neuen Seite importieren. Kontocodes und Freundeslisten sind nicht in dieser Datei enthalten.

## Lokale Prüfung

`npm test` prüft Spiellogik und Freigaben. `node tests/split-host.mjs` startet zwei lokale HTTPS-Server mit Wegwerfzertifikat, acht Browserpiloten und einem Zuschauer. Dieser Test benötigt Chromium und OpenSSL. Er ersetzt nur den 3D-Renderer. Es werden keine öffentlichen Räume angelegt.
