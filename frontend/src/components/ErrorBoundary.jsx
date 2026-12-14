import { Component } from "react";

// Filet de sécurité : une erreur de rendu n’affiche plus une page blanche.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Erreur d’interface", error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="panel" role="alert">
          <p className="eyebrow">Oups</p>
          <h2>Quelque chose s’est mal passé</h2>
          <p className="muted">Recharge la page. Si le problème persiste, reviens à l’accueil.</p>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => window.location.reload()}>
              Recharger
            </button>
            <a className="button button--secondary" href="/">
              Accueil
            </a>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
