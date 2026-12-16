(function () {
  "use strict";
  const cfg = window.APP_CONFIG;
  const form = document.getElementById("finder");
  const statusEl = document.getElementById("status");
  const laneEl = document.getElementById("lane");
  const liveEl = document.getElementById("ausgeblendet-live");
  let lokaleDaten = null;

  const BELEG = {
    gemessen: { text: "gemessen", titel: "Kennzahl in der Quelle mit Zahlen gemessen (z. B. Zeit oder Genauigkeit)" },
    einschaetzung: { text: "Einschätzung", titel: "Zahl beruht auf Schätzung, Selbstauskunft oder Aussage" },
    ohne: { text: "ohne Messwert", titel: "Quelle nennt keinen Messwert" }
  };
  const QUALI = {
    hoch: "Quellenqualität hoch (8 bis 10 von 10 Punkten)",
    mittel: "Quellenqualität mittel (5 bis 7 von 10 Punkten)",
    niedrig: "Quellenqualität niedrig (0 bis 4 von 10 Punkten)"
  };

  const RANG_BELEG = { gemessen: 1, einschaetzung: 2, ohne: 3 };
  const RANG_QUALI = { hoch: 1, mittel: 2, niedrig: 3 };

  formularAufbauen();
  zeigeLanes([], []);
  setzeStatus("Wählen Sie links Ihre Ausgangslage und zeigen Sie die passenden Vorschläge an.");
  zaehleVorab();
  form.addEventListener("submit", function (e) { e.preventDefault(); zeigeErgebnis({ senden: true, scrollen: true }); });
  form.addEventListener("change", function (e) {
    if (e.target && e.target.name === "einwilligung") return;
    aktualisiereLive();
    autoAktualisieren();
  });
  const zurueck = document.getElementById("zuruecksetzen");
  if (zurueck) zurueck.addEventListener("click", function () {
    laufnr++;
    form.reset();
    aktualisiereLive();
    zeigeLanes(cfg.TAETIGKEITEN.map(function (t) { return t.id; }), []);
    if (lokaleDaten) zeigeBeispiele();
    else setzeStatus("Wählen Sie links Ihre Ausgangslage und zeigen Sie die passenden Vorschläge an.");
  });

  function formularAufbauen() {
    const g = document.getElementById("taetigkeiten-optionen");
    const leiste = document.getElementById("taetigkeiten-leiste");
    cfg.TAETIGKEITEN.forEach(function (t) {
      g.insertAdjacentHTML("beforeend", '<label class="chip"><input type="checkbox" name="taetigkeit" value="' + esc(t.id) + '"><span>' + esc(t.name) + ' <em class="chip-zahl" data-taetigkeit="' + esc(t.id) + '"></em></span></label>');
      if (leiste) leiste.insertAdjacentHTML("beforeend", "<span>" + esc(t.name) + "</span>");
    });
    const a = document.getElementById("aufgaben-optionen");
    cfg.KI_AUFGABEN.forEach(function (x) {
      a.insertAdjacentHTML("beforeend", '<label class="chip chip--aufgabe" data-aufgabe="' + esc(aufgabeKlasse(x)) + '" data-name="' + esc(x) + '"><input type="checkbox" name="genutzt" value="' + esc(x) + '"><span><i class="punkt" aria-hidden="true"></i>' + esc(x) + ' <em class="chip-zahl" data-aufgabe-zahl="' + esc(x) + '"></em></span></label>');
    });
  }

  async function zaehleVorab() {
    if (cfg.API_URL) return;
    try {
      const r = await fetch("data.json");
      if (!r.ok) return;
      lokaleDaten = await r.json();
      setzeText("kz-usecases", lokaleDaten.length);
      setzeText("kz-gemessen", lokaleDaten.filter(function (u) { return u.beleg === "gemessen"; }).length);
      document.querySelectorAll("[data-taetigkeit].chip-zahl").forEach(function (el) {
        el.textContent = lokaleDaten.filter(function (u) { return u.taetigkeit === el.dataset.taetigkeit; }).length;
      });
      document.querySelectorAll(".chip--aufgabe").forEach(function (chip) {
        const n = lokaleDaten.filter(function (u) { return u.kiAufgabe === chip.dataset.name; }).length;
        const el = chip.querySelector(".chip-zahl");
        if (n === 0) {
          chip.classList.add("chip--leer");
          chip.querySelector("input").disabled = true;
          chip.title = "In der Literaturrecherche wurde keine Anwendung zu dieser KI-Aufgabe gefunden.";
          el.textContent = "keine Use Cases gefunden";
        } else {
          el.textContent = n;
        }
      });
      zeigeLanes(cfg.TAETIGKEITEN.map(function (t) { return t.id; }), []);
      zeigeBeispiele();
      aktualisiereLive();
    } catch (e) { /* Zahlen sind nur Zusatz */ }
  }

  // Startansicht: ein paar Beispiele mit Messwert und hoher Quellenqualität, je Tätigkeit höchstens eines
  function zeigeBeispiele() {
    const technisch = /Precision|Recall|BERT|BLEU|ROUGE|F1|Perplex/i;
    const beispiele = [];
    cfg.TAETIGKEITEN.forEach(function (t) {
      if (beispiele.length >= 4) return;
      const u = lokaleDaten.find(function (x) {
        return x.taetigkeit === t.id && x.beleg === "gemessen" && x.qualitaet === "hoch" && !technisch.test(x.mehrwert);
      });
      if (u) beispiele.push(u);
    });
    if (!beispiele.length) return;
    laneEl.innerHTML = '<section class="gruppen"><section class="gruppe">' +
      '<div class="gruppe-kopf"><h3 class="gruppe-name">Beispiele mit Messwert</h3>' +
      '<span class="gruppe-anzahl">' + beispiele.length + " von " + lokaleDaten.length + " Use Cases</span></div>" +
      '<ul class="usecases">' + beispiele.map(useCaseHtml).join("") + "</ul></section></section>";
    setzeStatus("Wählen Sie links Ihre Tätigkeiten und die KI-Aufgaben, die Sie schon nutzen. Die passenden Vorschläge erscheinen sofort. Hier vorab ein paar Beispiele.");
  }

  function leseAuswahl() {
    const d = new FormData(form);
    const gewaehlt = d.getAll("taetigkeit");
    return { genutzt: d.getAll("genutzt"), nurMesswert: d.get("nurmesswert") === "1", taetigkeiten: gewaehlt.length ? gewaehlt : cfg.TAETIGKEITEN.map(function (t) { return t.id; }) };
  }

  function zaehleAusgeblendet(auswahl) {
    if (!lokaleDaten) return null;
    return lokaleDaten.filter(function (u) {
      return auswahl.taetigkeiten.indexOf(u.taetigkeit) !== -1 && auswahl.genutzt.indexOf(u.kiAufgabe) !== -1;
    }).length;
  }

  function aktualisiereLive() {
    const auswahl = leseAuswahl();
    const n = zaehleAusgeblendet(auswahl);
    liveEl.textContent = (n === null || !auswahl.genutzt.length) ? "" : "Aktuell: " + n + (n === 1 ? " Vorschlag" : " Vorschläge") + " ausgeblendet.";
  }

  // Anonyme Speicherung: nur mit Einwilligung, nur wenn SAMMEL_URL gesetzt ist. Fehler bleiben still.
  function sendeAuswahl(auswahl, anzahl) {
    if (!cfg.SAMMEL_URL) return;
    const box = form.querySelector("input[name=einwilligung]");
    if (!box || !box.checked) return;
    try {
      fetch(cfg.SAMMEL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datum: new Date().toISOString().slice(0, 10),
          taetigkeiten: auswahl.taetigkeiten,
          kiAufgaben: auswahl.genutzt,
          anzahl: anzahl
        }),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true
      }).catch(function () {});
    } catch (e) { /* ignorieren */ }
  }

  function initSammlung() {
    if (!cfg.SAMMEL_URL) return;
    const feld = document.getElementById("einwilligung");
    if (feld) feld.hidden = false;
    const aus = document.getElementById("ds-aus"), an = document.getElementById("ds-an");
    if (aus) aus.hidden = true;
    if (an) an.hidden = false;
  }
  initSammlung();

  // Ergebnisliste kopieren oder drucken (nur nach einer Suche mit Treffern sichtbar)
  function zeigeWerkzeuge(an) {
    const w = document.getElementById("werkzeuge");
    if (w) w.hidden = !an;
    const s = document.getElementById("werkzeug-status");
    if (s) s.textContent = "";
  }
  function listeAlsText() {
    const zeilen = [];
    laneEl.querySelectorAll(".gruppe").forEach(function (g) {
      zeilen.push(g.querySelector(".gruppe-name").textContent.toUpperCase(), "");
      g.querySelectorAll(".usecase").forEach(function (li) {
        const et = Array.prototype.map.call(li.querySelectorAll(".etikett"), function (e) { return e.textContent.trim(); }).join(", ");
        zeilen.push("- " + li.querySelector(".usecase-titel").textContent.trim() + " (" + et + ")");
        zeilen.push("  Mehrwert: " + li.querySelector(".usecase-mehrwert").textContent.replace("Mehrwert", "").trim());
        const q = li.querySelector(".detail--quelle");
        if (q) zeilen.push("  Quelle: " + q.textContent.replace("Quelle", "").trim());
        zeilen.push("");
      });
    });
    return zeilen.join("\n").trim();
  }
  // Zwischenablage: erst die moderne Schnittstelle, sonst der ältere Weg über ein verstecktes Textfeld
  function kopiereText(text) {
    function alt() {
      return new Promise(function (ok) {
        try {
          const t = document.createElement("textarea");
          t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.top = "-1000px";
          document.body.appendChild(t); t.select();
          const r = document.execCommand("copy");
          document.body.removeChild(t);
          ok(!!r);
        } catch (e) { ok(false); }
      });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, alt);
    }
    return alt();
  }
  function initWerkzeuge() {
    const k = document.getElementById("kopieren"), d = document.getElementById("drucken"), s = document.getElementById("werkzeug-status");
    if (!k || !d) return;
    k.addEventListener("click", function () {
      const text = listeAlsText();
      const fertig = function (ok) { s.textContent = ok ? "Kopiert." : "Kopieren nicht möglich. Bitte die Liste markieren und mit Strg+C kopieren."; };
      kopiereText(text).then(fertig);
    });
    d.addEventListener("click", function () { window.print(); });
    let geoeffnet = [];
    window.addEventListener("beforeprint", function () {
      geoeffnet = [];
      laneEl.querySelectorAll("details").forEach(function (x) { if (!x.open) { x.open = true; geoeffnet.push(x); } });
    });
    window.addEventListener("afterprint", function () {
      geoeffnet.forEach(function (x) { x.open = false; });
      geoeffnet = [];
    });
  }
  initWerkzeuge();
  zuruecksetzenWerkzeuge();
  function zuruecksetzenWerkzeuge() {
    const r = document.getElementById("zuruecksetzen");
    if (r) r.addEventListener("click", function () { zeigeWerkzeuge(false); });
  }

  // Sofort-Aktualisierung: jede Änderung an der Auswahl zeigt gleich die passenden Vorschläge (ohne Speichern, ohne Scrollen)
  function autoAktualisieren() {
    const d = new FormData(form);
    if (!d.getAll("taetigkeit").length && !d.getAll("genutzt").length && d.get("nurmesswert") !== "1") {
      laufnr++;
      zeigeLanes(cfg.TAETIGKEITEN.map(function (t) { return t.id; }), []);
      if (lokaleDaten) zeigeBeispiele();
      zeigeWerkzeuge(false);
      return;
    }
    zeigeErgebnis({ senden: false, scrollen: false });
  }

  let laufnr = 0;
  async function zeigeErgebnis(opt) {
    const nr = ++laufnr;
    const auswahl = leseAuswahl();
    setzeStatus("Vorschläge werden geladen …");
    try {
      let treffer = await ladeUseCases(auswahl);
      if (nr !== laufnr) return;
      if (auswahl.nurMesswert) treffer = treffer.filter(function (u) { return u.beleg === "gemessen"; });
      zeigeLanes(auswahl.taetigkeiten, treffer);
      const aus = zaehleAusgeblendet(auswahl);
      let text = treffer.length === 0
        ? "Für diese Auswahl gibt es keine weiteren Vorschläge. Wählen Sie weniger bereits genutzte KI-Aufgaben."
        : treffer.length + (treffer.length === 1 ? " Vorschlag passt" : " Vorschläge passen") + " zu Ihrer Auswahl.";
      if (auswahl.nurMesswert) text += " Es werden nur Vorschläge mit Messwert gezeigt.";
      if (treffer.length > 1) text += " Sortiert nach Beleg, dann nach Quellenqualität.";
      if (aus) text += " " + aus + (aus === 1 ? " weiterer ist" : " weitere sind") + " ausgeblendet, weil Sie " + liste(auswahl.genutzt) + " bereits nutzen.";
      setzeStatus(text);
      if (opt.senden) sendeAuswahl(auswahl, treffer.length);
      zeigeWerkzeuge(treffer.length > 0);
      if (opt.scrollen && window.matchMedia("(max-width: 52rem)").matches) statusEl.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      if (nr !== laufnr) return;
      console.error(err);
      laneEl.innerHTML = "";
      setzeStatus(cfg.API_URL
        ? "Die Use Cases konnten nicht geladen werden. Prüfen Sie API_URL in config.js und die CORS-Einstellung im API Gateway."
        : "data.json konnte nicht geladen werden. Öffnen Sie die Seite über einen lokalen Webserver statt per Doppelklick (siehe README).", true);
    }
  }

  async function ladeUseCases(auswahl) {
    if (cfg.API_URL) {
      const p = new URLSearchParams({ taetigkeiten: auswahl.taetigkeiten.join(","), genutzt: auswahl.genutzt.join(",") });
      const r = await fetch(cfg.API_URL.replace(/\/$/, "") + "/usecases?" + p.toString());
      if (!r.ok) throw new Error("API antwortet mit Status " + r.status);
      return r.json();
    }
    if (!lokaleDaten) {
      const r = await fetch("data.json");
      if (!r.ok) throw new Error("data.json nicht gefunden");
      lokaleDaten = await r.json();
    }
    return filterUseCases(lokaleDaten, auswahl);
  }

  // Muss identisch zu filterUseCases in backend/lambda/index.mjs bleiben
  function filterUseCases(items, auswahl) {
    return items.filter(function (u) {
      return auswahl.taetigkeiten.indexOf(u.taetigkeit) !== -1 && auswahl.genutzt.indexOf(u.kiAufgabe) === -1;
    });
  }

  function zeigeLanes(ids, treffer) {
    laneEl.innerHTML = "";
    const section = document.createElement("section");
    section.className = "gruppen";
    cfg.TAETIGKEITEN.filter(function (t) { return ids.indexOf(t.id) !== -1; }).forEach(function (t) {
      const imSchritt = treffer.filter(function (u) { return u.taetigkeit === t.id; }).sort(function (a, b) {
        return (RANG_BELEG[a.beleg] || 9) - (RANG_BELEG[b.beleg] || 9) || (RANG_QUALI[a.qualitaet] || 9) - (RANG_QUALI[b.qualitaet] || 9);
      });
      if (!imSchritt.length) return;
      const g = document.createElement("section");
      g.className = "gruppe";
      g.innerHTML =
        '<div class="gruppe-kopf"><h3 class="gruppe-name">' + esc(t.name) + "</h3>" +
        '<span class="gruppe-anzahl">' + imSchritt.length + (imSchritt.length === 1 ? " Vorschlag" : " Vorschläge") + "</span></div>" +
        '<ul class="usecases">' + imSchritt.map(useCaseHtml).join("") + "</ul>";
      section.appendChild(g);
    });
    laneEl.appendChild(section);
  }

  function ersterSatz(text) {
    const s = String(text || "").trim();
    const m = s.match(/^.*?(?<!\b(?:z|B|a|ca|S|bzw|vs|u|d|Abschn|Tab|Nr|o|J|al|bspw|ggf|inkl|Mio|Min|max|min|Std|ISO))\.(?=\s+[A-ZÄÖÜ„"])/);
    return m ? m[0] : s;
  }

  function useCaseHtml(u) {
    const b = BELEG[u.beleg];
    const belegHtml = b ? '<span class="etikett beleg beleg--' + esc(u.beleg) + '" title="' + esc(b.titel) + '">' + esc(b.text) + "</span>" : "";
    const qHtml = u.qualitaet ? '<span class="etikett quali quali--' + esc(u.qualitaet) + '" title="' + esc(QUALI[u.qualitaet] || "") + '">Quelle ' + esc(u.qualitaet) + "</span>" : "";
    const satz = ersterSatz(u.beschreibung);
    const mehr = satz.length < String(u.beschreibung).trim().length;
    const kz = (cfg.KENNZAHLEN || {})[u.id];
    const kzHtml = kz ? '<div class="usecase-kz"><b>' + esc(kz.wert) + "</b><span>" + esc(kz.text) + "</span></div>" : "";
    return '<li class="usecase" data-aufgabe="' + esc(aufgabeKlasse(u.kiAufgabe)) + '">' + kzHtml +
      '<div class="usecase-etiketten"><span class="etikett aufgabe"><i class="punkt" aria-hidden="true"></i>' + esc(u.kiAufgabe) + "</span>" + belegHtml + qHtml + "</div>" +
      '<h4 class="usecase-titel">' + esc(u.titel) + "</h4>" +
      '<div class="usecase-mehrwert"><span class="label">Mehrwert</span>' + esc(u.mehrwertKurz || u.mehrwert) + "</div>" +
      '<div class="usecase-so"><span class="label">So geht es</span>' + esc(satz) + "</div>" +
      '<details><summary>Details, Tool und Quelle</summary>' +
      (mehr ? '<p class="detail"><span class="label">Weiter im Ablauf</span>' + esc(String(u.beschreibung).trim().slice(satz.length).trim()) + "</p>" : "") +
      '<p class="detail"><span class="label">Tool</span>' + esc(u.tool) + "</p>" +
      (u.mehrwertKurz ? '<p class="detail"><span class="label">Fachwerte aus der Quelle</span>' + esc(u.mehrwert) + "</p>" : "") +
      '<p class="detail detail--quelle"><span class="label">Quelle</span>' + esc(u.quelle) + "</p></details></li>";
  }

  function liste(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " und " + a[a.length - 1]; }
  function setzeText(id, w) { const el = document.getElementById(id); if (el) el.textContent = w; }
  function aufgabeKlasse(x) { return String(x || "").toLowerCase(); }
  function setzeStatus(text, fehler) { statusEl.textContent = text; statusEl.classList.toggle("status--fehler", Boolean(fehler)); }
  function esc(w) { return String(w == null ? "" : w).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }

  // Dezente Animationen: nur ohne "Bewegung reduzieren" und nur mit IntersectionObserver
  (function animationen() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.classList.add("anim");
    const einblenden = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("sichtbar"); einblenden.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll(".abschnitt, .bereich-kopf, .layout, .fuss, .recht").forEach(function (el) {
      el.classList.add("vor");
      einblenden.observe(el);
    });
    const zaehler = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (!e.isIntersecting) return;
        zaehler.unobserve(e.target);
        hochzaehlen(e.target);
      });
    }, { threshold: 0.6 });
    document.querySelectorAll(".kennzahlen strong").forEach(function (el) { zaehler.observe(el); });
    function hochzaehlen(el) {
      const ziel = parseInt(el.textContent, 10);
      if (!ziel) return;
      const dauer = 900, start = performance.now();
      (function schritt(jetzt) {
        const t = Math.min(1, (jetzt - start) / dauer);
        el.textContent = Math.round(ziel * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(schritt); else el.textContent = ziel;
      })(start);
    }
  })();
})();

(function () {
  const leiste = document.getElementById("nav-fix");
  if (!leiste) return;
  let an = false;
  function pruefe() {
    const soll = window.scrollY > 520;
    if (soll !== an) { an = soll; leiste.classList.toggle("an", an); }
  }
  window.addEventListener("scroll", pruefe, { passive: true });
  pruefe();
})();

// Seidenform: Animation nur, wenn Bewegung erlaubt ist und der Startbereich sichtbar ist
(function () {
  const svg = document.querySelector(".hero .silk-lines");
  const hero = document.querySelector(".hero");
  if (!svg || !svg.pauseAnimations) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { svg.pauseAnimations(); svg.setCurrentTime(0); return; }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) { e[0].isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations(); }, { threshold: 0 }).observe(hero);
  }
})();

// Vorschläge öffnen: Klick auf Titel oder freie Fläche klappt die Details auf; Schalter für alle
(function () {
  const lane = document.getElementById("lane");
  if (!lane) return;
  lane.addEventListener("click", function (e) {
    const li = e.target.closest(".usecase");
    if (!li || e.target.closest("summary, a, button, details")) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    const d = li.querySelector("details");
    if (d) d.open = !d.open;
    aktualisiereAlle();
  });
  lane.addEventListener("toggle", aktualisiereAlle, true);
  const knopf = document.getElementById("alle-details");
  function alle() { return Array.prototype.slice.call(lane.querySelectorAll("details")); }
  function aktualisiereAlle() {
    if (!knopf) return;
    const l = alle(), offen = l.length > 0 && l.every(function (x) { return x.open; });
    knopf.textContent = offen ? "Alle Details zuklappen" : "Alle Details aufklappen";
    knopf.setAttribute("aria-pressed", offen ? "true" : "false");
  }
  if (knopf) knopf.addEventListener("click", function () {
    const l = alle(), offen = l.length > 0 && l.every(function (x) { return x.open; });
    l.forEach(function (x) { x.open = !offen; });
    aktualisiereAlle();
  });
})();
