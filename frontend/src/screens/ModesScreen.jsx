import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ModeCard from "../components/ModeCard";
import { MODE_CARDS, GAME_MODES } from "../utils/constants";
import { createGame } from "../services/game.service";
import { getSocket } from "../services/socket.service";
import { useAuth } from "../hooks/useAuth";

function ModesScreen() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [selectedMode, setSelectedMode] = useState(GAME_MODES.LOCAL);
  const [initialMinutes, setInitialMinutes] = useState(10);
  const [incrementSeconds, setIncrementSeconds] = useState(0);
  const [aiLevel, setAiLevel] = useState(8);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const selectedCard = useMemo(
    () => MODE_CARDS.find((card) => card.id === selectedMode),
    [selectedMode]
  );

  async function startOfflineGame(mode) {
    setError("");

    if ((mode === GAME_MODES.AI || mode === GAME_MODES.ONLINE) && !isAuthenticated) {
      setError("La connexion est requise pour l’IA et le mode en ligne.");
      return;
    }

    if (mode === GAME_MODES.ONLINE) {
      const token = localStorage.getItem("archer_token");
      const socket = getSocket(token);
      setSearching(true);

      socket.emit("matchmaking:join", {
        initialMinutes,
        incrementSeconds,
        rated: true
      });

      socket.once("matchmaking:matched", ({ game }) => {
        setSearching(false);
        navigate(`/game/${game.id}`);
      });

      socket.once("game:error", ({ message }) => {
        setSearching(false);
        setError(message);
      });

      return;
    }

    try {
      const response = await createGame({
        mode,
        aiLevel,
        colorPreference: "white",
        timeControl: {
          initialMinutes,
          incrementSeconds
        }
      });
      navigate(`/game/${response.game.id}`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="play-layout">
      <section className="modes-list">
        {MODE_CARDS.map((card) => (
          <ModeCard
            key={card.id}
            {...card}
            active={card.id === selectedMode}
            onClick={() => setSelectedMode(card.id)}
          />
        ))}
      </section>

      <section className="panel setup-panel">
        <p className="eyebrow">Configuration</p>
        <h2>{selectedCard?.title}</h2>
        <p className="muted">{selectedCard?.subtitle}</p>

        <div className="settings-grid">
          <label>
            <span>Temps initial (minutes)</span>
            <input
              type="number"
              min="1"
              max="60"
              value={initialMinutes}
              onChange={(event) => setInitialMinutes(Number(event.target.value))}
            />
          </label>

          <label>
            <span>Incrément (secondes)</span>
            <input
              type="number"
              min="0"
              max="60"
              value={incrementSeconds}
              onChange={(event) => setIncrementSeconds(Number(event.target.value))}
            />
          </label>

          {selectedMode === GAME_MODES.AI && (
            <label>
              <span>Niveau Stockfish</span>
              <input
                type="range"
                min="1"
                max="20"
                value={aiLevel}
                onChange={(event) => setAiLevel(Number(event.target.value))}
              />
              <strong>{aiLevel}/20</strong>
            </label>
          )}
        </div>

        {error && <p className="form-error">{error}</p>}

        <button
          type="button"
          className="button button--primary"
          onClick={() => startOfflineGame(selectedMode)}
          disabled={searching}
        >
          {searching ? "Recherche d’adversaire…" : "Lancer la partie"}
        </button>
      </section>
    </div>
  );
}

export default ModesScreen;
