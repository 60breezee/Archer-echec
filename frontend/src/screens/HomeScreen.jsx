import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import AuthPanel from "../components/AuthPanel";

function HomeScreen() {
  return (
    <div className="page-grid home-grid">
      <section className="hero">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="eyebrow">The Archer Echec</p>
          <h1>Une expérience d’échecs compétitive, moderne et temps réel.</h1>
          <p className="hero__copy">
            Parties locales, affrontements Stockfish, matchmaking en ligne, chat de partie et
            progression ELO dans une interface sombre orientée produit.
          </p>
        </motion.div>

        <div className="hero__actions">
          <Link to="/play" className="button button--primary">
            Lancer une partie
          </Link>
          <Link to="/profile" className="button button--secondary">
            Voir mon profil
          </Link>
        </div>

        <div className="stats-strip">
          <article className="stat-card">
            <strong>3 modes</strong>
            <span>Local, IA et multijoueur</span>
          </article>
          <article className="stat-card">
            <strong>Temps réel</strong>
            <span>Socket.io + synchronisation live</span>
          </article>
          <article className="stat-card">
            <strong>ELO</strong>
            <span>Score mis à jour après chaque match classé</span>
          </article>
        </div>
      </section>

      <AuthPanel />
    </div>
  );
}

export default HomeScreen;
