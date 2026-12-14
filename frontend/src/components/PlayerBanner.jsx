import { formatClock } from "../utils/format";

function PlayerBanner({ label, player, active, timeLeft, fallbackSubtitle = "Joueur local", presence = null }) {
  const isLow = active && timeLeft > 0 && timeLeft < 30000;
  const name = player?.username || label;
  const subtitle = player?.rating ? player.rating + " ELO" : fallbackSubtitle;

  return (
    <div className={"player-banner " + (active ? "is-active" : "")}>
      <div className="player-banner__identity">
        <span className="player-banner__avatar" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <div className="player-banner__meta">
          <span className="player-banner__label">{label}</span>
          <strong>{name}</strong>
          <small>
            {subtitle}
            {presence === false && <span className="presence-off"> · hors ligne</span>}
          </small>
        </div>
      </div>
      <div
        className={"clock-pill " + (isLow ? "is-low" : "")}
        role="timer"
        aria-label={"Pendule " + label + " : " + formatClock(timeLeft)}
      >
        {formatClock(timeLeft)}
      </div>
    </div>
  );
}

export default PlayerBanner;
