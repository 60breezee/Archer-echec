import { Link } from "react-router-dom";
import AuthPanel from "../components/AuthPanel";
import StaticBoard from "../components/StaticBoard";
import { PIECE_URLS } from "../utils/pieces";
import { BOARD_THEMES, MODE_CARDS } from "../utils/constants";
import { useAuth } from "../hooks/useAuth";

// Position de départ après 1. e4 e5 2. Cf3 Cc6 3. Fb5 (partie espagnole), pour l'illustration.
const SHOWCASE_FEN = "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";

function HomeScreen() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="home-grid">
      <header className="home-head">
        <h1>Une table, un échiquier, une partie.</h1>
        <p className="hero__copy">
          Jouez en local, affrontez Stockfish ou défiez un joueur en ligne. Chaque partie
          compte dans votre historique.
        </p>
      </header>

      <div className="home-table">
        <figure className="home-board">
          <div className="home-board__frame">
            <StaticBoard fen={SHOWCASE_FEN} theme={BOARD_THEMES[0]} id="home-board" />
          </div>
        </figure>

        <div className="home-side">
          {isAuthenticated ? (
            <div className="hero__actions">
              <Link to="/play" className="button button--primary">
                Lancer une partie
              </Link>
              <Link to="/profile" className="button button--secondary">
                Voir mon profil
              </Link>
            </div>
          ) : (
            <AuthPanel />
          )}
        </div>
      </div>

      <ul className="mode-tiles" aria-label="Modes de jeu">
        {MODE_CARDS.map((mode) => (
          <li key={mode.id}>
            <Link to="/play">
              <span className="mode-tiles__pieces" aria-hidden="true">
                {mode.pieces.map((piece) => (
                  <img key={piece} src={PIECE_URLS[piece]} alt="" draggable={false} />
                ))}
              </span>
              <strong>{mode.title}</strong>
              <span>{mode.subtitle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default HomeScreen;
