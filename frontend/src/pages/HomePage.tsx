import { useState } from 'react';
import { Link } from 'react-router';
import { Courtroom } from '../components/Courtroom';
import { FloorPlan } from '../components/FloorPlan';
import { hasLiveServer } from '../services/liveServer';
import { tourPath } from '../utils/halts';
import { lastHalt } from './lastHalt';

export function HomePage() {
  const [left] = useState(lastHalt);
  return (
    <div className="home">
      <title>Tribunal. Was Jon Snow justified?</title>
      <div className="home-opening">
        <Courtroom />
        <h1>Was Jon Snow justified in killing Daenerys Targaryen?</h1>
      </div>
      <div className="home-words">
        <p className="lead opening">Seven AI agents try the case. Four advocates argue it, each in a closed room. Three judges rule on it, each in a sealed chamber. Their verdicts are laid side by side and never combined.</p>
        <p className="onward">
          <Link className="button" to={tourPath('the-gate')}>Walk through the trial</Link>
          {hasLiveServer && <Link to="/trials">Run one live</Link>}
          {left && <Link to={tourPath(left.slug)}>Go back to where you were: {left.name}</Link>}
        </p>
        <p>The tour has seven stops. You can also go <Link to="/trials">straight to the verdicts</Link>.</p>
      </div>
      <div className="home-plan">
        <FloorPlan />
      </div>
    </div>
  );
}
