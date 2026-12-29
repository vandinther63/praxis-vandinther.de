// Sprechzeiten — zentrale Quelle für Startseite, Sprechzeiten-Seite,
// die "Jetzt geöffnet"-Anzeige und die Öffnungszeiten für Google.
//
// Es sind zwei Fassungen hinterlegt. Die Umstellung erfolgt automatisch
// am unten genannten Stichtag — niemand muss an diesem Tag etwas tun.
//
// Eine neue Änderung später: `neu` nach `alt` kopieren, `neu` anpassen,
// UMSTELLUNG auf das neue Datum setzen.

// Vorgezogen auf den 29.12.2026: Die neuen Zeiten gelten offiziell ab dem
// 01.01.2027, werden aber schon jetzt angezeigt — die Praxis ist bis zum
// 03.01. ohnehin geschlossen, der erste Sprechtag danach ist der 04.01.2027.
export const UMSTELLUNG = '2026-12-29'; // ab diesem Tag gilt `neu`

/** Zeile für die Anzeige: Wochentage + Uhrzeit. */
export type Zeile = { tage: string; zeit: string };
/** Zeitfenster für die Live-Anzeige: Wochentage (0=So … 6=Sa) + Minuten ab Mitternacht. */
export type Fenster = { tage: number[]; von: number; bis: number };
export type Sprechstunde = { zeilen: Zeile[]; fenster: Fenster[] };

const u = (h: number, m = 0) => h * 60 + m; // Uhrzeit → Minuten

export const alt = {
  termin: {
    zeilen: [
      { tage: 'Mo–Fr', zeit: '08:30–10:00 Uhr' },
      { tage: 'Mo, Di, Do', zeit: '16:00–17:00 Uhr' },
    ],
    fenster: [
      { tage: [1, 2, 3, 4, 5], von: u(8, 30), bis: u(10) },
      { tage: [1, 2, 4], von: u(16), bis: u(17) },
    ],
  },
  frei: {
    zeilen: [
      { tage: 'Mo–Fr', zeit: '10:00–11:00 Uhr' },
      { tage: 'Mo, Di, Do', zeit: '17:00–18:00 Uhr' },
    ],
    fenster: [
      { tage: [1, 2, 3, 4, 5], von: u(10), bis: u(11) },
      { tage: [1, 2, 4], von: u(17), bis: u(18) },
    ],
  },
  infekt: {
    zeilen: [{ tage: 'Mo–Do', zeit: '11:00–12:00 Uhr' }],
    fenster: [{ tage: [1, 2, 3, 4], von: u(11), bis: u(12) }],
  },
} satisfies Record<string, Sprechstunde>;

export const neu = {
  termin: {
    zeilen: [
      { tage: 'Mo–Fr', zeit: '08:30–10:00 Uhr' },
      { tage: 'Mo', zeit: '15:00–17:00 Uhr' },
      { tage: 'Di, Do', zeit: '15:00–16:00 Uhr' },
    ],
    fenster: [
      { tage: [1, 2, 3, 4, 5], von: u(8, 30), bis: u(10) },
      { tage: [1], von: u(15), bis: u(17) },
      { tage: [2, 4], von: u(15), bis: u(16) },
    ],
  },
  frei: {
    zeilen: [
      { tage: 'Mo–Fr', zeit: '10:00–11:00 Uhr' },
      { tage: 'Mo', zeit: '17:00–18:00 Uhr' },
      { tage: 'Di, Do', zeit: '16:00–17:00 Uhr' },
    ],
    fenster: [
      { tage: [1, 2, 3, 4, 5], von: u(10), bis: u(11) },
      { tage: [1], von: u(17), bis: u(18) },
      { tage: [2, 4], von: u(16), bis: u(17) },
    ],
  },
  infekt: {
    zeilen: [{ tage: 'Mo–Do', zeit: '11:00–12:00 Uhr' }],
    fenster: [{ tage: [1, 2, 3, 4], von: u(11), bis: u(12) }],
  },
} satisfies Record<string, Sprechstunde>;

/** Welche Fassung gilt an einem bestimmten Tag? (Standard: heute) */
export function gueltig(heute = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  const tag = `${heute.getFullYear()}-${p(heute.getMonth() + 1)}-${p(heute.getDate())}`;
  return tag >= UMSTELLUNG ? neu : alt;
}

/** Gesamte Öffnungszeiten je Wochentag — für die Google-Angaben (Schema.org). */
export function oeffnungszeitenFuerGoogle(fassung: typeof alt) {
  const tagName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const alleFenster = [...fassung.termin.fenster, ...fassung.frei.fenster, ...fassung.infekt.fenster];
  const proTag = new Map<number, { von: number; bis: number }[]>();

  for (const f of alleFenster) {
    for (const t of f.tage) {
      const liste = proTag.get(t) ?? [];
      liste.push({ von: f.von, bis: f.bis });
      proTag.set(t, liste);
    }
  }

  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const ergebnis: { '@type': string; dayOfWeek: string; opens: string; closes: string }[] = [];

  for (const [tag, liste] of [...proTag.entries()].sort((a, b) => a[0] - b[0])) {
    // aneinandergrenzende Zeiten zu Blöcken zusammenfassen
    const sortiert = liste.sort((a, b) => a.von - b.von);
    const bloecke: { von: number; bis: number }[] = [];
    for (const f of sortiert) {
      const letzter = bloecke[bloecke.length - 1];
      if (letzter && f.von <= letzter.bis) letzter.bis = Math.max(letzter.bis, f.bis);
      else bloecke.push({ ...f });
    }
    for (const b of bloecke) {
      ergebnis.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: tagName[tag], opens: hhmm(b.von), closes: hhmm(b.bis) });
    }
  }
  return ergebnis;
}
