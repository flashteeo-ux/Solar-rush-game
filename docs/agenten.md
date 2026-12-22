# Projektrollen für Codex

Die [Projektkonfiguration](../.codex/config.toml) setzt wie gewünscht `max_threads = 8` und `max_depth = 2`. Die [Codex-Dokumentation](https://developers.openai.com/codex/subagents/) führt `max_threads` als älteren Alias von `max_concurrent_threads_per_session`. Die beiden Namen bezeichnen dieselbe Einstellung. Die [Konfigurationsreferenz](https://developers.openai.com/codex/config-schema.json) beschreibt die Tiefenbegrenzung für V1. Der V2-Betrieb ignoriert sie.

Die Konfiguration gilt im vertrauten Projekt. Sie verändert weder die Benutzerkonfiguration noch die Kapazität eines bereits laufenden Chats. Für die früheren Versionen arbeiteten sechs Agenten an Recherche und Produktion. Danach kamen die 14 unten aufgeführten Rollen in mehreren Durchläufen hinzu. Für Version 5 arbeiteten drei weitere Unteragenten an KI, Rennmodi, Effekten und Sponsoren.

## Arbeitsaufteilung

| Rolle | Arbeitsauftrag in Solar Rush |
| --- | --- |
| [game_architect](../.codex/agents/game_architect.toml) | Architektur, Anreize und Wechselwirkungen prüfen |
| [engine_docs_researcher](../.codex/agents/engine_docs_researcher.toml) | Three.js r187, WebGL 2 und Shader-Referenzen prüfen |
| [codebase_explorer](../.codex/agents/codebase_explorer.toml) | Abhängigkeiten, Lizenzhinweise und Offline-Build prüfen |
| [player_controller_dev](../.codex/agents/player_controller_dev.toml) | Tastatur, Mehrfingereingaben und Gamepad |
| [combat_physics_dev](../.codex/agents/combat_physics_dev.toml) | Trefferboxen, Rückstoß und Schutzzeit nach Kontakt |
| [ai_behavior_dev](../.codex/agents/ai_behavior_dev.toml) | Spurwahl, Überholen und Kollisionsverhalten der Rivalen |
| [economy_progression_dev](../.codex/agents/economy_progression_dev.toml) | Lackierungen, getrennte Rekorde und gespeicherte Profile |
| [ui_ux_engineer](../.codex/agents/ui_ux_engineer.toml) | Bedienhilfe und verständliche Zuordnung der Eingaben |
| [shader_vfx_artist](../.codex/agents/shader_vfx_artist.toml) | Funkenflug mit Gravitation und wiederverwendbaren Partikeln |
| [audio_integration_dev](../.codex/agents/audio_integration_dev.toml) | Tonübergänge, Ruhemodus und Ressourcenverbrauch prüfen |
| [procedural_level_dev](../.codex/agents/procedural_level_dev.toml) | Reproduzierbare Landschaft und Speicherfreigabe testen |
| [game_balancer](../.codex/agents/game_balancer.toml) | Fahrstrategien über alle Strecken messen |
| [narrative_scripter](../.codex/agents/narrative_scripter.toml) | Streckenziele und deutsche Aufgabentexte |
| [qa_test_engineer](../.codex/agents/qa_test_engineer.toml) | Regressionstests für Simulation und Neustarts |

Die ersten drei Rollen haben eine ausdrückliche Anweisung zum rein lesenden Arbeiten. Die weiteren Rollen bearbeiten die jeweils zugewiesenen Projektdateien. Die tatsächlichen Systemrechte erben alle Rollen von ihrer übergeordneten Sitzung. Wenn Schreibzugriffe auch technisch ausgeschlossen sein sollen, muss die übergeordnete Sitzung sie sperren.
