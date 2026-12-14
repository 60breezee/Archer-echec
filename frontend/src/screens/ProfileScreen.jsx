import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboard, updateProfile } from "../services/auth.service";
import { useAuth } from "../hooks/useAuth";
import { formatMode, formatResult } from "../utils/format";

function ProfileScreen() {
  const { isAuthenticated, user, setUser } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [form, setForm] = useState({
    country: "",
    bio: "",
    avatar: ""
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    getDashboard()
      .then((response) => {
        setDashboard(response);
        setForm({
          country: response.profile.country || "",
          bio: response.profile.bio || "",
          avatar: response.profile.avatar || ""
        });
      })
      .catch((loadError) => setError(loadError.message));
  }, [isAuthenticated]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);

    try {
      const response = await updateProfile(form);
      setSaved(true);
      setUser(response.user);
      setDashboard((current) => ({
        ...current,
        profile: response.user
      }));
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isAuthenticated) {
    return (
      <section className="panel">
        <p className="eyebrow">Profil</p>
        <h2>Connexion requise</h2>
        <p className="muted">Crée un compte pour suivre ton historique et tes statistiques.</p>
        <Link to="/" className="button button--primary">
          Aller à l’accueil
        </Link>
      </section>
    );
  }

  if (!dashboard) {
    return error ? (
      <section className="panel">
        <p className="form-error" role="alert">{error}</p>
      </section>
    ) : (
      <section className="panel" aria-busy="true">Chargement du profil…</section>
    );
  }

  return (
    <div className="profile-layout">
      <section className="panel profile-card">
        <p className="eyebrow">Joueur</p>
        <h2>{user.username}</h2>
        <div className="profile-stats">
          <article>
            <strong>{dashboard.profile.gamesPlayed}</strong>
            <span>Parties</span>
          </article>
          <article>
            <strong>{dashboard.profile.wins}</strong>
            <span>Victoires</span>
          </article>
          <article>
            <strong>{dashboard.profile.losses}</strong>
            <span>Défaites</span>
          </article>
        </div>

        <form className="profile-form" onSubmit={handleSave}>
          <label>
            <span>Avatar (URL https)</span>
            <input
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://…"
              value={form.avatar}
              onChange={(event) => setForm((current) => ({ ...current, avatar: event.target.value }))}
            />
          </label>
          <label>
            <span>Pays</span>
            <input
              type="text"
              maxLength={56}
              autoComplete="country-name"
              value={form.country}
              onChange={(event) => setForm((current) => ({ ...current, country: event.target.value }))}
            />
          </label>
          <label>
            <span>Bio</span>
            <textarea
              rows="4"
              maxLength={180}
              value={form.bio}
              onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {saved && <p className="form-success" role="status">Profil mis à jour.</p>}
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving ? "Enregistrement…" : "Mettre à jour"}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel__header">
          <p className="eyebrow">Historique récent</p>
          <strong>{dashboard.recentGames.length} parties</strong>
        </div>

        <div className="history-table">
          {!dashboard.recentGames.length && <p className="muted">Aucune partie pour le moment.</p>}
          {dashboard.recentGames.map((entry) => (
            <Link key={entry.id} to={`/result/${entry.id}`} className="history-row history-row--link">
              <span>{formatMode(entry.mode)}</span>
              <span>{formatResult(entry.result)}</span>
              <span>{entry.result?.score || "*"}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel__header">
          <p className="eyebrow">Leaderboard</p>
          <strong>Top 10</strong>
        </div>

        <div className="leaderboard-list">
          {dashboard.leaderboard.map((entry, index) => (
            <article key={entry.id} className="leaderboard-row">
              <span>#{index + 1}</span>
              <strong>{entry.username}</strong>
              <span>{entry.wins} victoire{entry.wins > 1 ? "s" : ""}</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default ProfileScreen;
