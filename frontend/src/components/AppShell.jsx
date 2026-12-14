import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../hooks/useAuth";
import { PIECE_URLS } from "../utils/pieces";

function AppShell({ children }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const isGameRoute = location.pathname.startsWith("/game/");
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 861px)");
    const handleChange = (event) => {
      if (event.matches) {
        setIsMenuOpen(false);
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  const navigationLinks = [
    { to: "/", label: "Accueil" },
    { to: "/play", label: "Jouer" },
    { to: "/profile", label: "Profil" }
  ];

  function handleNavClick() {
    setIsMenuOpen(false);
  }

  function handleSignOut() {
    setIsMenuOpen(false);
    signOut();
  }

  function renderNavigation(extraClassName = "") {
    return (
      <nav className={"topbar__nav " + extraClassName} aria-label="Navigation principale">
        {navigationLinks.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === "/"} onClick={handleNavClick}>
            {link.label}
          </NavLink>
        ))}
      </nav>
    );
  }

  function renderActions(extraClassName = "") {
    return (
      <div className={"topbar__actions " + extraClassName}>
        {user ? (
          <>
            <div className="user-chip">
              <span className="user-chip__avatar" aria-hidden="true">
                {user.username.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <strong>{user.username}</strong>
                <small>{user.rating} ELO</small>
              </div>
            </div>
            <button type="button" className="button button--ghost" onClick={handleSignOut}>
              Déconnexion
            </button>
          </>
        ) : (
          <NavLink to="/" className="button button--ghost" onClick={handleNavClick}>
            Connexion
          </NavLink>
        )}
      </div>
    );
  }

  return (
    <div className={"app-shell " + (isGameRoute ? "app-shell--game" : "")}>
      <header className={"topbar " + (isGameRoute ? "topbar--game" : "")}>
        <div className="topbar__row">
          <NavLink to="/" className="brand-mark" aria-label="The Archer Echec, accueil">
            <span className="brand-mark__glyph" aria-hidden="true">
              <img src={PIECE_URLS.bN} alt="" draggable={false} />
            </span>
            <span className="brand-mark__text">
              <strong>The Archer Echec</strong>
            </span>
          </NavLink>

          <button
            type="button"
            className={"topbar__menu-button " + (isMenuOpen ? "is-active" : "")}
            onClick={() => setIsMenuOpen((current) => !current)}
            aria-label={isMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={isMenuOpen}
            aria-controls="topbar-mobile-menu"
          >
            <span />
            <span />
          </button>
        </div>

        <div className="topbar__desktop">
          {renderNavigation()}
          {renderActions()}
        </div>

        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              id="topbar-mobile-menu"
              className="topbar__mobile-panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderNavigation("topbar__nav--mobile")}
              {renderActions("topbar__actions--mobile")}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="page-shell" key={location.pathname}>
        {children}
      </main>
    </div>
  );
}

export default AppShell;
