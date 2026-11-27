const C = require('./chess.js');
const t = (fen, d, exp) => { const n = C.perft(C.parseFen(fen), d); console.log(n === exp ? 'OK ' : 'FAIL', fen.slice(0,30), d, n, exp); if (n!==exp) process.exitCode=1; };
t(C.START, 4, 197281);
t('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862);
t('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238);
t('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467);
let s = C.parseFen(C.START);
for (const [f,t2] of [[53,37],[12,28],[54,38],[3,39]]) { const m = C.legalMoves(s).find(m=>m.from===f&&m.to===t2); s = C.apply(s,m);} 
console.log('fools mate status:', C.status(s));
