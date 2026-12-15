# Barcelona – Stadtgeschichte auf der Karte

Interaktive Karte mit **70 Orten** der Stadtgeschichte Barcelonas, von der Römerzeit bis heute.
Die Karte kommt von **OpenStreetMap** (Darstellung mit [Leaflet](https://leafletjs.com)).
Die App ist reines HTML, CSS und JavaScript, es gibt keinen Build-Schritt.

## Funktionen

- Karte als zentrales Element, Orte als nummerierte Markierungen in Epochenfarben
- Orte am selben Platz werden gruppiert und beim Hineinzoomen aufgefächert
- Detailkarte mit Beschreibung (ca. 50 Wörter), Koordinaten (kopierbar), Link zu OpenStreetMap und Routenlink
- **Audio:** Jede Beschreibung gibt es als gesprochene Version (`audio/ort-1.mp3` bis `ort-70.mp3`, deutsche Stimme „Wolfgang“, erzeugt mit ElevenLabs, Modell eleven_v4). Der Player erscheint in der Detailkarte; fehlt eine Datei, wird er ausgeblendet
- Filter nach Epoche, Textsuche, Vor-/Zurück-Blättern
- **Standort:** Knopf „Standort ermitteln“ (Browser-Geolocation, nur über HTTPS oder `localhost`) oder Punkt per Tipp auf die Karte setzen; die Liste sortiert sich dann nach Entfernung
- Direktlinks auf einzelne Orte, z. B. `…/index.html#ort-36`
- Heller und dunkler Modus, für Handy und Desktop

## Lokal starten

Die Seite lädt `data/places.json`, deshalb braucht sie einen kleinen Webserver (ein Doppelklick auf `index.html` genügt nicht):

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Auf GitHub Pages veröffentlichen

```bash
git init
git add .
git commit -m "Barcelona Stadtgeschichte Karte"
git branch -M main
git remote add origin https://github.com/yvesitz/Barcelona-map-.git
git push -u origin main
```

Danach im Repository: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
Nach kurzer Zeit ist die Seite unter `https://yvesitz.github.io/Barcelona-map-/` erreichbar. GitHub Pages liefert HTTPS, damit funktioniert auch die Standortabfrage.

## Orte ändern oder ergänzen

Alle Orte stehen in `data/places.json`:

```json
{
  "id": 36,
  "era": "modernisme",
  "title": "Die Sagrada Família wird begonnen (1882)",
  "place": "Geburtsfassade, Sagrada Família",
  "area": "Eixample",
  "lat": 41.40365,
  "lon": 2.176,
  "text": "…"
}
```

- `era` ist eine von `antike`, `mittelalter`, `neuzeit`, `j19`, `modernisme`, `j20`, `gegenwart` (Farben und Namen in `js/app.js`, Konstante `ERAS`).
- `id` ist die Nummer auf der Markierung und muss eindeutig sein.
- Mehrere Einträge mit denselben Koordinaten sind erlaubt, sie werden gruppiert.

## Hinweise

- **Koordinaten:** Die Positionen sind von Hand gesetzt und auf etwa 50 bis 150 Meter genau. Bei einzelnen Orten (z. B. Mirador del Alcalde, Fossar de la Pedrera, Kreuzung im Eixample) lohnt eine Kontrolle auf openstreetmap.org. Korrekturen einfach in `places.json` eintragen.
- **OpenStreetMap-Kacheln:** Die Seite nutzt den öffentlichen Kachelserver `tile.openstreetmap.org`. Dessen [Nutzungsbedingungen](https://operations.osmfoundation.org/policies/tiles/) erlauben moderate Nutzung, nicht aber starken Datenverkehr. Bei vielen Besuchern bitte einen eigenen oder kommerziellen Kachelanbieter eintragen (`L.tileLayer(...)` in `js/app.js`). Die Namensnennung „© OpenStreetMap-Mitwirkende“ muss sichtbar bleiben.
- **Aktualität:** Aussagen zur Gegenwart (Sagrada Família 2026, Ferienwohnungen bis 2028, Tram, Superblocks) geben den Stand von Dezember 2026 wieder und können sich ändern.
- **Datenschutz:** Der Standort wird nur im Browser verarbeitet und nirgends gespeichert oder gesendet. Beim Laden der Karte werden Kacheln von OpenStreetMap abgerufen.

- **Audio:** Die Dateien sind synthetische Sprache und geben die Texte in `places.json` wieder. Wird ein Text geändert, muss die passende `ort-N.mp3` neu erzeugt werden. Alle Dateien zusammen sind etwa 22 MB groß.

## Quellen für Gegenwartsangaben

- Sagrada Família 2026: Euronews, 20.02.2026; Vatican News, 02/2026; Time Out Barcelona, 02/2026
- Ferienwohnungen und Mieten: Irish Times, 22.06.2024; Berliner Zeitung (Aussagen von Bürgermeister Collboni)
- America's Cup und Port Vell: Port de Barcelona, Barcelona City Council
- Tram Diagonal und Umbau Glòries: ARA, „Barcelona 2010–2025: the 10 major transformations“

## Lizenzen

- Eigener Code und Inhalte: MIT, siehe `LICENSE`
- Leaflet 1.9.4: BSD-2-Clause (`vendor/leaflet/LICENSE`)
- Leaflet.markercluster 1.5.3: MIT (`vendor/markercluster/LICENSE`)
- Kartendaten: © OpenStreetMap-Mitwirkende, ODbL
