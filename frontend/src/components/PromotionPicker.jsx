const PROMOTION_OPTIONS = ["q", "r", "b", "n"];
const LABELS = {
  q: "Dame",
  r: "Tour",
  b: "Fou",
  n: "Cavalier"
};

function PromotionPicker({ open, onSelect, onClose }) {
  if (!open) {
    return null;
  }

  return (
    <div className="promotion-overlay">
      <div className="promotion-modal">
        <p className="eyebrow">Promotion</p>
        <h3>Choisis ta pièce</h3>
        <div className="promotion-grid">
          {PROMOTION_OPTIONS.map((piece) => (
            <button key={piece} type="button" className="button button--secondary" onClick={() => onSelect(piece)}>
              {LABELS[piece]}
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
