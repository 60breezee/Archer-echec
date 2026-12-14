import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import ErrorBoundary from "./components/ErrorBoundary";
import HomeScreen from "./screens/HomeScreen";

// Découpage du bundle : l’accueil charge vite, le reste à la demande.
const ModesScreen = lazy(() => import("./screens/ModesScreen"));
const GameScreen = lazy(() => import("./screens/GameScreen"));
const ProfileScreen = lazy(() => import("./screens/ProfileScreen"));
const ResultScreen = lazy(() => import("./screens/ResultScreen"));

function NotFound() {
  return (
    <section className="panel">
      <p className="eyebrow">404</p>
      <h2>Cette page n’existe pas</h2>
      <p className="muted">Le lien est peut-être incomplet ou la partie a été supprimée.</p>
      <Link to="/" className="button button--primary">
        Retour à l’accueil
      </Link>
    </section>
  );
}

function App() {
  return (
    <AppShell>
      <ErrorBoundary>
        <Suspense
          fallback={
            <section className="panel" aria-busy="true">
              Chargement…
            </section>
          }
        >
          <Routes>
            <Route path="/" element={<HomeScreen />} />
            <Route path="/play" element={<ModesScreen />} />
            <Route path="/game/:gameId" element={<GameScreen />} />
            <Route path="/profile" element={<ProfileScreen />} />
            <Route path="/result/:gameId" element={<ResultScreen />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default App;
