// Melodías tradicionales (dominio público), transcritas a mano para el sintetizador.
// Formato: NOTA:duración (en tiempos de negra). "R" = silencio. "|" solo separa compases.
// bpm = velocidad. reps = cuántas veces se repite completa. timbre: campana | pad | pluck
window.SONGS = [
  {
    id: 'ven', title: 'Ven a nuestras almas', sub: 'Gozos de la Novena', icon: '🕯️',
    bpm: 112, reps: 3, timbre: 'pad', root: 'D3',
    notes: `
      F#4:1 G4:1 A4:2 | A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 E4:1 | E4:.5 F#4:.5 G4:3 |
      G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 D4:1 | E4:1 F#4:1 E4:1 D4:1 | D4:3 R:1 |
      F#4:1 G4:1 A4:2 | A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 E4:1 | E4:.5 F#4:.5 G4:3 |
      G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 D4:1 | E4:1 F#4:1 E4:1 D4:1 | D4:4
    `
  },
  {
    id: 'campana', title: 'Campana sobre campana', sub: 'Tradicional', icon: '🔔',
    bpm: 132, reps: 3, timbre: 'campana', root: 'C3',
    notes: `
      G4:.5 G4:.5 G4:.5 E4:.5 | F4:.5 G4:.5 A4:1 | G4:.5 G4:.5 G4:.5 E4:.5 | F4:.5 E4:.5 D4:1 |
      F4:.5 F4:.5 F4:.5 D4:.5 | E4:.5 F4:.5 G4:1 | F4:.5 E4:.5 D4:.5 E4:.5 | C4:2 |
      G4:.5 G4:.5 G4:.5 E4:.5 | F4:.5 G4:.5 A4:1 | G4:.5 G4:.5 G4:.5 E4:.5 | F4:.5 E4:.5 D4:1 |
      F4:.5 F4:.5 F4:.5 D4:.5 | E4:.5 F4:.5 G4:1 | F4:.5 E4:.5 D4:.5 E4:.5 | C4:2 |
      E4:.5 G4:1.5 | G4:.5 G4:.5 A4:.5 G4:.5 | F4:.5 E4:.5 D4:1 |
      D4:.5 E4:.5 F4:.5 F4:.5 | F4:.5 E4:.5 D4:1 | E4:.5 D4:.5 C4:.5 D4:.5 | E4:.5 C4:1.5 |
      E4:.5 G4:1.5 | G4:.5 G4:.5 A4:.5 G4:.5 | F4:.5 E4:.5 D4:1 |
      D4:.5 E4:.5 F4:.5 F4:.5 | F4:.5 E4:.5 D4:1 | E4:.5 D4:.5 C4:.5 D4:.5 | C4:2
    `
  },
  {
    id: 'nochepaz', title: 'Noche de paz', sub: 'Gruber, 1818', icon: '⭐',
    bpm: 150, reps: 2, timbre: 'pad', root: 'C3',
    notes: `
      G4:1.5 A4:.5 G4:1 E4:3 | G4:1.5 A4:.5 G4:1 E4:3 | D5:2 D5:1 B4:3 | C5:2 C5:1 G4:3 |
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 |
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 |
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 | C5:3 E5:3 | C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 | C4:6
    `
  },
  {
    id: 'venid', title: 'Venid, fieles todos', sub: 'Adeste Fideles', icon: '👼',
    bpm: 104, reps: 2, timbre: 'pad', root: 'G2',
    notes: `
      G4:1 | G4:2 D4:1 G4:1 | A4:2 D4:2 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 G4:1 |
      G4:2 F#4:1 E4:1 | F#4:1 G4:1 A4:1 B4:1 | F#4:2 E4:1.5 D4:.5 | D4:4 |
      D5:2 C5:1 B4:1 | C5:2 B4:2 | A4:1 B4:1 G4:1 A4:1 | F#4:1.5 E4:.5 D4:1 G4:1 |
      G4:1 F#4:1 G4:1 A4:1 | G4:2 D4:1 R:1 |
      G4:1 G4:1 F#4:1 G4:1 | A4:2 G4:1 D4:1 | B4:1 B4:1 A4:1 B4:1 | C5:2 B4:1 A4:1 |
      B4:1 C5:1 B4:1 A4:1 | G4:1 F#4:1 G4:1 C5:1 | B4:2 A4:1.5 G4:.5 | G4:3
    `
  },
  {
    id: 'cascabel', title: 'Cascabel', sub: 'Pierpont, 1857', icon: '🎄',
    bpm: 150, reps: 2, timbre: 'campana', root: 'G2',
    notes: `
      D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 |
      E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 |
      D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 |
      E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4
    `
  },
  {
    id: 'peces', title: 'Los peces en el río', sub: 'Tradicional', icon: '🐟',
    bpm: 138, reps: 3, timbre: 'pluck', root: 'D3',
    notes: `
      A4:.5 A4:.5 A4:.5 F#4:.5 | G4:.5 A4:.5 B4:.5 A4:.5 | G4:.5 G4:.5 G4:.5 E4:.5 | F#4:.5 G4:.5 A4:1 |
      A4:.5 A4:.5 A4:.5 F#4:.5 | G4:.5 A4:.5 B4:.5 A4:.5 | G4:.5 F#4:.5 E4:.5 F#4:.5 | D4:2 |
      D5:.5 D5:.5 D5:.5 C#5:.5 | B4:.5 A4:.5 G4:.5 F#4:.5 | E4:.5 F#4:.5 G4:.5 E4:.5 | A4:2 |
      D5:.5 D5:.5 D5:.5 C#5:.5 | B4:.5 A4:.5 G4:.5 F#4:.5 | E4:.5 G4:.5 F#4:.5 E4:.5 | D4:2 |
      A4:.5 B4:.5 A4:.5 G4:.5 | F#4:.5 G4:.5 A4:1 | A4:.5 B4:.5 A4:.5 G4:.5 | F#4:.5 E4:.5 D4:1
    `
  }
];
