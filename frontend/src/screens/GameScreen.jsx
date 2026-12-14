import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
import { formatMode, formatResult } from "../utils/format";
import { findKingSquare } from "../utils/board";

function GameScreen() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSquare, setSelectedSquare] = useState("");
  const [legalTargets, setLegalTargets] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [isCompactLayout, setIsCompactLayout] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [boardThemeId, setBoardThemeId] = useState(() => {
    const savedTheme =
      typeof window !== "undefined" ? window.localStorage.getItem("archer_board_theme") : null;
    return BOARD_THEMES.some((theme) => theme.id === savedTheme) ? savedTheme : BOARD_THEMES[0].id;
  });
  const [clockSnapshot, setClockSnapshot] = useState({
    whiteRemainingMs: 0,
    blackRemainingMs: 0
  });
  const aiBusyRef = useRef(false);

  const chess = useMemo(() => new Chess(game?.currentFen || undefined), [game?.currentFen]);
  const activeColor = chess.turn();

  const playerColor = useMemo(() => {
    if (!user || !game) {
      return "white";
    }

    if (game.whitePlayer?.id === user.id || game.whitePlayer?._id === user.id) {
      return "white";
    }

    if (game.blackPlayer?.id === user.id || game.blackPlayer?._id === user.id) {
      return "black";
    }

    return "white";
  }, [game, user]);

  const boardOrientation = playerColor === "black" ? "black" : "white";
  const boardTheme = useMemo(
    () => BOARD_THEMES.find((theme) => theme.id === boardThemeId) || BOARD_THEMES[0],
    [boardThemeId]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("archer_board_theme", boardThemeId);
    }
  }, [boardThemeId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 860px)");

    const updateLayout = (query) => {
      const compact = query.matches;
      setIsCompactLayout(compact);
      setIsHistoryOpen(!compact);

      if (!compact) {
        setIsChatOpen(false);
      }
    };

    updateLayout(mediaQuery);
    mediaQuery.addEventListener("change", updateLayout);

    return () => {
      mediaQuery.removeEventListener("change", updateLayout);
    };
  }, []);

  useEffect(() => {
    async function loadGame() {
      try {
        const response = await getGame(gameId);
        setGame(response.game);
        setChatMessages(response.game.chat || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }

    loadGame();
  }, [gameId]);

  useEffect(() => {
    if (!game || game.mode !== GAME_MODES.ONLINE) {
      return undefined;
    }

    const token = localStorage.getItem("archer_token");
    const socket = getSocket(token);

    if (!socket) {
      setError("Connexion requise pour suivre une partie en ligne.");
      return undefined;
    }

    socket.emit("game:join", { gameId });

    const handleState = ({ game: nextGame }) => {
      setGame(nextGame);
      setChatMessages(nextGame.chat || []);
    };

    const handleChat = (message) => {
      setChatMessages((current) => [...current, message]);
    };

    const handleError = ({ message }) => {
      setError(message);
    };

    socket.on("game:state", handleState);
    socket.on("game:chat", handleChat);
    socket.on("game:error", handleError);

    return () => {
      socket.off("game:state", handleState);
      socket.off("game:chat", handleChat);
      socket.off("game:error", handleError);
    };
  }, [game?.mode, gameId]);

  useEffect(() => {
    if (!game?.clocks) {
      return undefined;
    }

    const updateClocks = () => {
      const whiteRemainingMs = game.clocks.whiteRemainingMs;
      const blackRemainingMs = game.clocks.blackRemainingMs;

      if (game.status !== "ongoing") {
        setClockSnapshot({ whiteRemainingMs, blackRemainingMs });
        return;
      }

      const now = Date.now();
      const lastTick = new Date(game.clocks.lastTickAt).getTime();
      const elapsed = Math.max(0, now - lastTick);

      if (game.clocks.activeColor === "w") {
        setClockSnapshot({
          whiteRemainingMs: Math.max(0, whiteRemainingMs - elapsed),
          blackRemainingMs
        });
      } else {
        setClockSnapshot({
          whiteRemainingMs,
          blackRemainingMs: Math.max(0, blackRemainingMs - elapsed)
        });
      }
    };

    updateClocks();
    const timer = window.setInterval(updateClocks, 250);
    return () => window.clearInterval(timer);
  }, [game]);

  useEffect(() => {
    if (!game || game.mode !== GAME_MODES.AI || game.status !== "ongoing") {
      return;
    }

    const isEngineTurn =
      (activeColor === "w" && !game.whitePlayer) || (activeColor === "b" && !game.blackPlayer);

    if (!isEngineTurn || aiBusyRef.current) {
      return;
    }

    aiBusyRef.current = true;
    const timeout = window.setTimeout(async () => {
      try {
        const response = await requestAiMove(game.id);
        setGame(response.game);
      } catch (moveError) {
        setError(moveError.message);
      } finally {
        aiBusyRef.current = false;
      }
    }, 450);

    return () => window.clearTimeout(timeout);
  }, [activeColor, game]);

  function clearSelection() {
    setSelectedSquare("");
    setLegalTargets([]);
  }

  function canInteractWithSquare(square) {
    if (!game) {
      return false;
    }

    const piece = chess.get(square);

    if (!piece) {
      return false;
    }

    if (game.mode === GAME_MODES.LOCAL) {
      return piece.color === activeColor;
    }

    if (game.mode === GAME_MODES.AI) {
      const humanColor = game.whitePlayer ? "w" : "b";
      return piece.color === humanColor && humanColor === activeColor;
    }

    const currentUserColor = playerColor === "white" ? "w" : "b";
    return piece.color === currentUserColor && currentUserColor === activeColor;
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

  async function submitMove(move) {
    if (!game) {
      return;
    }

    try {
      if (game.mode === GAME_MODES.ONLINE) {
        const token = localStorage.getItem("archer_token");
        const socket = getSocket(token);
        socket.emit("game:move", { gameId: game.id, move });
      } else {
        const response = await playMove(game.id, move);
        setGame(response.game);
      }
      clearSelection();
    } catch (moveError) {
      setError(moveError.message);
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
    if (!targetSquare) {
      return false;
    }

    if (requiresPromotion(sourceSquare, targetSquare)) {
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return false;
    }

    submitMove({ from: sourceSquare, to: targetSquare });
    return true;
  }

  function handlePromotion(piece) {
    if (!pendingPromotion) {
      return;
    }

    submitMove({
      from: pendingPromotion.from,
      to: pendingPromotion.to,
      promotion: piece
    });
    setPendingPromotion(null);
  }

  function handlePromotionClose() {
    setPendingPromotion(null);
    clearSelection();
  }

  async function handleResign() {
    if (!game || game.mode === GAME_MODES.LOCAL) {
      return;
    }

    try {
      if (game.mode === GAME_MODES.ONLINE) {
        const token = localStorage.getItem("archer_token");
        const socket = getSocket(token);
        socket.emit("game:resign", { gameId: game.id });
      } else {
        const response = await resignGame(game.id);
        setGame(response.game);
      }
    } catch (resignError) {
      setError(resignError.message);
    }
  }

  function handleSendChat(message) {
    const token = localStorage.getItem("archer_token");
    const socket = getSocket(token);
    socket.emit("game:chat", {
      gameId: game.id,
      message
    });
  }

  if (loading) {
    return <section className="panel">Chargement de la partie…</section>;
  }

  if (!game) {
    return <section className="panel form-error">{error || "Partie introuvable."}</section>;
  }

  const lastPlayed = game.moves?.length ? game.moves[game.moves.length - 1] : null;
  const checkSquare = chess.inCheck() ? findKingSquare(chess, activeColor) : "";
  const engineLabel = game.mode === GAME_MODES.AI ? `Stockfish · niveau ${game.aiLevel}` : "Joueur local";

  return (
    <div className={`game-layout ${isCompactLayout ? "game-layout--compact" : ""}`}>
      <div className="game-main">
        <PlayerBanner
          label="Noirs"
          player={game.blackPlayer}
          active={activeColor === "b"}
          timeLeft={clockSnapshot.blackRemainingMs}
          fallbackSubtitle={engineLabel}
        />

        <BoardPanel
          position={game.currentFen}
          boardOrientation={boardOrientation}
          boardTheme={boardTheme}
          onPieceDrop={handlePieceDrop}
          onSquareClick={handleSquareClick}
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
              onClick={() => setIsHistoryOpen((current) => !current)}
            >
              {isHistoryOpen ? "Masquer les coups" : "Voir les coups"}
            </button>

            {game.mode === GAME_MODES.ONLINE && (
              <button
                type="button"
                className="button button--secondary mobile-game-actions__button"
                onClick={() => setIsChatOpen(true)}
              >
                Ouvrir le chat
              </button>
            )}
          </div>
        )}

        <PlayerBanner
          label="Blancs"
          player={game.whitePlayer}
          active={activeColor === "w"}
          timeLeft={clockSnapshot.whiteRemainingMs}
          fallbackSubtitle={engineLabel}
        />
      </div>

      <aside className="game-sidebar">
        <section className="panel game-status-panel">
          <div className="panel__header">
            <p className="eyebrow">Partie</p>
            <strong>{formatMode(game.mode)}</strong>
          </div>
          <h2 className="game-status-panel__title">{formatResult(game.result)}</h2>
          <p className="muted game-status-panel__copy">
            {game.result?.reason || "La partie suit son cours."}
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

            <div className="board-theme-options">
              {BOARD_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`board-theme-option ${theme.id === boardThemeId ? "is-active" : ""}`}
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
              <button type="button" className="button button--primary" onClick={() => navigate(`/result/${game.id}`)}>
                Voir le résultat
              </button>
            ) : game.mode !== GAME_MODES.LOCAL ? (
              <button type="button" className="button button--secondary" onClick={handleResign}>
                Abandonner
              </button>
            ) : (
              <button type="button" className="button button--secondary" onClick={() => navigate("/play")}>
                Nouvelle partie
              </button>
            )}
          </div>
          {error && <p className="form-error">{error}</p>}
        </section>

        <MoveHistory
          moves={game.moves || []}
          collapsible={isCompactLayout}
          isOpen={isHistoryOpen}
          onToggle={() => setIsHistoryOpen((current) => !current)}
        />

        {!isCompactLayout && game.mode === GAME_MODES.ONLINE && (
          <ChatPanel messages={chatMessages} disabled={!user} onSend={handleSendChat} />
        )}
      </aside>

      {isCompactLayout && game.mode === GAME_MODES.ONLINE && isChatOpen && (
        <div className="chat-drawer-backdrop" onClick={() => setIsChatOpen(false)}>
          <div className="chat-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="chat-drawer__header">
              <div>
                <p className="eyebrow">Chat</p>
                <strong>Conversation de partie</strong>
              </div>
              <button type="button" className="button button--ghost" onClick={() => setIsChatOpen(false)}>
                Fermer
              </button>
            </div>

            <ChatPanel messages={chatMessages} disabled={!user} onSend={handleSendChat} title="Direct" />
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
