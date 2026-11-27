// Minimal full-rules chess engine (no AI). Board index 0 = a8, 63 = h1.
(function (root) {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const sq = (f, r) => r * 8 + f; // f 0-7 (a-h), r 0-7 (8..1)
  const name = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
  const colorOf = p => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);

  function parseFen(fen) {
    const [pl, turn, cas, ep, hm, fm] = fen.split(' ');
    const board = [];
    for (const ch of pl) {
      if (ch === '/') continue;
      if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) board.push(null);
      else board.push(ch);
    }
    return { board, turn, castling: cas === '-' ? '' : cas, ep: ep === '-' ? -1 : 'abcdefgh'.indexOf(ep[0]) + (8 - +ep[1]) * 8, hm: +hm, fm: +fm };
  }
  function toFen(s) {
    let out = '';
    for (let r = 0; r < 8; r++) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = s.board[sq(f, r)];
        if (!p) e++; else { if (e) out += e; e = 0; out += p; }
      }
      if (e) out += e;
      if (r < 7) out += '/';
    }
    return `${out} ${s.turn} ${s.castling || '-'} ${s.ep < 0 ? '-' : name(s.ep)} ${s.hm} ${s.fm}`;
  }

  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const DI = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const OR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function attacked(s, target, by) {
    const tf = target % 8, tr = Math.floor(target / 8);
    // pawns
    const dir = by === 'w' ? 1 : -1; // white pawns attack upward (towards smaller r), so attacker sits at r+1
    for (const df of [-1, 1]) {
      const f = tf + df, r = tr + dir;
      if (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const p = s.board[sq(f, r)];
        if (p === (by === 'w' ? 'P' : 'p')) return true;
      }
    }
    for (const [df, dr] of KN) {
      const f = tf + df, r = tr + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8 && s.board[sq(f, r)] === (by === 'w' ? 'N' : 'n')) return true;
    }
    for (const [df, dr] of KG) {
      const f = tf + df, r = tr + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8 && s.board[sq(f, r)] === (by === 'w' ? 'K' : 'k')) return true;
    }
    const slide = (dirs, kinds) => {
      for (const [df, dr] of dirs) {
        let f = tf + df, r = tr + dr;
        while (f >= 0 && f < 8 && r >= 0 && r < 8) {
          const p = s.board[sq(f, r)];
          if (p) { if (colorOf(p) === by && kinds.includes(p.toUpperCase())) return true; break; }
          f += df; r += dr;
        }
      }
      return false;
    };
    return slide(DI, 'BQ') || slide(OR, 'RQ');
  }

  function pseudo(s) {
    const moves = [], me = s.turn, opp = me === 'w' ? 'b' : 'w';
    for (let i = 0; i < 64; i++) {
      const p = s.board[i];
      if (!p || colorOf(p) !== me) continue;
      const f = i % 8, r = Math.floor(i / 8), t = p.toUpperCase();
      const add = (to, extra) => moves.push(Object.assign({ from: i, to, piece: p }, extra || {}));
      if (t === 'P') {
        const d = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
        const r1 = r + d;
        const push = (to, extra) => {
          if (Math.floor(to / 8) === last) for (const pr of 'qrbn') add(to, Object.assign({ promo: pr }, extra));
          else add(to, extra);
        };
        if (r1 >= 0 && r1 < 8 && !s.board[sq(f, r1)]) {
          push(sq(f, r1));
          if (r === start && !s.board[sq(f, r + 2 * d)]) add(sq(f, r + 2 * d), { double: true });
        }
        for (const df of [-1, 1]) {
          const nf = f + df;
          if (nf < 0 || nf > 7 || r1 < 0 || r1 > 7) continue;
          const to = sq(nf, r1), q = s.board[to];
          if (q && colorOf(q) === opp) push(to, { capture: true });
          else if (to === s.ep) add(to, { capture: true, enpassant: true });
        }
      } else if (t === 'N' || t === 'K') {
        for (const [df, dr] of t === 'N' ? KN : KG) {
          const nf = f + df, nr = r + dr;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          const to = sq(nf, nr), q = s.board[to];
          if (!q || colorOf(q) === opp) add(to, { capture: !!q });
        }
        if (t === 'K') {
          const row = me === 'w' ? 7 : 0, ks = me === 'w' ? 'K' : 'k', qs = me === 'w' ? 'Q' : 'q';
          if (i === sq(4, row) && !attacked(s, i, opp)) {
            if (s.castling.includes(ks) && !s.board[sq(5, row)] && !s.board[sq(6, row)] && s.board[sq(7, row)] === (me === 'w' ? 'R' : 'r') &&
              !attacked(s, sq(5, row), opp) && !attacked(s, sq(6, row), opp)) add(sq(6, row), { castle: 'k' });
            if (s.castling.includes(qs) && !s.board[sq(3, row)] && !s.board[sq(2, row)] && !s.board[sq(1, row)] && s.board[sq(0, row)] === (me === 'w' ? 'R' : 'r') &&
              !attacked(s, sq(3, row), opp) && !attacked(s, sq(2, row), opp)) add(sq(2, row), { castle: 'q' });
          }
        }
      } else {
        const dirs = t === 'B' ? DI : t === 'R' ? OR : DI.concat(OR);
        for (const [df, dr] of dirs) {
          let nf = f + df, nr = r + dr;
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const to = sq(nf, nr), q = s.board[to];
            if (!q) add(to);
            else { if (colorOf(q) === opp) add(to, { capture: true }); break; }
            nf += df; nr += dr;
          }
        }
      }
    }
    return moves;
  }

  function apply(s, m) {
    const b = s.board.slice();
    const me = s.turn, opp = me === 'w' ? 'b' : 'w';
    let piece = b[m.from];
    b[m.from] = null;
    if (m.enpassant) b[m.to + (me === 'w' ? 8 : -8)] = null;
    if (m.promo) piece = me === 'w' ? m.promo.toUpperCase() : m.promo;
    b[m.to] = piece;
    if (m.castle) {
      const row = me === 'w' ? 7 : 0;
      if (m.castle === 'k') { b[sq(5, row)] = b[sq(7, row)]; b[sq(7, row)] = null; }
      else { b[sq(3, row)] = b[sq(0, row)]; b[sq(0, row)] = null; }
    }
    let cas = s.castling;
    const strip = (c) => { cas = cas.split(c).join(''); };
    if (m.piece === 'K') { strip('K'); strip('Q'); }
    if (m.piece === 'k') { strip('k'); strip('q'); }
    for (const [idx, c] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === idx || m.to === idx) strip(c);
    let ep = -1;
    if (m.double) ep = (m.from + m.to) / 2;
    return {
      board: b, turn: opp, castling: cas, ep,
      hm: (m.piece.toUpperCase() === 'P' || m.capture) ? 0 : s.hm + 1,
      fm: s.fm + (me === 'b' ? 1 : 0)
    };
  }

  function findKing(s, c) { return s.board.indexOf(c === 'w' ? 'K' : 'k'); }
  function inCheck(s, c) { return attacked(s, findKing(s, c), c === 'w' ? 'b' : 'w'); }

  function legalMoves(s) {
    return pseudo(s).filter(m => !inCheck(apply(s, m), s.turn));
  }

  function insufficient(s) {
    const pcs = s.board.filter(Boolean).filter(p => p.toUpperCase() !== 'K');
    if (pcs.length === 0) return true;
    if (pcs.length === 1 && 'BN'.includes(pcs[0].toUpperCase())) return true;
    return false;
  }

  function status(s) {
    const lm = legalMoves(s), chk = inCheck(s, s.turn);
    if (!lm.length) return chk ? 'checkmate' : 'stalemate';
    if (s.hm >= 100) return 'draw50';
    if (insufficient(s)) return 'insufficient';
    return chk ? 'check' : 'playing';
  }

  function perft(s, d) {
    if (d === 0) return 1;
    let n = 0;
    for (const m of legalMoves(s)) n += perft(apply(s, m), d - 1);
    return n;
  }

  const api = { START, parseFen, toFen, legalMoves, apply, status, inCheck, perft, name, colorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Chess = api;
})(typeof window !== 'undefined' ? window : globalThis);
