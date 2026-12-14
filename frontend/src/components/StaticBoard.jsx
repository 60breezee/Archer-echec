import { useEffect, useMemo, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import { buildCustomPieces } from "../utils/pieces";

const CUSTOM_PIECES = buildCustomPieces();

// Largeur utile (sans le padding) : évite que le plateau déborde de son cadre.
function contentWidth(element) {
  const style = window.getComputedStyle(element);
  return element.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0);
}

// Échiquier décoratif, non jouable : sert d'illustration sur l'accueil.
function StaticBoard({ fen, theme, orientation = "white", id = "static-board" }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) {
      return undefined;
    }

    const update = () => setWidth(Math.max(200, Math.floor(contentWidth(ref.current))));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Veinage continu du bois, comme sur l'échiquier de jeu.
  const squareStyles = useMemo(() => {
    if (!theme.grain || !width) {
      return undefined;
    }

    const size = width / 8;
    const styles = {};

    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const col = orientation === "white" ? file : 7 - file;
        const row = orientation === "white" ? rank : 7 - rank;
        styles["abcdefgh"[file] + (8 - rank)] = {
          background: `${theme.grain} ${-col * size}px ${-row * size}px / ${width}px ${width}px`
        };
      }
    }

    return styles;
  }, [theme, width, orientation]);

  return (
    <div ref={ref} className="static-board" aria-hidden="true">
      {width > 0 && (
        <Chessboard
          id={id}
          boardWidth={width}
          position={fen}
          boardOrientation={orientation}
          arePiecesDraggable={false}
          animationDuration={0}
          customPieces={CUSTOM_PIECES}
          customBoardStyle={{ borderRadius: theme.radius, boxShadow: theme.boardShadow }}
          customDarkSquareStyle={{ backgroundColor: theme.darkSquare }}
          customLightSquareStyle={{ backgroundColor: theme.lightSquare }}
          customSquareStyles={squareStyles}
          customNotationStyle={theme.notation}
        />
      )}
    </div>
  );
}

export default StaticBoard;
