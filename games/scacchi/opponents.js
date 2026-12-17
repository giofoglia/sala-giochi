/* The opponents, weakest first, and the openings they know. `elo` is an estimate, measured by playing them against
   each other and against an engine of known strength. The numbers in `brain` are explained in brain.js at choose(). */
(() => {
  const line = t => t.split(' ');
  const BOOK = {
    italian: line('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6'), italian2: line('e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3'),
    ruy: line('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3'), scotch: line('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4'),
    evans: line('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O Nge7'), kingsGambit: line('e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5'), kingsGambit2: line('e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Bc4'),
    vienna: line('e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3'), scholar: line('e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6'),
    najdorf: line('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3'), sicilian: line('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bg5 e6 Qd2'), alapin: line('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6'), morra: line('e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O'),
    caroAdvance: line('e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3'), caroShort: line('e4 c6 d4 d5 e5 c5 dxc5 e6 Be3'), caroAttack: line('e4 c6 d4 d5 e5 Bf5 h4 h5 Bd3 Bxd3 Qxd3 e6'), caroExchange: line('e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4'), caroPanov: line('e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3'),
    caroClassic: line('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3'), caroFantasy: line('e4 c6 d4 d5 f3 dxe4 fxe4 e5 Nf3'), caroKnights: line('e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6'),
    french: line('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6'), french2: line('e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7'), frenchExchange: line('e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6'),
    scandinavian: line('e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6'), pirc: line('e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O'),
    queens: line('d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3'), slav: line('d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5'), accepted: line('d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5'), kingsIndian: line('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O'), nimzo: line('d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3'),
    londonMain: line('d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3'), londonQueen: line('d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3'), londonKings: line('d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3'), londonSolid: line('d4 d5 Bf4 Nf6 e3 e6 Nd2 Bd6 Bg3 O-O'), londonMirror: line('d4 d5 Bf4 Bf5 e3 e6 Bd3 Bxd3 Qxd3'), londonKnight: line('d4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 Bg3 O-O'), londonIndian: line('d4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O Be2 d6'),
    englund: line('d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+'), budapest: line('d4 Nf6 c4 e5 dxe5 Ng4 Nf3 Nc6'), blackmar: line('d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3'), albin: line('d4 d5 c4 e5 dxe5 d4 Nf3 Nc6'),
    colle: line('d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6'), english: line('c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6'), reti: line('Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4'),
    edge: line('a4'), edge2: line('h4'), small: line('e3'), centre: line('e4'), centre2: line('d4'), reply: line('e4 e5'), reply2: line('d4 d5')
  };
  self.OPPONENTS = [
    { id: 'briciola', name: 'Briciola', kind: 'il pulcino', elo: 350, brain: {depth: 1, noise: 90, miss: .3},
      about: 'È appena uscita dall’uovo. Muove quello che le piace e si dimentica il resto.', book: ['edge', 'edge2', 'small', 'centre', 'reply', 'reply2'],
      says: {hello: 'Pio! Il cavallo va dritto, vero?', take: 'L’ho preso! L’ho preso!', lose: 'Ahia. Era importante?', check: 'Pio! Scacco!', won: 'Ho vinto? Davvero?', lost: 'Pio… ancora una!', draw: 'Pari? Allora siamo amici.'} },
    { id: 'ofelia', name: 'Ofelia', kind: 'l’oca', elo: 600, brain: {depth: 2, noise: 60, miss: .165, taste: {queen: 1}},
      about: 'Porta subito a spasso la regina. Ogni tanto la lascia in giro.', book: ['scholar', 'centre', 'centre2', 'reply', 'reply2', 'italian'],
      says: {hello: 'Qua, giochiamo! La regina esce per prima.', take: 'Questo lo porto al laghetto.', lose: 'Qua! Me l’hai spennata!', check: 'Scacco! Qua qua!', won: 'L’oca vince, si sa.', lost: 'Torno alla casella uno…', draw: 'Pari. Tiriamo i dadi?'} },
    { id: 'baffo', name: 'Baffo', kind: 'il gatto', elo: 850, brain: {depth: 3, noise: 32, miss: .065, taste: {grab: 2}},
      about: 'Se un pezzo si può mangiare, lo mangia. Poi guarda se conveniva.', book: ['italian', 'italian2', 'scandinavian', 'caroExchange', 'londonMirror', 'accepted', 'frenchExchange', 'reply'],
      says: {hello: 'Hai lasciato qualcosa da mangiare?', take: 'Gnam.', lose: 'Quello era il mio spuntino.', check: 'Scacco. Faccio le fusa.', won: 'E adesso, un sonnellino.', lost: 'Non m’interessava vincere.', draw: 'Pari. Mi sono annoiato.'} },
    { id: 'furio', name: 'Furio', kind: 'il toro', elo: 1050, brain: {depth: 4, noise: 17, miss: .02, taste: {attack: 1.1}},
      about: 'Va dritto contro il tuo re, anche quando dovrebbe difendere il suo.', book: ['kingsGambit', 'kingsGambit2', 'vienna', 'caroAttack', 'morra', 'scotch', 'londonKings', 'kingsIndian', 'blackmar', 'sicilian'],
      says: {hello: 'Nasconditi dietro i pedoni, se puoi.', take: 'Fuori uno!', lose: 'Non importa. Carico lo stesso.', check: 'Scacco! Vedo rosso!', won: 'Travolto!', lost: 'Ho caricato nel vuoto…', draw: 'Pari?! Voglio la rivincita.'} },
    { id: 'pino', name: 'Pino', kind: 'il riccio', elo: 1150, brain: {depth: 4, noise: 15, miss: .016, taste: {pawns: .8}},
      about: 'Avanza a pedoni, aculei in fuori. Toccarlo costa sempre qualcosa.', book: ['italian', 'scotch', 'caroAdvance', 'french', 'queens', 'reply', 'reply2', 'centre'],
      says: {hello: 'Attento alle mani, pungo.', take: 'Infilzato.', lose: 'Ahi. Mi resta qualche aculeo.', check: 'Scacco! Punge, eh?', won: 'Te l’avevo detto che pungo.', lost: 'Mi chiudo a palla e ci penso.', draw: 'Pari. Nessuno si è punto.'} },
    { id: 'tobia', name: 'Tobia', kind: 'il cane', elo: 1250, brain: {depth: 5, noise: 15, miss: .014, taste: {grab: .6}},
      about: 'Corre dietro a ogni pezzo che si muove. Fedele alle sue aperture.', book: ['italian', 'italian2', 'ruy', 'sicilian', 'caroExchange', 'londonMain', 'queens', 'reply'],
      says: {hello: 'Bau! Giochiamo? Giochiamo?', take: 'Riportato!', lose: 'Il mio osso…', check: 'Scacco! Bau!', won: 'Bravo io! Biscotto?', lost: 'Va bene, sei il capobranco.', draw: 'Pari. Scodinzolo lo stesso.'} },
    { id: 'placida', name: 'Placida', kind: 'la tartaruga', elo: 1350, brain: {depth: 5, noise: 11, miss: .007, taste: {solid: 1.2}},
      about: 'Si chiude nel guscio e aspetta il tuo errore. Non ha mai fretta.', book: ['colle', 'londonMain', 'londonSolid', 'londonKnight', 'caroClassic', 'caroExchange', 'caroAdvance', 'queens', 'slav', 'french', 'alapin', 'reply'],
      says: {hello: 'Con calma. Abbiamo tutto il giorno.', take: 'Piano piano, uno in meno.', lose: 'Il guscio regge ancora.', check: 'Scacco, senza fretta.', won: 'Chi va piano…', lost: 'Hai trovato la crepa nel guscio.', draw: 'Un pareggio è un buon risultato.'} },
    { id: 'orsola', name: 'Orsola', kind: 'l’orsa', elo: 1450, brain: {depth: 5, noise: 14, miss: .012, taste: {solid: .6, queen: .3}},
      about: 'Lenta a svegliarsi, ma quando abbraccia una posizione non la molla più.', book: ['queens', 'slav', 'londonSolid', 'caroClassic', 'caroShort', 'french', 'italian2', 'colle'],
      says: {hello: 'Mmh. Mi ero appena addormentata.', take: 'Nel sacco del miele.', lose: 'Grr. Questo non mi piace.', check: 'Scacco. Un abbraccio d’orsa.', won: 'Torno in letargo contenta.', lost: 'Mi sveglio e ci riprovo.', draw: 'Pari. Dividiamo il miele.'} },
    { id: 'ginevra', name: 'Ginevra', kind: 'la volpe', elo: 1600, brain: {depth: 12, nodes: 8000, ms: 2500, noise: 10, miss: .002, taste: {attack: .5, grab: .4}},
      about: 'Regala un pedone, sorride, e dopo cinque mosse capisci perché.', book: ['evans', 'caroFantasy', 'caroKnights', 'morra', 'englund', 'budapest', 'albin', 'vienna', 'londonQueen', 'sicilian', 'scotch'],
      says: {hello: 'Accetta pure i miei regali.', take: 'Grazie, lo aspettavo.', lose: 'Sei sicuro che non sia un’esca?', check: 'Scacco. Sorpresa?', won: 'La trappola era tre mosse fa.', lost: 'Stavolta la volpe sei tu.', draw: 'Pari. Ci siamo annusati bene.'} },
    { id: 'corrado', name: 'Corrado', kind: 'il corvo', elo: 1700, brain: {depth: 14, nodes: 14000, ms: 2500, noise: 8, miss: .0008, taste: {attack: .4}},
      about: 'Vede dall’alto i pezzi lasciati soli e ci piomba sopra.', book: ['vienna', 'scotch', 'evans', 'caroAdvance', 'caroPanov', 'najdorf', 'londonKings', 'kingsIndian', 'pirc'],
      says: {hello: 'Cra. Hai lasciato qualcosa di luccicante?', take: 'Cra! Mio, luccica.', lose: 'Cra… me l’hanno rubato.', check: 'Scacco. Cra!', won: 'Lo porto al nido.', lost: 'Cra. Volo via a pensarci.', draw: 'Pari. Ci rivediamo sul campanile.'} },
    { id: 'anselmo', name: 'Anselmo', kind: 'il gufo', elo: 1850, brain: {depth: 14, nodes: 10000, ms: 2500, noise: 8, miss: 0},
      about: 'Ha letto tutti i libri di aperture. Conta le mosse al buio.', book: ['ruy', 'italian', 'najdorf', 'caroClassic', 'caroAdvance', 'caroPanov', 'queens', 'nimzo', 'slav', 'londonMain', 'londonQueen', 'french2', 'english', 'reti'],
      says: {hello: 'Buonasera. Questa posizione la conosco.', take: 'Come da manuale.', lose: 'Uhm. Pagina 112, nota a margine.', check: 'Scacco. Prevedibile.', won: 'Era già scritto.', lost: 'Uhu! Questa la devo studiare.', draw: 'Patta corretta da entrambe le parti.'} },
    { id: 'ottavio', name: 'Ottavio', kind: 'il polpo', elo: 2000, brain: {depth: 14, nodes: 16000, ms: 2500, noise: 6, miss: 0, taste: {attack: .3, grab: .2}},
      about: 'Otto braccia, otto minacce. Quando ne pari una, ne arriva un’altra.', book: ['ruy', 'najdorf', 'caroClassic', 'caroAdvance', 'nimzo', 'queens', 'londonQueen', 'english', 'french2'],
      says: {hello: 'Ho un braccio libero per ogni tuo pezzo.', take: 'Preso con il quinto braccio.', lose: 'Me ne restano sette.', check: 'Scacco. E guarda l’altro braccio.', won: 'Avvinghiato.', lost: 'Mi ritiro nella tana. Inchiostro!', draw: 'Pari. Strette di mano: otto.'} },
    { id: 'aurelia', name: 'Aurelia', kind: 'l’aquila', elo: 2200, brain: {depth: 20, nodes: 50000, ms: 2500, noise: 3, miss: 0},
      about: 'Guarda la scacchiera da molto in alto. Ti vede arrivare da lontano.', book: ['ruy', 'najdorf', 'sicilian', 'caroShort', 'caroClassic', 'queens', 'nimzo', 'slav', 'londonMain', 'english', 'reti'],
      says: {hello: 'Da quassù si vede tutto.', take: 'Ghermito.', lose: 'Una piuma persa. Niente di grave.', check: 'Scacco, dall’alto.', won: 'Torno sulla mia vetta.', lost: 'Hai volato più alto di me.', draw: 'Pari. Ci siamo guardati negli occhi.'} },
    { id: 'augusto', name: 'Augusto', kind: 'il leone', elo: 2500, brain: {depth: 40, nodes: 250000, ms: 2500, noise: 0, miss: 0},
      about: 'Il re della sala. Non regala niente e non si distrae mai.', book: ['ruy', 'najdorf', 'sicilian', 'caroAdvance', 'caroShort', 'caroClassic', 'queens', 'nimzo', 'kingsIndian', 'londonMain', 'londonQueen', 'pirc', 'english', 'reti'],
      says: {hello: 'Siediti. Durerà poco.', take: 'Mio.', lose: 'Interessante.', check: 'Scacco al re. Quello finto.', won: 'La corona resta qui.', lost: 'Inchino. La corona è tua.', draw: 'Pari con il re. Non è poco.'} }
  ];
  // the move from the opponent's openings, or null. `played` are the moves so far, in standard notation
  self.openingMove = (who, played, random = Math.random) => {
    const next = who.book.map(k => BOOK[k]).filter(l => l.length > played.length && played.every((s, i) => l[i] === s)).map(l => l[played.length]);
    return next.length ? next[random() * next.length | 0] : null;
  };
  self.OPENINGS = BOOK;
})();
