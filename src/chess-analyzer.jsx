import { useState, useEffect, useCallback, useRef } from "react";

// ─── Chess logic (pure JS, no external lib) ──────────────────────────────────
const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const PIECE_UNICODE = {
  wK:"♔",wQ:"♕",wR:"♖",wB:"♗",wN:"♘",wP:"♙",
  bK:"♚",bQ:"♛",bR:"♜",bB:"♝",bN:"♞",bP:"♟"
};

function squareToIdx(sq) {
  return (8 - parseInt(sq[1])) * 8 + FILES.indexOf(sq[0]);
}
function idxToSquare(i) {
  return FILES[i % 8] + (8 - Math.floor(i / 8));
}

// Initial board position
function startPosition() {
  const board = Array(64).fill(null);
  const back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
  back.forEach((p, i) => { board[i] = "b" + p; board[56 + i] = "w" + p; });
  for (let i = 0; i < 8; i++) { board[8 + i] = "bP"; board[48 + i] = "wP"; }
  return board;
}

// Very simple move generator for heatmap purposes
function getAttackedSquares(board) {
  const attacked = { w: new Set(), b: new Set() };
  board.forEach((piece, from) => {
    if (!piece) return;
    const color = piece[0];
    const type = piece[1];
    const r = Math.floor(from / 8), c = from % 8;

    const add = (to) => {
      if (to >= 0 && to < 64) attacked[color].add(to);
    };

    const slide = (dirs) => {
      dirs.forEach(([dr, dc]) => {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = nr * 8 + nc;
          add(to);
          if (board[to]) break;
          nr += dr; nc += dc;
        }
      });
    };

    if (type === "R") slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    else if (type === "B") slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "Q") slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "N") {
      [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) add((r + dr) * 8 + (c + dc));
      });
    } else if (type === "K") {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) add((r + dr) * 8 + (c + dc));
      });
    } else if (type === "P") {
      const dir = color === "w" ? -1 : 1;
      if (c > 0) add((r + dir) * 8 + (c - 1));
      if (c < 7) add((r + dir) * 8 + (c + 1));
    }
  });
  return attacked;
}

// Count how many pieces of each color attack a square
function buildHeatmap(board) {
  const heat = { w: Array(64).fill(0), b: Array(64).fill(0) };
  board.forEach((piece, from) => {
    if (!piece) return;
    const color = piece[0];
    const type = piece[1];
    const r = Math.floor(from / 8), c = from % 8;

    const add = (to) => { if (to >= 0 && to < 64) heat[color][to]++; };
    const slide = (dirs) => {
      dirs.forEach(([dr, dc]) => {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          add(nr * 8 + nc);
          if (board[nr * 8 + nc]) break;
          nr += dr; nc += dc;
        }
      });
    };

    if (type === "R") slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    else if (type === "B") slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "Q") slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "N") {
      [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) add((r + dr) * 8 + (c + dc));
      });
    } else if (type === "K") {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) add((r + dr) * 8 + (c + dc));
      });
    } else if (type === "P") {
      const dir = color === "w" ? -1 : 1;
      if (c > 0) add((r + dir) * 8 + (c - 1));
      if (c < 7) add((r + dir) * 8 + (c + 1));
    }
  });
  return heat;
}

// Simple piece mobility count
function getMobility(board) {
  const mob = Array(64).fill(0);
  board.forEach((piece, from) => {
    if (!piece) return;
    const type = piece[1];
    const r = Math.floor(from / 8), c = from % 8;
    let count = 0;

    const slide = (dirs) => {
      dirs.forEach(([dr, dc]) => {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          count++;
          if (board[nr * 8 + nc]) break;
          nr += dr; nc += dc;
        }
      });
    };

    if (type === "R") slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    else if (type === "B") slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "Q") slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "N") {
      [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) count++;
      });
    } else if (type === "K") {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) count++;
      });
    } else if (type === "P") {
      const dir = piece[0] === "w" ? -1 : 1;
      if (r + dir >= 0 && r + dir < 8) { if (!board[(r + dir) * 8 + c]) count++; }
      if (c > 0 && r + dir >= 0 && r + dir < 8) count++;
      if (c < 7 && r + dir >= 0 && r + dir < 8) count++;
    }
    mob[from] = count;
  });
  return mob;
}

// Board to FEN (simplified — no castling/ep tracking, just position)
function boardToFEN(board, turn = "w") {
  let fen = "";
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r * 8 + c];
      if (!p) { empty++; }
      else {
        if (empty) { fen += empty; empty = 0; }
        const letter = p[1] === "P" ? "p" : p[1];
        fen += p[0] === "w" ? letter.toUpperCase() : letter.toLowerCase();
      }
    }
    if (empty) fen += empty;
    if (r < 7) fen += "/";
  }
  return `${fen} ${turn} - - 0 1`;
}

// Count pieces by type for material display
function countMaterial(board) {
  const counts = { w: {}, b: {} };
  board.forEach(p => {
    if (!p) return;
    const [c, t] = [p[0], p[1]];
    counts[c][t] = (counts[c][t] || 0) + 1;
  });
  return counts;
}

// Mock engine evaluation (since Stockfish WASM needs a worker/CDN setup)
// Returns a plausible eval based on material count
function mockEval(board) {
  const vals = { P: 1, N: 3, B: 3.2, R: 5, Q: 9, K: 0 };
  let score = 0;
  board.forEach(p => {
    if (!p) return;
    const v = vals[p[1]] || 0;
    score += p[0] === "w" ? v : -v;
  });
  // Add small positional noise
  return +(score + (Math.random() * 0.4 - 0.2)).toFixed(2);
}

// ─── Tablebase lookup via Lichess API ────────────────────────────────────────
async function lookupTablebase(fen) {
  try {
    const res = await fetch(`https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

// ─── Main App ────────────────────────────────────────────────────────────────
export default function ChessAnalyzer() {
  const [board, setBoard] = useState(startPosition);
  const [selected, setSelected] = useState(null);
  const [turn, setTurn] = useState("w");
  const [overlayMode, setOverlayMode] = useState("none"); // none | heatmap-w | heatmap-b | heatmap-both | mobility
  const [evalScore, setEvalScore] = useState(0);
  const [tbResult, setTbResult] = useState(null);
  const [tbLoading, setTbLoading] = useState(false);
  const [moveHistory, setMoveHistory] = useState([]);
  const [enPassantTarget, setEnPassantTarget] = useState(null);
  const [message, setMessage] = useState("");

  const heatmap = buildHeatmap(board);
  const mobility = getMobility(board);
  const material = countMaterial(board);

  // Update eval whenever board changes
  useEffect(() => {
    setEvalScore(mockEval(board));
    setTbResult(null);
  }, [board]);

  // Simple legal move check: can piece on 'from' move to 'to'?
  function getLegalMoves(from) {
    const piece = board[from];
    if (!piece) return [];
    const color = piece[0];
    const type = piece[1];
    const r = Math.floor(from / 8), c = from % 8;
    const moves = [];

    const tryAdd = (to) => {
      if (to < 0 || to >= 64) return;
      const target = board[to];
      if (target && target[0] === color) return;
      moves.push(to);
    };

    const slide = (dirs) => {
      dirs.forEach(([dr, dc]) => {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = nr * 8 + nc;
          tryAdd(to);
          if (board[to]) break;
          nr += dr; nc += dc;
        }
      });
    };

    if (type === "R") slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    else if (type === "B") slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "Q") slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (type === "N") {
      [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) tryAdd((r + dr) * 8 + (c + dc));
      });
    } else if (type === "K") {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
        if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) tryAdd((r + dr) * 8 + (c + dc));
      });
    } else if (type === "P") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const fwd = from + dir * 8;
      if (fwd >= 0 && fwd < 64 && !board[fwd]) {
        moves.push(fwd);
        if (r === startRow && !board[from + dir * 16]) moves.push(from + dir * 16);
      }
      if (c > 0) {
        const captureLeft = (r + dir) * 8 + (c - 1);
        if (board[captureLeft] && board[captureLeft][0] !== color) moves.push(captureLeft);
        else if (captureLeft === enPassantTarget) moves.push(captureLeft);
      }
      if (c < 7) {
        const captureRight = (r + dir) * 8 + (c + 1);
        if (board[captureRight] && board[captureRight][0] !== color) moves.push(captureRight);
        else if (captureRight === enPassantTarget) moves.push(captureRight);
      }
    }
    return moves;
  }

  const legalMoves = selected !== null ? getLegalMoves(selected) : [];

  function handleSquareClick(idx) {
    const piece = board[idx];

    if (selected === null) {
      if (piece && piece[0] === turn) {
        setSelected(idx);
        setMessage("");
      }
      return;
    }

    // Deselect
    if (selected === idx) { setSelected(null); return; }

    // Move to legal square
    if (legalMoves.includes(idx)) {
      const newBoard = [...board];
      const movingPiece = newBoard[selected];
      const fromSq = idxToSquare(selected);
      const toSq = idxToSquare(idx);
      newBoard[idx] = movingPiece;
      newBoard[selected] = null;

      // Handle en passant capture — remove the captured pawn
      if (movingPiece[1] === "P" && idx === enPassantTarget) {
        const capturedPawnIdx = turn === "w" ? idx + 8 : idx - 8;
        newBoard[capturedPawnIdx] = null;
      }

      // Set en passant target if pawn moved two squares
      if (movingPiece[1] === "P" && Math.abs(idx - selected) === 16) {
        setEnPassantTarget((idx + selected) / 2); // square between from and to
      } else {
        setEnPassantTarget(null);
      }

      // Pawn promotion to queen
      if (movingPiece[1] === "P" && (idx < 8 || idx >= 56)) newBoard[idx] = movingPiece[0] + "Q";

      setBoard(newBoard);
      setTurn(t => t === "w" ? "b" : "w");
      setMoveHistory(h => [...h, `${fromSq}-${toSq}`]);
      setSelected(null);
    } else {
      // Select new piece
      if (piece && piece[0] === turn) {
        setSelected(idx);
      } else {
        setSelected(null);
      }
    }
  }

  async function handleTablebaseLookup() {
    setTbLoading(true);
    const fen = boardToFEN(board, turn);
    const result = await lookupTablebase(fen);
    setTbResult(result);
    setTbLoading(false);
  }

  function resetBoard() {
    setEnPassantTarget(null);
    setBoard(startPosition());
    setSelected(null);
    setTurn("w");
    setMoveHistory([]);
    setTbResult(null);
    setMessage("");
  }

  // ── Overlay color calculation ──────────────────────────────────────────────
  function getOverlayStyle(idx) {
    if (overlayMode === "none") return null;
    if (overlayMode === "mobility") {
      const m = mobility[idx];
      if (!board[idx] || m === 0) return null;
      const intensity = Math.min(m / 14, 1);
      const piece = board[idx];
      const isWhite = piece[0] === "w";
      return {
        background: isWhite
          ? `rgba(56, 189, 248, ${0.2 + intensity * 0.7})`
          : `rgba(251, 113, 133, ${0.2 + intensity * 0.7})`,
        boxShadow: `inset 0 0 ${8 + intensity * 10}px ${isWhite ? "rgba(56,189,248,0.6)" : "rgba(251,113,133,0.6)"}`
      };
    }

    const wHeat = heatmap.w[idx];
    const bHeat = heatmap.b[idx];

    if (overlayMode === "heatmap-w") {
      if (wHeat === 0) return null;
      const i = Math.min(wHeat / 4, 1);
      return { background: `rgba(56, 189, 248, ${0.15 + i * 0.65})` };
    }
    if (overlayMode === "heatmap-b") {
      if (bHeat === 0) return null;
      const i = Math.min(bHeat / 4, 1);
      return { background: `rgba(251, 113, 133, ${0.15 + i * 0.65})` };
    }
    if (overlayMode === "heatmap-both") {
      if (wHeat === 0 && bHeat === 0) return null;
      if (wHeat > bHeat) {
        const i = Math.min((wHeat - bHeat) / 3, 1);
        return { background: `rgba(56, 189, 248, ${0.15 + i * 0.6})` };
      } else if (bHeat > wHeat) {
        const i = Math.min((bHeat - wHeat) / 3, 1);
        return { background: `rgba(251, 113, 133, ${0.15 + i * 0.6})` };
      } else {
        return { background: `rgba(168, 85, 247, 0.25)` };
      }
    }
    return null;
  }

  // Eval bar: clamp to ±5 for display
  const clampedEval = Math.max(-5, Math.min(5, evalScore));
  const whitePercent = ((clampedEval + 5) / 10) * 100;

  const pieceOrder = ["Q", "R", "B", "N", "P"];

  function renderMaterial(color) {
    return pieceOrder.map(t => {
      const count = material[color]?.[t] || 0;
      return count > 0 ? (
        <span key={t} style={{ marginRight: 4, fontSize: 14, opacity: 0.9 }}>
          {PIECE_UNICODE[color + t]}{count > 1 ? <sup style={{ fontSize: 9 }}>{count}</sup> : ""}
        </span>
      ) : null;
    });
  }



  const overlayOptions = [
    { key: "none", label: "None" },
    { key: "heatmap-w", label: "White attack" },
    { key: "heatmap-b", label: "Black attack" },
    { key: "heatmap-both", label: "Control" },
    { key: "mobility", label: "Mobility" },
  ];

  return (
    <div style={{
      fontFamily: "'Courier New', monospace",
      background: "#0f0f13",
      minHeight: "100vh",
      color: "#e2e2e2",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "24px 16px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <h1 style={{
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: "0.15em",
          textTransform: "uppercase",
          color: "#f0f0f0",
          margin: 0,
        }}>
          ♟ Chess Analyzer
        </h1>
        <p style={{ color: "#666", fontSize: 12, marginTop: 4, letterSpacing: "0.1em" }}>
          VISUAL · ENGINE · TABLEBASE
        </p>
      </div>

      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", justifyContent: "center", maxWidth: 900, width: "100%" }}>

        {/* Board column */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>

          {/* Eval bar */}
          <div style={{ width: 440, height: 12, background: "#1e1e2a", borderRadius: 6, overflow: "hidden", border: "1px solid #333" }}>
            <div style={{
              height: "100%",
              width: `${whitePercent}%`,
              background: "linear-gradient(90deg, #f0f0f0 0%, #e0e0e0 100%)",
              transition: "width 0.4s ease",
              borderRadius: 6,
            }} />
          </div>
          <div style={{ fontSize: 11, color: "#888", letterSpacing: "0.08em" }}>
            EVAL {evalScore > 0 ? "+" : ""}{evalScore} &nbsp;|&nbsp; {turn === "w" ? "⬜ WHITE to move" : "⬛ BLACK to move"}
          </div>

          {/* Board + rank labels */}
          <div style={{ display: "flex", gap: 4 }}>
            {/* Rank numbers */}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-around", paddingBottom: 20 }}>
              {[8, 7, 6, 5, 4, 3, 2, 1].map(n => (
                <div key={n} style={{ width: 14, height: 52, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#555" }}>{n}</div>
              ))}
            </div>

            <div>
              {/* Board grid */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(8, 52px)",
                gridTemplateRows: "repeat(8, 52px)",
                border: "2px solid #333",
                borderRadius: 4,
                overflow: "hidden",
                boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
              }}>
                {board.map((piece, idx) => {
                  const r = Math.floor(idx / 8), c = idx % 8;
                  const isLight = (r + c) % 2 === 0;
                  const isSelected = selected === idx;
                  const isLegal = legalMoves.includes(idx);
                  const overlayStyle = getOverlayStyle(idx);

                  return (
                    <div
                      key={idx}
                      onClick={() => handleSquareClick(idx)}
                      style={{
                        width: 52,
                        height: 52,
                        background: isSelected
                          ? "#d4a843"
                          : isLight ? "#d4c4a0" : "#7a6048",
                        position: "relative",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "background 0.1s",
                        userSelect: "none",
                      }}
                    >
                      {/* Overlay */}
                      {overlayStyle && (
                        <div style={{
                          position: "absolute",
                          inset: 0,
                          ...overlayStyle,
                          zIndex: 1,
                          pointerEvents: "none",
                          transition: "background 0.3s",
                        }} />
                      )}

                      {/* Legal move dot */}
                      {isLegal && !piece && (
                        <div style={{
                          position: "absolute",
                          width: 14,
                          height: 14,
                          borderRadius: "50%",
                          background: "rgba(0,0,0,0.25)",
                          zIndex: 2,
                        }} />
                      )}
                      {isLegal && piece && (
                        <div style={{
                          position: "absolute",
                          inset: 0,
                          border: "3px solid rgba(0,0,0,0.3)",
                          borderRadius: 2,
                          zIndex: 2,
                          pointerEvents: "none",
                        }} />
                      )}

                      {/* Piece */}
                      {piece && (
                        <img
                          src={`/pieces/${piece}.svg`}
                          alt={piece}
                          style={{
                            width: 44,
                            height: 44,
                            zIndex: 3,
                            position: "relative",
                            pointerEvents: "none",
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* File letters */}
              <div style={{ display: "flex", marginTop: 4 }}>
                {FILES.map(f => (
                  <div key={f} style={{ width: 52, textAlign: "center", fontSize: 10, color: "#555" }}>{f}</div>
                ))}
              </div>
            </div>
          </div>

          {/* Material balance */}
          <div style={{
            width: 440,
            display: "flex",
            justifyContent: "space-between",
            background: "#16161f",
            borderRadius: 6,
            padding: "6px 12px",
            border: "1px solid #2a2a3a",
            fontSize: 13,
          }}>
            <div>{renderMaterial("w")}</div>
            <div>{renderMaterial("b")}</div>
          </div>

          {/* Reset */}
          <button onClick={resetBoard} style={{
            width: 440,
            padding: "8px 0",
            background: "transparent",
            color: "#888",
            border: "1px solid #333",
            borderRadius: 4,
            cursor: "pointer",
            letterSpacing: "0.1em",
            fontSize: 11,
            textTransform: "uppercase",
            transition: "all 0.2s",
          }}
            onMouseEnter={e => e.target.style.borderColor = "#666"}
            onMouseLeave={e => e.target.style.borderColor = "#333"}
          >
            ↺ Reset Board

          </button>
        </div>

        {/* Right panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 200, maxWidth: 220 }}>

          {/* Overlay selector */}
          <div style={{
            background: "#16161f",
            border: "1px solid #2a2a3a",
            borderRadius: 8,
            padding: 14,
          }}>
            <div style={{ fontSize: 10, letterSpacing: "0.12em", color: "#777", textTransform: "uppercase", marginBottom: 10 }}>
              Overlay
            </div>
            {overlayOptions.map(opt => (
              <button
                key={opt.key}
                onClick={() => setOverlayMode(opt.key)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "7px 10px",
                  marginBottom: 4,
                  background: overlayMode === opt.key ? "#2a2a3e" : "transparent",
                  color: overlayMode === opt.key ? "#a5b4fc" : "#999",
                  border: overlayMode === opt.key ? "1px solid #4a4a6e" : "1px solid transparent",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontSize: 12,
                  letterSpacing: "0.06em",
                  transition: "all 0.15s",
                }}
              >
                {overlayMode === opt.key ? "▸ " : "  "}{opt.label}
              </button>
            ))}

            {/* Legend */}
            {overlayMode !== "none" && overlayMode !== "mobility" && (
              <div style={{ marginTop: 8, fontSize: 10, color: "#555" }}>
                <span style={{ color: "rgba(56,189,248,0.9)" }}>■</span> White &nbsp;
                <span style={{ color: "rgba(251,113,133,0.9)" }}>■</span> Black &nbsp;
                {overlayMode === "heatmap-both" && <><span style={{ color: "rgba(168,85,247,0.9)" }}>■</span> Equal</>}
              </div>
            )}
            {overlayMode === "mobility" && (
              <div style={{ marginTop: 8, fontSize: 10, color: "#555" }}>
                <span style={{ color: "rgba(56,189,248,0.8)" }}>■</span> White pieces &nbsp;
                <span style={{ color: "rgba(251,113,133,0.8)" }}>■</span> Black pieces
              </div>
            )}
          </div>

          {/* Tablebase */}
          <div style={{
            background: "#16161f",
            border: "1px solid #2a2a3a",
            borderRadius: 8,
            padding: 14,
          }}>
            <div style={{ fontSize: 10, letterSpacing: "0.12em", color: "#777", textTransform: "uppercase", marginBottom: 10 }}>
              Endgame Tablebase
            </div>
            <div style={{ fontSize: 11, color: "#666", marginBottom: 8 }}>
              Works best with ≤7 pieces. Uses Lichess Syzygy.
            </div>
            <button
              onClick={handleTablebaseLookup}
              disabled={tbLoading}
              style={{
                width: "100%",
                padding: "8px 0",
                background: tbLoading ? "#1e1e2a" : "#1e2a3a",
                color: tbLoading ? "#555" : "#7dd3fc",
                border: "1px solid #2a4a6a",
                borderRadius: 4,
                cursor: tbLoading ? "default" : "pointer",
                fontSize: 11,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                transition: "all 0.2s",
              }}
            >
              {tbLoading ? "Querying..." : "Lookup Position"}
            </button>

            {tbResult && (
              <div style={{ marginTop: 10, fontSize: 11 }}>
                <div style={{
                  color: tbResult.category === "win" ? "#86efac"
                    : tbResult.category === "loss" ? "#fca5a5"
                      : "#fde68a",
                  fontWeight: 700,
                  fontSize: 13,
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  marginBottom: 4,
                }}>
                  {tbResult.category?.toUpperCase() || "UNKNOWN"}
                </div>
                {tbResult.dtm !== undefined && tbResult.dtm !== null && (
                  <div style={{ color: "#888" }}>DTM: {Math.abs(tbResult.dtm)} moves</div>
                )}
                {tbResult.moves?.slice(0, 3).map((m, i) => (
                  <div key={i} style={{ color: "#666", fontSize: 10, marginTop: 2 }}>
                    {i + 1}. {m.uci} {m.san && `(${m.san})`}
                  </div>
                ))}
              </div>
            )}
            {tbResult === null && !tbLoading && (
              <div style={{ marginTop: 6, fontSize: 10, color: "#444" }}>No result yet</div>
            )}
          </div>

          {/* Move history */}
          <div style={{
            background: "#16161f",
            border: "1px solid #2a2a3a",
            borderRadius: 8,
            padding: 14,
            flex: 1,
            maxHeight: 200,
            overflowY: "auto",
          }}>
            <div style={{ fontSize: 10, letterSpacing: "0.12em", color: "#777", textTransform: "uppercase", marginBottom: 8 }}>
              Move History
            </div>
            {moveHistory.length === 0 ? (
              <div style={{ color: "#444", fontSize: 11 }}>No moves yet</div>
            ) : (
              moveHistory.map((m, i) => (
                <span key={i} style={{
                  display: "inline-block",
                  marginRight: 8,
                  marginBottom: 3,
                  fontSize: 11,
                  color: i % 2 === 0 ? "#ccc" : "#888",
                }}>
                  {i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : ""} {m}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* FEN display */}
      <div style={{
        marginTop: 16,
        maxWidth: 680,
        width: "100%",
        background: "#16161f",
        border: "1px solid #2a2a3a",
        borderRadius: 6,
        padding: "8px 12px",
        fontSize: 10,
        color: "#555",
        letterSpacing: "0.04em",
        fontFamily: "monospace",
        wordBreak: "break-all",
      }}>
        FEN: {boardToFEN(board, turn)}
      </div>

      <div style={{ marginTop: 16, fontSize: 10, color: "#333", textAlign: "center" }}>
        Note: Engine eval is material-based estimation. Real Stockfish integration requires a Web Worker + WASM bundle.
      </div>
    </div>
  );
}