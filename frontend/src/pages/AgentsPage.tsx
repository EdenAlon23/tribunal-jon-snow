import { Loading, Problem } from '../components/Notices';
import { Markdown } from '../components/Markdown';
import type { AgentProfile } from '../models/contract';
import { recordedCase } from '../services/recordings';
import { parseMarkdown } from '../utils/markdown';
import { useLoaded } from './useLoaded';

export function AgentsPage() {
  const loaded = useLoaded('case', recordedCase);
  return (
    <div className="page reading">
      <title>The seven agents. Tribunal</title>
      <h1>The seven agents</h1>
      <p className="lead opening">Every agent is a separate call to a model with its own written instructions. Below are the full texts, as the models receive them.</p>
      {loaded.state === 'loading' && <Loading>Fetching the instructions…</Loading>}
      {loaded.state === 'failed' && <Problem title="The instructions did not load"><p>Check your connection and open the page again.</p></Problem>}
      {loaded.state === 'ready' && (
        <>
          <h2>Four advocates</h2>
          <p>They read the charge sheet and their own profile. They never see each other.</p>
          <ul className="agents">{loaded.value.agents.filter((a) => a.role === 'advocate').map((a) => <Agent key={a.id} agent={a} />)}</ul>
          <h2>Three judges</h2>
          <p>They read the charge sheet, the four arguments and their own profile. They never see another ruling.</p>
          <ul className="agents">{loaded.value.agents.filter((a) => a.role === 'judge').map((a) => <Agent key={a.id} agent={a} />)}</ul>
        </>
      )}
    </div>
  );
}

function Agent({ agent }: { agent: AgentProfile }) {
  // The first heading repeats the name that already stands above it.
  const blocks = parseMarkdown(agent.promptText).filter((b, i) => !(i === 0 && b.kind === 'heading'));
  const about = agent.tagline.split(' · ').at(-1);
  return (
    <li>
      <h3>{agent.name}</h3>
      <p>{agent.side && (agent.side === 'defense' ? 'For the defense. ' : 'For the prosecution. ')}{about}.</p>
      <details>
        <summary>Read the instructions, version {agent.promptVersion}</summary>
        <div className="prompt">
          <Markdown blocks={blocks} />
          <p className="hash">SHA-256 of the text the model was given: <code>{agent.promptSha256}</code></p>
        </div>
      </details>
    </li>
  );
}
