import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

export function Layout() {
  const { pathname } = useLocation();
  const inTour = pathname.startsWith('/tour');
  useEffect(() => {
    if (!inTour) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, inTour]);

  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <header className="site-header">
        <Link to="/" className="wordmark">Tribunal</Link>
        <nav aria-label="Site">
          <NavLink to="/tour">Tour</NavLink>
          <NavLink to="/trials">Trials</NavLink>
          <NavLink to="/agents">Agents</NavLink>
          <NavLink to="/how-it-was-built">How it was built</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}><Outlet /></main>
      {!inTour && (
        <footer className="site-footer">
          <p>A course project. The characters and events come from the television series Game of Thrones. This site has no link to its makers and uses no images, logo, lettering or music from it.</p>
        </footer>
      )}
    </>
  );
}
