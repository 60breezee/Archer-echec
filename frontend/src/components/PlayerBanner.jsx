import { formatClock } from "../utils/format";

function PlayerBanner({ label, player, active, timeLeft, fallbackSubtitle = "Joueur local" }) {
  const isLow = active && timeLeft > 0 && timeLeft < 30000;
  const name = player?.username || label;

  return (
    <div className={`player-banner ${active ? "is-active" : ""}`}>
      <div className="player-banner__identity">
        <span className="player-banner__avatar" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <div className="player-banner__meta">
          <span className="player-banner__label">{label}</span>
          <strong>{name}</strong>
          <small>{player?.rating ? `${player.rating} ELO` : fallbackSubtitle}</small>
        </div>
      </div>
      <div className={`clock-pill ${isLow ? "is-low" : ""}`} role="timer" aria-label={`Pendule ${label}`}>
        {formatClock(timeLeft)}
      </div>
    </div>
  );
}

export default PlayerBanner;
