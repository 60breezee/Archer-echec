import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getGame } from "../services/game.service";
import { formatMode, formatResult, formatTermination } from "../utils/format";

function ResultScreen() {
  const { gameId } = useParams();
  const [game, setGame] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getGame(gameId)
      .then((response) => !cancelled && setGame(response.game))
      .catch((loadError) => !cancelled && setError(loadError.message));
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  if (error) {
    return (
      <section className="panel">
        <p className="form-error" role="alert">
          {error}
        </p>
        <Link to="/play" className="button button--primary">
          Nouvelle partie
        </Link>
      </section>
    );
  }

  if (!game) {
    return (
      <section className="panel" aria-busy="true">
        Chargement du résultat…
      </section>
    );
  }

  const result = game.result || {};
  const ongoing = game.status === "ongoing";

  return (
    <section className="panel result-panel">
      <p className="eyebrow">Résultat de partie</p>
      <h1>{ongoing ? "Partie en cours" : formatResult(result)}</h1>
      <p className="muted">{ongoing ? "Cette partie n’est pas terminée." : formatTermination(result) || "Résumé indisponible."}</p>

      <div className="result-grid">
        <article>
          <span>Mode</span>
          <strong>{formatMode(game.mode)}</strong>
        </article>
        <article>
          <span>Score</span>
          <strong>{result.score || "*"}</strong>
        </article>
        <article>
          <span>Coups joués</span>
          <strong>{game.moves?.length || 0}</strong>
        </article>
      </div>

      <div className="result-actions">
        <Link to={"/game/" + game.id} className="button button--secondary">
          {ongoing ? "Reprendre la partie" : "Revoir la partie"}
        </Link>
        <Link to="/play" className="button button--primary">
          Nouvelle partie
        </Link>
      </div>
    </section>
  );
}

export default ResultScreen;
