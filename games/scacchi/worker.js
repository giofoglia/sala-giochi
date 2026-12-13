/* The computer thinks here, away from the page, so the board never freezes. */
importScripts('chess.js', 'brain.js', 'opponents.js');
onmessage = ({data}) => {
  const pos = new Chess.Pos(), played = [];
  for (const u of data.moves){ const m = pos.find(u); played.push(pos.san(m)); pos.make(m); }
  let m;
  if (data.hint) m = Brain.study(pos, {depth: 40, nodes: 400000, ms: 1500}).root[0].m;
  else {
    const who = OPPONENTS.find(o => o.id === data.foe), known = openingMove(who, played);
    m = known ? pos.moves().find(x => pos.san(x) === known) : Brain.choose(pos, Object.assign({ms: 3000}, who.brain)).m;
  }
  postMessage({job: data.job, move: Chess.uci(m)});
};
