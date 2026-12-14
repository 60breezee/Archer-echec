import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Chess } from "chess.js";
import BoardPanel from "../components/BoardPanel";
import MoveHistory from "../components/MoveHistory";
import ChatPanel from "../components/ChatPanel";
import PlayerBanner from "../components/PlayerBanner";
import PromotionPicker from "../components/PromotionPicker";
import { useAuth } from "../hooks/useAuth";
import { getGame, playMove, requestAiMove, resignGame } from "../services/game.service";
import { getSocket } from "../services/socket.service";
import { BOARD_THEMES, GAME_MODES } from "../utils/constants";
import { formatMode, formatResult, formatTermination } from "../utils/format";
import { findKingSquare } from "../utils/board";

const idOf = (player) => (player ? String(player._id || player.id || player) : null);

function readSavedTheme() {
  try {
    const saved = window.localStorage.getItem("archer_board_theme");
    return BOARD_THEMES.some((theme) => theme.id === saved) ? saved : BOARD_THEMES[0].id;
  } catch {
    return BOARD_THEMES[0].id;
  }
}

function GameScreen() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [selectedSquare, setSelectedSquare] = useState("");
  const [legalTargets, setLegalTargets] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [isCompactLayout, setIsCompactLayout] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 860px)").matches
  );
  const [isHistoryOpen, setIsHistoryOpen] = useState(() => !isCompactLayout);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [connection, setConnection] = useState("connected");
  const [presence, setPresence] = useState({ w: null, b: null });
  const [boardKey, setBoardKey] = useState(0);
  const [boardThemeId, setBoardThemeId] = useState(readSavedTheme);
  const [now, setNow] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  const chatOpenerRef = useRef(null);

  // Met à jour la partie et recale l’horloge locale sur l’heure du serveur.
  const receiveGame = useCallback((nextGame) => {
    if (nextGame?.serverNow) {
      clockOffsetRef.current = new Date(nextGame.serverNow).getTime() - Date.now();
    }
    setGame(nextGame);
    setChatMessages(nextGame?.chat || []);
  }, []);

  const chess = useMemo(() => {
    try {
      return new Chess(game?.currentFen || undefined);
    } catch {
      return new Chess();
    }
  }, [game?.currentFen]);
  const activeColor = chess.turn();

  const myColor = useMemo(() => {
    if (!user || !game) {
      return null;
    }
    if (idOf(game.whitePlayer) === String(user.id)) {
      return "w";
    }
    if (idOf(game.blackPlayer) === String(user.id)) {
      return "b";
    }
    return null;
  }, [game, user]);

  const humanColor = game?.mode === GAME_MODES.AI ? (game.whitePlayer ? "w" : "b") : null;
  const orientationColor = game?.mode === GAME_MODES.ONLINE ? myColor : humanColor;
  const boardOrientation = orientationColor === "b" ? "black" : "white";
  const isOngoing = game?.status === "ongoing";
  const isParticipant = game?.mode === GAME_MODES.ONLINE ? Boolean(myColor) : true;

  const boardTheme = useMemo(
    () => BOARD_THEMES.find((theme) => theme.id === boardThemeId) || BOARD_THEMES[0],
    [boardThemeId]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem("archer_board_theme", boardThemeId);
    } catch {
      // Stockage indisponible : le thème reste valable pour la session.
    }
  }, [boardThemeId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 860px)");
    const updateLayout = (query) => {
      setIsCompactLayout(query.matches);
      setIsHistoryOpen(!query.matches);
      if (!query.matches) {
        setIsChatOpen(false);
      }
    };
    mediaQuery.addEventListener("change", updateLayout);
    return () => mediaQuery.removeEventListener("change", updateLayout);
  }, []);

  // Chargement initial (et à chaque changement d’URL).
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    setGame(null);

    getGame(gameId)
      .then((response) => {
        if (!cancelled) {
          receiveGame(response.game);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setLoadError(requestError.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gameId, receiveGame]);

  // Temps réel : rejoindre la salle, et la rejoindre à nouveau après chaque reconnexion.
  const gameMode = game?.mode;
  useEffect(() => {
    if (gameMode !== GAME_MODES.ONLINE) {
      return undefined;
    }

    const socket = getSocket();

    if (!socket) {
      setError("Connecte-toi pour suivre une partie en ligne.");
      return undefined;
    }

    const join = () => {
      setConnection("connected");
      socket.emit("game:join", { gameId });
    };
    const handleDisconnect = () => setConnection("reconnecting");
    const handleConnectError = () => setConnection("reconnecting");
    const handleState = ({ game: nextGame }) => {
      if (String(nextGame?.id) === String(gameId)) {
        receiveGame(nextGame);
        setError("");
      }
    };
    const handleChat = (message) => setChatMessages((current) => [...current, message]);
    const handleError = ({ message }) => {
      setError(message);
      setBoardKey((key) => key + 1);
      setSubmitting(false);
    };
    const handlePresence = ({ color, online }) => {
      if (color === "w" || color === "b") {
        setPresence((current) => ({ ...current, [color]: online }));
      }
    };

    if (socket.connected) {
      join();
    }

    socket.on("connect", join);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("game:state", handleState);
    socket.on("game:chat", handleChat);
    socket.on("game:error", handleError);
    socket.on("game:presence", handlePresence);

    return () => {
      socket.emit("game:leave", { gameId });
      socket.off("connect", join);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("game:state", handleState);
      socket.off("game:chat", handleChat);
      socket.off("game:error", handleError);
      socket.off("game:presence", handlePresence);
    };
  }, [gameMode, gameId, receiveGame]);

  // Une seule horloge d’affichage, recalée sur le serveur ; elle s’arrête quand la partie est finie.
  useEffect(() => {
    if (!isOngoing) {
      return undefined;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [isOngoing]);

  const clockSnapshot = useMemo(() => {
    if (!game?.clocks) {
      return { whiteRemainingMs: 0, blackRemainingMs: 0 };
    }
    const { whiteRemainingMs, blackRemainingMs, activeColor: clockColor, lastTickAt } = game.clocks;
    if (!isOngoing) {
      return { whiteRemainingMs, blackRemainingMs };
    }
    const elapsed = Math.max(0, now + clockOffsetRef.current - new Date(lastTickAt).getTime());
    return clockColor === "w"
      ? { whiteRemainingMs: Math.max(0, whiteRemainingMs - elapsed), blackRemainingMs }
      : { whiteRemainingMs, blackRemainingMs: Math.max(0, blackRemainingMs - elapsed) };
  }, [game?.clocks, isOngoing, now]);

  // En ligne, quand une pendule atteint zéro, on demande l’état au serveur (qui arbitre).
  const flagFallen = isOngoing && (clockSnapshot.whiteRemainingMs <= 0 || clockSnapshot.blackRemainingMs <= 0);
  useEffect(() => {
    if (!flagFallen || !game) {
      return undefined;
    }
    const timeout = window.setTimeout(() => {
      getGame(game.id)
        .then((response) => receiveGame(response.game))
        .catch(() => {});
    }, 400);
    return () => window.clearTimeout(timeout);
  }, [flagFallen, game, receiveGame]);

  // Coup de l’IA. Le drapeau "busy" est remis à zéro au démontage : avec React.StrictMode
  // (double exécution des effets en dev), l’ancien code bloquait l’IA définitivement.
  const isEngineTurn = game?.mode === GAME_MODES.AI && isOngoing && humanColor && activeColor !== humanColor;
  const currentFen = game?.currentFen;
  const currentGameId = game?.id;
  useEffect(() => {
    if (!isEngineTurn) {
      return undefined;
    }

    let cancelled = false;
    setAiThinking(true);
    const timeout = window.setTimeout(async () => {
      try {
        const response = await requestAiMove(currentGameId);
        if (!cancelled) {
          receiveGame(response.game);
        }
      } catch (moveError) {
        if (!cancelled) {
          setError(moveError.message);
        }
      } finally {
        if (!cancelled) {
          setAiThinking(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [isEngineTurn, currentFen, currentGameId, receiveGame]);

  useEffect(() => {
    if (!error) {
      return undefined;
    }
    const timeout = window.setTimeout(() => setError(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [error]);

  // Échap ferme le tiroir de chat et rend le focus au bouton qui l’a ouvert.
  useEffect(() => {
    if (!isChatOpen) {
      return undefined;
    }
    const opener = chatOpenerRef.current;
    const onKey = (event) => {
      if (event.key === "Escape") {
        setIsChatOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [isChatOpen]);

  useEffect(() => {
    if (!isOngoing) {
      setConfirmResign(false);
    }
  }, [isOngoing]);

  function clearSelection() {
    setSelectedSquare("");
    setLegalTargets([]);
  }

  function colorAllowedToMove() {
    if (!game || !isOngoing || submitting) {
      return null;
    }
    if (game.mode === GAME_MODES.LOCAL) {
      return activeColor;
    }
    if (game.mode === GAME_MODES.AI) {
      return humanColor === activeColor ? activeColor : null;
    }
    return myColor === activeColor ? activeColor : null;
  }

  function canInteractWithSquare(square) {
    const piece = chess.get(square);
    const allowed = colorAllowedToMove();
    return Boolean(piece && allowed && piece.color === allowed);
  }

  function openMovesForSquare(square) {
    if (!canInteractWithSquare(square)) {
      clearSelection();
      return;
    }
    const moves = chess.moves({ square, verbose: true });
    setSelectedSquare(square);
    setLegalTargets(moves.map((move) => move.to));
  }

  function requiresPromotion(from, to) {
    const piece = chess.get(from);
    if (!piece || piece.type !== "p") {
      return false;
    }
    return (piece.color === "w" && to.endsWith("8")) || (piece.color === "b" && to.endsWith("1"));
  }

  function isLegalMove(from, to) {
    return chess.moves({ square: from, verbose: true }).some((move) => move.to === to);
  }

  async function submitMove(move) {
    if (!game) {
      return;
    }
    clearSelection();

    if (game.mode === GAME_MODES.ONLINE) {
      const socket = getSocket();
      if (!socket?.connected) {
        setError("Connexion perdue : reconnexion en cours, rejoue ton coup dans un instant.");
        setBoardKey((key) => key + 1);
        return;
      }
      socket.emit("game:move", { gameId: game.id, move });
      return;
    }

    setSubmitting(true);
    try {
      const response = await playMove(game.id, move);
      receiveGame(response.game);
    } catch (moveError) {
      setError(moveError.message);
      setBoardKey((key) => key + 1);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSquareClick(square) {
    if (selectedSquare && legalTargets.includes(square)) {
      if (requiresPromotion(selectedSquare, square)) {
        setPendingPromotion({ from: selectedSquare, to: square });
        return;
      }
      submitMove({ from: selectedSquare, to: square });
      return;
    }
    openMovesForSquare(square);
  }

  function handlePieceDrop(sourceSquare, targetSquare) {
    if (!targetSquare || !canInteractWithSquare(sourceSquare) || !isLegalMove(sourceSquare, targetSquare)) {
      return false;
    }
    if (requiresPromotion(sourceSquare, targetSquare)) {
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return false;
    }
    submitMove({ from: sourceSquare, to: targetSquare });
    return true;
  }

  function isDraggablePiece({ piece }) {
    const allowed = colorAllowedToMove();
    return Boolean(allowed && piece?.[0] === allowed);
  }

  function handlePromotion(piece) {
    if (!pendingPromotion) {
      return;
    }
    submitMove({ ...pendingPromotion, promotion: piece });
    setPendingPromotion(null);
  }

  function handlePromotionClose() {
    setPendingPromotion(null);
    clearSelection();
  }

  async function handleResign() {
    if (!game || !isOngoing) {
      return;
    }
    if (!confirmResign) {
      setConfirmResign(true);
      return;
    }
    setConfirmResign(false);

    if (game.mode === GAME_MODES.ONLINE) {
      getSocket()?.emit("game:resign", { gameId: game.id });
      return;
    }

    try {
      const response = await resignGame(game.id);
      receiveGame(response.game);
    } catch (resignError) {
      setError(resignError.message);
    }
  }

  function handleSendChat(message) {
    const socket = getSocket();
    if (!socket?.connected) {
      setError("Connexion perdue : message non envoyé.");
      return;
    }
    socket.emit("game:chat", { gameId: game.id, message });
  }

  if (loading) {
    return (
      <section className="panel" aria-busy="true">
        Chargement de la partie…
      </section>
    );
  }

  if (!game) {
    return (
      <section className="panel">
        <p className="form-error" role="alert">
          {loadError || "Partie introuvable."}
        </p>
        <Link to="/play" className="button button--primary">
          Nouvelle partie
        </Link>
      </section>
    );
  }

  const lastPlayed = game.moves?.length ? game.moves[game.moves.length - 1] : null;
  const checkSquare = chess.inCheck() ? findKingSquare(chess, activeColor) : "";
  const engineLabel = "Stockfish · niveau " + game.aiLevel;
  const subtitleFor = (color) => {
    if (game.mode === GAME_MODES.AI) {
      return color === humanColor ? "Toi" : engineLabel;
    }
    if (game.mode === GAME_MODES.ONLINE) {
      return myColor === color ? "Toi" : "Adversaire";
    }
    return "Joueur local";
  };
  const presenceFor = (color) => (game.mode === GAME_MODES.ONLINE && isOngoing ? presence[color] : null);
  const canResign = isOngoing && (game.mode !== GAME_MODES.ONLINE || Boolean(myColor));
  const resignLabel =
    game.mode === GAME_MODES.LOCAL
      ? confirmResign
        ? "Confirmer l’abandon des " + (activeColor === "w" ? "blancs" : "noirs")
        : "Abandon (" + (activeColor === "w" ? "blancs" : "noirs") + ")"
      : confirmResign
        ? "Confirmer l’abandon"
        : "Abandonner";

  const topColor = boardOrientation === "white" ? "b" : "w";
  const bottomColor = topColor === "w" ? "b" : "w";
  const banner = (color) => (
    <PlayerBanner
      label={color === "w" ? "Blancs" : "Noirs"}
      player={color === "w" ? game.whitePlayer : game.blackPlayer}
      active={isOngoing && activeColor === color}
      timeLeft={color === "w" ? clockSnapshot.whiteRemainingMs : clockSnapshot.blackRemainingMs}
      fallbackSubtitle={subtitleFor(color)}
      presence={presenceFor(color)}
    />
  );

  let statusCopy = game.result?.winner ? formatTermination(game.result) : "La partie suit son cours.";
  if (isOngoing && aiThinking) {
    statusCopy = "L’IA réfléchit…";
  } else if (isOngoing && game.mode === GAME_MODES.ONLINE && myColor) {
    statusCopy = activeColor === myColor ? "À toi de jouer." : "Au tour de l’adversaire.";
  }

  return (
    <div className={"game-layout " + (isCompactLayout ? "game-layout--compact" : "")}>
      <div className="game-main">
        {connection !== "connected" && game.mode === GAME_MODES.ONLINE && (
          <p className="connection-banner" role="status">
            Connexion perdue — reconnexion en cours… La pendule continue côté serveur.
          </p>
        )}

        {banner(topColor)}

        <BoardPanel
          key={boardKey}
          position={game.currentFen}
          boardOrientation={boardOrientation}
          boardTheme={boardTheme}
          onPieceDrop={handlePieceDrop}
          onSquareClick={handleSquareClick}
          isDraggablePiece={isDraggablePiece}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          lastMove={lastPlayed}
          checkSquare={checkSquare}
        />

        {isCompactLayout && (
          <div className="mobile-game-actions">
            <button
              type="button"
              className="button button--secondary mobile-game-actions__button"
              aria-expanded={isHistoryOpen}
              onClick={() => setIsHistoryOpen((current) => !current)}
            >
              {isHistoryOpen ? "Masquer les coups" : "Voir les coups"}
            </button>

            {game.mode === GAME_MODES.ONLINE && (
              <button
                type="button"
                ref={chatOpenerRef}
                className="button button--secondary mobile-game-actions__button"
                onClick={() => setIsChatOpen(true)}
              >
                Chat{chatMessages.length ? " (" + chatMessages.length + ")" : ""}
              </button>
            )}
          </div>
        )}

        {banner(bottomColor)}
      </div>

      <aside className="game-sidebar">
        <section className="panel game-status-panel">
          <div className="panel__header">
            <p className="eyebrow">Partie</p>
            <strong>
              {formatMode(game.mode)}
            </strong>
          </div>
          <h2 className="game-status-panel__title" aria-live="polite">
            {formatResult(game.result)}
          </h2>
          <p className="muted game-status-panel__copy" aria-live="polite">
            {statusCopy}
          </p>

          <div className="game-status-grid">
            <article>
              <span>Tour</span>
              <strong>{activeColor === "w" ? "Blancs" : "Noirs"}</strong>
            </article>
            <article>
              <span>Coups</span>
              <strong>{game.moves?.length || 0}</strong>
            </article>
            <article>
              <span>Score</span>
              <strong>{game.result?.score || "*"}</strong>
            </article>
          </div>

          <div className="board-theme-picker">
            <div className="board-theme-picker__header">
              <span>Style d’échiquier</span>
              <strong>{boardTheme.label}</strong>
            </div>

            <div className="board-theme-options" role="radiogroup" aria-label="Style d’échiquier">
              {BOARD_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={theme.id === boardThemeId}
                  className={"board-theme-option " + (theme.id === boardThemeId ? "is-active" : "")}
                  onClick={() => setBoardThemeId(theme.id)}
                >
                  <span
                    className="board-theme-option__preview"
                    style={{
                      "--board-theme-light": theme.lightSquare,
                      "--board-theme-dark": theme.darkSquare
                    }}
                  />
                  <span>{theme.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="inline-actions game-status-panel__actions">
            {game.status === "completed" ? (
              <>
                <button type="button" className="button button--primary" onClick={() => navigate("/result/" + game.id)}>
                  Voir le résultat
                </button>
                <button type="button" className="button button--secondary" onClick={() => navigate("/play")}>
                  Nouvelle partie
                </button>
              </>
            ) : (
              <>
                {canResign && (
                  <button
                    type="button"
                    className={"button " + (confirmResign ? "button--danger" : "button--secondary")}
                    onClick={handleResign}
                  >
                    {resignLabel}
                  </button>
                )}
                {confirmResign && (
                  <button type="button" className="button button--ghost" onClick={() => setConfirmResign(false)}>
                    Annuler
                  </button>
                )}
              </>
            )}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>

        <MoveHistory
          moves={game.moves || []}
          collapsible={isCompactLayout}
          isOpen={isHistoryOpen}
          onToggle={() => setIsHistoryOpen((current) => !current)}
        />

        {!isCompactLayout && game.mode === GAME_MODES.ONLINE && (
          <ChatPanel messages={chatMessages} disabled={!isParticipant} onSend={handleSendChat} />
        )}
      </aside>

      {isCompactLayout && game.mode === GAME_MODES.ONLINE && isChatOpen && (
        <div className="chat-drawer-backdrop" onClick={() => setIsChatOpen(false)}>
          <div
            className="chat-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Chat de la partie"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="chat-drawer__header">
              <div>
                <p className="eyebrow">Chat</p>
                <strong>Conversation de partie</strong>
              </div>
              <button type="button" className="button button--ghost" onClick={() => setIsChatOpen(false)}>
                Fermer
              </button>
            </div>

            <ChatPanel
              messages={chatMessages}
              disabled={!isParticipant}
              onSend={handleSendChat}
              title="Direct"
              autoFocus
            />
          </div>
        </div>
      )}

      <PromotionPicker
        open={Boolean(pendingPromotion)}
        color={activeColor}
        onSelect={handlePromotion}
        onClose={handlePromotionClose}
      />
    </div>
  );
}

export default GameScreen;
