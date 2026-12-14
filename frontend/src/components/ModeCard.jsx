import { motion } from "framer-motion";
import { PIECE_URLS } from "../utils/pieces";

function ModeCard({ title, subtitle, pieces = [], active = false, onClick }) {
  return (
    <motion.button
      type="button"
      className={`mode-card ${active ? "is-active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
      animate={{ y: active ? 4 : 0 }}
      whileHover={{ y: active ? 4 : -3 }}
      whileTap={{ y: 5 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
    >
      <span className="mode-card__pieces" aria-hidden="true">
        {pieces.map((piece) => (
          <img key={piece} src={PIECE_URLS[piece]} alt="" draggable={false} />
        ))}
      </span>
      <span className="mode-card__text">
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </span>
    </motion.button>
  );
}

export default ModeCard;
