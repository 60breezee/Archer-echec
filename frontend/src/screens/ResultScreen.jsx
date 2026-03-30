import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getGame } from "../services/game.service";
import { formatMode, formatResult } from "../utils/format";

function ResultScreen() {
  const { gameId } = useParams();
  const [game, setGame] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getGame(gameId)
      .then((response) => setGame(response.game))
      .catch((loadError) => setError(loadError.message));
  }, [gameId]);

  if (error) {
    return <section className="panel form-error">{error}</section>;
  }

  if (!game) {
    return <section className="panel">Chargement du résultat...</section>;
  }

  return (
    <section className="panel result-panel">
      <p className="eyebrow">Résultat de partie</p>
      <h1>{formatResult(game.result)}</h1>
      <p className="muted">{game.result.reason || "Résumé indisponible."}</p>

      <div className="result-grid">
        <article>
          <span>Mode</span>
          <strong>{formatMode(game.mode)}</strong>
        </article>
        <article>
          <span>Score</span>
          <strong>{game.result.score}</strong>
        </article>
        <article>
          <span>Coups joués</span>
          <strong>{game.moves.length}</strong>
        </article>
      </div>

      <div className="result-actions">
        <Link to={`/game/${game.id}`} className="button button--secondary">
          Revoir la partie
        </Link>
        <Link to="/play" className="button button--primary">
          Nouvelle partie
        </Link>
      </div>
    </section>
  );
}

export default ResultScreen;
