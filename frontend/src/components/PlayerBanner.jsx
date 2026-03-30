import { formatClock } from "../utils/format";

function PlayerBanner({ label, player, active, timeLeft }) {
  return (
    <div className={`player-banner ${active ? "is-active" : ""}`}>
      <div className="player-banner__identity">
        <span className="player-banner__avatar">
          {(player?.username || label).slice(0, 1).toUpperCase()}
        </span>
        <div className="player-banner__meta">
          <span className="player-banner__label">{label}</span>
          <strong>{player?.username || label}</strong>
          <small>{player?.rating ? `${player.rating} ELO` : "Joueur local"}</small>
        </div>
      </div>
      <div className="clock-pill">{formatClock(timeLeft)}</div>
    </div>
  );
}

export default PlayerBanner;
