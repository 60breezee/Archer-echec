import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { buildCustomPieces } from "../utils/pieces";

const CUSTOM_PIECES = buildCustomPieces();

// Largeur utile (sans le padding) : évite que le plateau déborde de son cadre.
function contentWidth(element) {
  const style = window.getComputedStyle(element);
  return element.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0);
}
const flat = (color) => `linear-gradient(${color}, ${color})`;

function BoardPanel({
  position,
  boardOrientation,
  boardTheme,
  onPieceDrop,
  onSquareClick,
  isDraggablePiece,
  selectedSquare,
  legalTargets,
  lastMove = null,
  checkSquare = ""
}) {
  const frameRef = useRef(null);
  const [boardWidth, setBoardWidth] = useState(0);

  useEffect(() => {
    if (!frameRef.current) {
      return undefined;
    }

    const updateBoardWidth = () => {
      if (!frameRef.current) {
        return;
      }

      setBoardWidth(Math.max(240, Math.floor(contentWidth(frameRef.current))));
    };

    updateBoardWidth();

    const observer = new ResizeObserver(() => {
      updateBoardWidth();
    });

    observer.observe(frameRef.current);
    window.addEventListener("orientationchange", updateBoardWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", updateBoardWidth);
    };
  }, []);

  const customSquareStyles = useMemo(() => {
    let chess = null;

    try {
      chess = new Chess(position);
    } catch {
      chess = null;
    }

    // Les couches sont empilées de bas en haut : dernier coup, échec, sélection, puis repères de coups.
    const layers = {};
    const push = (square, layer) => {
      layers[square] = [layer, ...(layers[square] || [])];
    };

    if (lastMove) {
      [lastMove.from, lastMove.to].forEach((square) => square && push(square, flat(boardTheme.lastMove)));
    }

    if (checkSquare) {
      push(checkSquare, boardTheme.check);
    }

    if (selectedSquare) {
      push(selectedSquare, flat(boardTheme.selected));
    }

    legalTargets.forEach((square) => {
      const isCapture = chess && chess.get(square);
      push(square, isCapture ? boardTheme.captureMarker : boardTheme.targetMarker);
    });

    // Veinage continu : chaque case reçoit la tranche correspondante d'une même texture.
    if (boardTheme.grain && boardWidth) {
      const size = boardWidth / 8;

      for (let rank = 0; rank < 8; rank += 1) {
        for (let file = 0; file < 8; file += 1) {
          const square = "abcdefgh"[file] + (8 - rank);
          const col = boardOrientation === "white" ? file : 7 - file;
          const row = boardOrientation === "white" ? rank : 7 - rank;
          const layer = `${boardTheme.grain} ${-col * size}px ${-row * size}px / ${boardWidth}px ${boardWidth}px`;
          layers[square] = [...(layers[square] || []), layer];
        }
      }
    }

    const styles = Object.fromEntries(
      Object.entries(layers).map(([square, list]) => [square, { background: list.join(", ") }])
    );

    if (selectedSquare) {
      styles[selectedSquare] = {
        ...(styles[selectedSquare] || {}),
        boxShadow: `inset 0 0 0 3px ${boardTheme.selectedOutline}`
      };
    }

    return styles;
  }, [position, boardTheme, selectedSquare, legalTargets, lastMove, checkSquare, boardWidth, boardOrientation]);

  return (
    <section
      className="panel board-panel"
      style={{
        "--board-panel-glow": boardTheme.panelGlow,
        "--board-frame-bg": boardTheme.frameBackground,
        "--board-frame-border": boardTheme.frameBorder
      }}
    >
      <div ref={frameRef} className="board-panel__frame">
        {boardWidth > 0 && (
          <Chessboard
            id="archer-board"
            boardWidth={boardWidth}
            position={position}
            boardOrientation={boardOrientation}
            arePiecesDraggable
            isDraggablePiece={isDraggablePiece}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
            animationDuration={boardTheme.animation}
            customPieces={CUSTOM_PIECES}
            customBoardStyle={{
              borderRadius: boardTheme.radius,
              boxShadow: boardTheme.boardShadow
            }}
            customDarkSquareStyle={{ backgroundColor: boardTheme.darkSquare }}
            customLightSquareStyle={{ backgroundColor: boardTheme.lightSquare }}
            customSquareStyles={customSquareStyles}
            customNotationStyle={boardTheme.notation}
            customDropSquareStyle={{ boxShadow: `inset 0 0 0 3px ${boardTheme.selectedOutline}` }}
          />
        )}
      </div>
    </section>
  );
}

export default BoardPanel;
