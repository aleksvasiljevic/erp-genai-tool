# erp-genai-tool

Use-Case-Finder aus dem WI-Projekt „Generative KI im Arbeitsalltag funktionaler ERP-Berater“ (TH Köln, WS26-02).

Berater wählen ihre Tätigkeiten und die KI-Aufgaben, die sie schon nutzen. Der Finder zeigt passende Anwendungsfälle aus einer bewerteten Literaturrecherche (165 Quellen, 112 Anwendungsfälle), mit Belegstärke und Quellenqualität.

Website: https://aleksvasiljevic.github.io/erp-genai-tool/

## Dateien

- `index.html`, `styles.css`, `app.js`: statische Website, ausgeliefert über GitHub Pages
- `config.js`: Tätigkeiten, KI-Aufgaben, Kennzahlen und optionale Einstellungen (`API_URL`, `SAMMEL_URL`)
- `data.json`: die Anwendungsfälle, die der Finder beim Aufruf lädt

## Lokal testen

Die Seite lädt `data.json` per Abruf, deshalb über einen lokalen Webserver öffnen:

```
python3 -m http.server 8000
```

Danach http://localhost:8000 aufrufen.
