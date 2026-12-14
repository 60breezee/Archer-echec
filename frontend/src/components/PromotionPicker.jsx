import { useEffect } from "react";
import { PIECE_URLS } from "../utils/pieces";

const PROMOTION_OPTIONS = ["q", "r", "b", "n"];
const LABELS = {
  q: "Dame",
  r: "Tour",
  b: "Fou",
  n: "Cavalier"
};

function PromotionPicker({ open, onSelect, onClose, color = "w" }) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKey = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="promotion-overlay" onClick={onClose}>
      <div
        className="promotion-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promotion-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="promotion-title">Promotion : choisis ta pièce</h3>
        <div className="promotion-grid">
          {PROMOTION_OPTIONS.map((piece) => (
            <button
              key={piece}
              type="button"
              className="promotion-option"
              onClick={() => onSelect(piece)}
              aria-label={LABELS[piece]}
            >
              <img src={PIECE_URLS[`${color}${piece.toUpperCase()}`]} alt="" draggable={false} />
              <span>{LABELS[piece]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Annuler
        </button>
      </div>
    </div>
  );
}

export default PromotionPicker;
