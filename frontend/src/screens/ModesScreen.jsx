import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ModeCard from "../components/ModeCard";
import { MODE_CARDS, GAME_MODES } from "../utils/constants";
import { createGame } from "../services/game.service";
import { getSocket } from "../services/socket.service";
import { useAuth } from "../hooks/useAuth";

const TIME_PRESETS = [
  { label: "3 + 2", initialMinutes: 3, incrementSeconds: 2 },
  { label: "5 + 0", initialMinutes: 5, incrementSeconds: 0 },
  { label: "10 + 0", initialMinutes: 10, incrementSeconds: 0 },
  { label: "15 + 10", initialMinutes: 15, incrementSeconds: 10 }
];

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
};

function ModesScreen() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [selectedMode, setSelectedMode] = useState(GAME_MODES.LOCAL);
  const [initialMinutes, setInitialMinutes] = useState(10);
  const [incrementSeconds, setIncrementSeconds] = useState(0);
  const [aiLevel, setAiLevel] = useState(8);
  const [aiColor, setAiColor] = useState("white");
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const listenersRef = useRef(null);

  const selectedCard = useMemo(() => MODE_CARDS.find((card) => card.id === selectedMode), [selectedMode]);
  const needsAccount = selectedMode !== GAME_MODES.LOCAL && !isAuthenticated;

  function detachMatchmaking() {
    listenersRef.current?.();
    listenersRef.current = null;
  }

  // Quitter l’écran pendant la recherche = sortir de la file (sinon partie fantôme).
  useEffect(
    () => () => {
      if (listenersRef.current) {
        getSocket()?.emit("matchmaking:leave");
      }
      detachMatchmaking();
    },
    []
  );

  function startSearch() {
    const socket = getSocket();
    if (!socket) {
      setError("Connecte-toi pour jouer en ligne.");
      return;
    }

    detachMatchmaking();
    setSearching(true);

    const emitJoin = () =>
      socket.emit("matchmaking:join", { initialMinutes, incrementSeconds, rated: true });

    const onMatched = ({ game }) => {
      detachMatchmaking();
      setSearching(false);
      navigate("/game/" + game.id);
    };
    const onError = ({ message }) => {
      detachMatchmaking();
      setSearching(false);
      setError(message || "La recherche a échoué.");
    };
    const onConnectError = () => {
      setError("Serveur temps réel injoignable, nouvelle tentative…");
    };
    // Après une coupure, la file serveur a été vidée : on se réinscrit.
    const onReconnect = () => {
      setError("");
      emitJoin();
    };

    socket.on("matchmaking:matched", onMatched);
    socket.on("matchmaking:error", onError);
    socket.on("connect_error", onConnectError);
    socket.on("connect", onReconnect);

    listenersRef.current = () => {
      socket.off("matchmaking:matched", onMatched);
      socket.off("matchmaking:error", onError);
      socket.off("connect_error", onConnectError);
      socket.off("connect", onReconnect);
    };

    if (socket.connected) {
      emitJoin();
    }
  }

  function cancelSearch() {
    getSocket()?.emit("matchmaking:leave");
    detachMatchmaking();
    setSearching(false);
  }

  async function startGame() {
    setError("");

    if (needsAccount) {
      setError("La connexion est requise pour l’IA et le mode en ligne.");
      return;
    }

    if (selectedMode === GAME_MODES.ONLINE) {
      startSearch();
      return;
    }

    setStarting(true);
    try {
      const response = await createGame({
        mode: selectedMode,
        aiLevel,
        colorPreference: aiColor,
        timeControl: { initialMinutes, incrementSeconds }
      });
      navigate("/game/" + response.game.id);
    } catch (requestError) {
      setError(requestError.message);
      setStarting(false);
    }
  }

  return (
    <div className="play-layout">
      <section className="modes-list" aria-label="Modes de jeu">
        {MODE_CARDS.map((card) => (
          <ModeCard
            key={card.id}
            {...card}
            active={card.id === selectedMode}
            onClick={() => {
              if (!searching) {
                setSelectedMode(card.id);
                setError("");
              }
            }}
          />
        ))}
      </section>

      <section className="panel setup-panel">
        <p className="eyebrow">Configuration</p>
        <h2>{selectedCard?.title}</h2>
        <p className="muted">{selectedCard?.subtitle}</p>

        <div className="time-presets" role="group" aria-label="Cadences rapides">
          {TIME_PRESETS.map((preset) => {
            const active = preset.initialMinutes === initialMinutes && preset.incrementSeconds === incrementSeconds;
            return (
              <button
                key={preset.label}
                type="button"
                className={"time-preset " + (active ? "is-active" : "")}
                aria-pressed={active}
                disabled={searching}
                onClick={() => {
                  setInitialMinutes(preset.initialMinutes);
                  setIncrementSeconds(preset.incrementSeconds);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="settings-grid">
          <label>
            <span>Temps initial (minutes)</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="60"
              value={initialMinutes}
              disabled={searching}
              onChange={(event) => setInitialMinutes(clamp(event.target.value, 1, 60, 10))}
            />
          </label>

          <label>
            <span>Incrément (secondes)</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="60"
              value={incrementSeconds}
              disabled={searching}
              onChange={(event) => setIncrementSeconds(clamp(event.target.value, 0, 60, 0))}
            />
          </label>

          {selectedMode === GAME_MODES.AI && (
            <>
              <label>
                <span>Niveau Stockfish</span>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={aiLevel}
                  aria-valuetext={"Niveau " + aiLevel + " sur 20"}
                  onChange={(event) => setAiLevel(Number(event.target.value))}
                />
                <strong>{aiLevel}/20</strong>
              </label>
              <fieldset className="color-choice">
                <legend>Ta couleur</legend>
                {[
                  ["white", "Blancs"],
                  ["black", "Noirs"],
                  ["random", "Au hasard"]
                ].map(([value, label]) => (
                  <label key={value} className={aiColor === value ? "is-active" : ""}>
                    <input
                      type="radio"
                      name="ai-color"
                      value={value}
                      checked={aiColor === value}
                      onChange={() => setAiColor(value)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </div>

        {needsAccount && (
          <p className="muted">
            Ce mode demande un compte. <Link to="/">Se connecter ou créer un compte</Link>
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {searching ? (
          <div className="inline-actions">
            <p className="searching-copy" role="status" aria-live="polite">
              Recherche d’un adversaire ({initialMinutes} + {incrementSeconds})…
            </p>
            <button type="button" className="button button--secondary" onClick={cancelSearch}>
              Annuler la recherche
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="button button--primary"
            onClick={startGame}
            disabled={starting || needsAccount}
          >
            {starting ? "Création de la partie…" : selectedMode === GAME_MODES.ONLINE ? "Trouver un adversaire" : "Lancer la partie"}
          </button>
        )}
      </section>
    </div>
  );
}

export default ModesScreen;
