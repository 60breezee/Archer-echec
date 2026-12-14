import { useState } from "react";
import { useAuth } from "../hooks/useAuth";

function AuthPanel() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { signIn, signUp, user } = useAuth();

  if (user) {
    return (
      <section className="panel">
        <p className="eyebrow">Compte actif</p>
        <h3>{user.username}</h3>
        <p className="muted">
          Connecté avec un rating actuel de {user.rating} ELO. Lance une partie locale, IA ou en
          ligne depuis l’écran de jeu.
        </p>
      </section>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "register") {
        await signUp(form);
      } else {
        await signIn({
          email: form.email,
          password: form.password
        });
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel auth-panel">
      <div className="auth-panel__tabs">
        <button
          type="button"
          className={mode === "login" ? "is-active" : ""}
          onClick={() => setMode("login")}
        >
          Connexion
        </button>
        <button
          type="button"
          className={mode === "register" ? "is-active" : ""}
          onClick={() => setMode("register")}
        >
          Inscription
        </button>
      </div>

      <form className="auth-panel__form" onSubmit={handleSubmit}>
        {mode === "register" && (
          <label>
            <span>Nom d’utilisateur</span>
            <input
              type="text"
              autoComplete="username"
              value={form.username}
              onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
              placeholder="ArcherMaster"
              required
            />
          </label>
        )}

        <label>
          <span>Email</span>
          <input
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            placeholder="player@archer.gg"
            required
          />
        </label>

        <label>
          <span>Mot de passe</span>
          <input
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            minLength={mode === "register" ? 8 : undefined}
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            placeholder="Minimum 8 caractères"
            required
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="button button--primary" disabled={submitting}>
          {submitting ? "Chargement…" : mode === "register" ? "Créer mon compte" : "Se connecter"}
        </button>
      </form>
    </section>
  );
}

export default AuthPanel;
