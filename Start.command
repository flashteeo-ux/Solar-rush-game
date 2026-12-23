#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo 'Bitte Node.js 24 installieren.'; exit 1; }
exec node start.mjs
