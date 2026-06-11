# Biegemoment Rechner Web-App

Statische Web-App zur Berechnung und Visualisierung von Querkraft, Biegemoment und Biegespannung an Traegern.

## Funktionen

- Frei einstellbare Traegerlaenge
- Auflagerung als Zwei-Auflager-Traeger, linker Kragtraeger oder rechter Kragtraeger
- Verschiebbare Auflagerpositionen beim Zwei-Auflager-Traeger
- Punktlasten, Streckenlasten und Einzelmomente
- Querschnitte: Rechteck, Vollkreis, Rohr, I-Profil, T-Traeger und asymmetrisches I-Profil
- Einstellbarer E-Modul fuer die Durchbiegungsberechnung
- Gemeinsame Laengenskala fuer Traeger, Querkraftverlauf, Momentenverlauf und Biegespannung
- Ausgabe von maximaler Durchbiegung, Durchbiegung in Traegermitte und Durchbiegung an der Lastposition
- Textausgabe zum Kopieren
- Speicherung der Eingaben im Browser (localStorage)

## Hinweise

Lasten werden positiv nach unten eingegeben. Die App berechnet statisch bestimmte Systeme ueber Gleichgewichtsbedingungen. Mehrfach statisch unbestimmte Lagerungen sind nicht enthalten.

## GitHub Pages

Die App benoetigt keinen Build-Schritt. `index.html`, `style.css` und `app.js` koennen direkt als statische Seite gehostet werden.
