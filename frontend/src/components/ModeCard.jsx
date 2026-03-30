import { motion } from "framer-motion";

function ModeCard({ title, subtitle, accent, onClick }) {
  return (
    <motion.button
      type="button"
      className="mode-card"
      onClick={onClick}
      whileHover={{ y: -6 }}
      transition={{ type: "spring", stiffness: 250, damping: 18 }}
    >
      <span className="mode-card__accent" style={{ background: accent }} />
      <h3>{title}</h3>
      <p>{subtitle}</p>
    </motion.button>
  );
}

export default ModeCard;
