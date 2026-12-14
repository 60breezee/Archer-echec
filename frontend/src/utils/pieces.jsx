// Jeu de pièces : les SVG de src/assets/pieces/ (wK.svg … bP.svg) sont chargés tels quels.
const urls = import.meta.glob("../assets/pieces/*.svg", { eager: true, query: "?url", import: "default" });

export const PIECE_URLS = Object.fromEntries(
  Object.entries(urls).map(([path, url]) => [path.split("/").pop().replace(".svg", ""), url])
);

export function buildCustomPieces() {
  return Object.fromEntries(
    Object.entries(PIECE_URLS).map(([key, url]) => [
      key,
      ({ squareWidth }) => (
        <img
          src={url}
          alt=""
          draggable={false}
          width={squareWidth}
          height={squareWidth}
          style={{ display: "block", width: squareWidth, height: squareWidth, pointerEvents: "none" }}
        />
      )
    ])
  );
}
