// Zentrale Konfiguration der Web-App.
window.APP_CONFIG = {
  // Leer lassen: Die App liest lokal aus data.json. Mit AWS: Invoke-URL des API Gateway eintragen.
  API_URL: "",

  // Anonyme Speicherung der Auswahl (nur mit Einwilligung). Leer lassen: nichts wird gespeichert und
  // die Einwilligungs-Checkbox bleibt unsichtbar. Mit AWS: Invoke-URL der Route POST /auswahl eintragen.
  SAMMEL_URL: "",

  // Tätigkeiten. Die id muss in data.json bei "taetigkeit" stehen.
  TAETIGKEITEN: [
    { id: "workshop", name: "Workshop" },
    { id: "email", name: "E-Mail und Kundenkommunikation" },
    { id: "folien", name: "Folien und Präsentationen" },
    { id: "doku", name: "Dokumentation" },
    { id: "requirements engineering", name: "Requirements Engineering" },
    { id: "testing", name: "Testing" },
    { id: "schulung", name: "Schulung" },
    { id: "konfiguration", name: "Konfiguration und Customizing" },
    { id: "recherche", name: "Recherche" },
    { id: "loesungssuche", name: "Lösungssuche" }
  ],

  KI_AUFGABEN: ["Informationsextraktion","Textgenerierung","Zusammenfassung","Klassifikation","Prognose","Dialogassistenz"],

  // Große Kennzahl auf der Karte (nur Zahlen, die so im Mehrwert-Text der Quelle stehen)
  KENNZAHLEN: {
    "uc-015": { wert: "80 %", text: "der Anforderungen erfasst" },
    "uc-047": { wert: "\u221211 %", text: "gelesene Einzelmails" },
    "uc-003": { wert: "\u221240 %", text: "Entwicklungsaufwand" },
    "uc-012": { wert: "\u221279 %", text: "Kosten je Folgeabfrage" }
  }
};
