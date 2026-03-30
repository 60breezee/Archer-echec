import { useEffect, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";

function BoardPanel({
  position,
  boardOrientation,
  boardTheme,
  onPieceDrop,
  onSquareClick,
  selectedSquare,
  legalTargets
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

      setBoardWidth(Math.max(240, Math.floor(frameRef.current.clientWidth)));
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

  const customSquareStyles = legalTargets.reduce(
    (styles, square) => ({
      ...styles,
      [square]: {
        background:
          square === selectedSquare
            ? boardTheme.selectedTarget
            : boardTheme.targetMarker
      }
    }),
    selectedSquare
      ? {
          [selectedSquare]: {
            boxShadow: `inset 0 0 0 4px ${boardTheme.selectedOutline}`
          }
        }
      : {}
  );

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
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
            customBoardStyle={{
              borderRadius: "22px",
              boxShadow: boardTheme.boardShadow
            }}
            customDarkSquareStyle={{ backgroundColor: boardTheme.darkSquare }}
            customLightSquareStyle={{ backgroundColor: boardTheme.lightSquare }}
            customSquareStyles={customSquareStyles}
          />
        )}
      </div>
    </section>
  );
}

export default BoardPanel;
