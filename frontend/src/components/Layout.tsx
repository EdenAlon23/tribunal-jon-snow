import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Hall } from './Hall';
import { useFirelight } from './useFirelight';

export function Layout() {
  const { pathname } = useLocation();
  const inTour = pathname.startsWith('/tour');
  const firelight = useFirelight();
  const main = useRef<HTMLElement>(null);
  const shown = useRef(pathname);
  // The tour places the view and the focus itself. Elsewhere a new page starts at its top, for the keyboard too.
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (inTour) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.current?.focus({ preventScroll: true });
  }, [pathname, inTour]);

  return (
    <div className="site" data-firelight={firelight.moving ? 'moving' : 'still'}>
      <a className="skip" href="#main">Skip to the content</a>
      <Hall />
      <header className="site-header">
        <Link to="/" className="wordmark">Tribunal</Link>
        <nav aria-label="Site">
          <NavLink to="/tour">Tour</NavLink>
          <NavLink to="/trials">Trials</NavLink>
          <NavLink to="/agents">Agents</NavLink>
          <NavLink to="/how-it-was-built">How it was built</NavLink>
        </nav>
        <button type="button" className="firelight" onClick={firelight.toggle}>{firelight.stopped ? 'Start the firelight' : 'Stop the firelight'}</button>
      </header>
      <div className="sheet">
        <main ref={main} id="main" tabIndex={-1}><Outlet /></main>
        {!inTour && (
          <footer className="site-footer">
            <p>A course project. The characters and events come from the television series Game of Thrones. This site has no link to its makers and uses no images, logo, lettering or music from it.</p>
          </footer>
        )}
      </div>
    </div>
  );
}
