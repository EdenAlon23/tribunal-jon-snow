import type { AgentProfile, Budget, ModelCall } from '../models/contract';
import { formatCount, formatDuration, formatUsd, outcomeText } from '../utils/format';

/** A paid provider that reported no cost may still have charged something. The stand-in never does. */
const costUnknown = (call: ModelCall) => call.costSource === 'none' && call.provider !== 'scripted';

export function Ledger({ budget, agents, scripted }: { budget: Budget; agents: AgentProfile[]; scripted: boolean }) {
  const { totals } = budget;
  const calls = budget.calls.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt));
  const atListPrice = calls.filter((c) => c.costSource === 'list-price-equivalent').length;
  const someUnknown = calls.some(costUnknown);
  const name = (id: string) => agents.find((a) => a.id === id)?.name.split(':')[0] ?? id;
  return (
    <div className="ledger">
      <table>
        <caption>Every call that was made, in order, refused answers included.</caption>
        <thead>
          <tr><th scope="col">Call</th><th scope="col">Tokens in</th><th scope="col">Tokens out</th><th scope="col">Cost</th></tr>
        </thead>
        {calls.map((call) => (
          <tbody key={call.id} className="call">
            <tr>
              <th scope="row">{name(call.agentId)}{call.attempt > 1 && `, attempt ${call.attempt}`}</th>
              <td>{formatCount(call.inputTokens)}</td>
              <td>{formatCount(call.outputTokens)}</td>
              <td>{costUnknown(call) ? 'unknown' : formatUsd(call.costUsd)}</td>
            </tr>
            <tr>
              <td colSpan={4}>
                <span className="call-model">
                  {call.servedModel ?? call.requestedModel}
                  {call.servedModel && call.servedModel !== call.requestedModel && ` (asked for ${call.requestedModel})`}, {formatDuration(call.durationMs)}
                </span>
                {(call.outcome !== 'accepted' || call.detail) && (
                  <span className="call-problem">{call.outcome !== 'accepted' && `${outcomeText[call.outcome]}. `}{call.detail}</span>
                )}
              </td>
            </tr>
          </tbody>
        ))}
        <tfoot>
          <tr>
            <th scope="row">{totals.calls} {totals.calls === 1 ? 'call' : 'calls'}, {totals.rejectedCalls} not accepted</th>
            <td>{formatCount(totals.inputTokens)}</td>
            <td>{formatCount(totals.outputTokens)}</td>
            <td>{someUnknown && 'at least '}{formatUsd(totals.costUsd)}</td>
          </tr>
          <tr><td colSpan={4}><span className="call-model">{formatDuration(totals.wallTimeMs)} from start to end</span></td></tr>
        </tfoot>
      </table>
      {scripted && <p>No model was called, so nothing was paid. The times and token numbers are stand-ins too.</p>}
      {atListPrice > 0 && <p>{atListPrice === calls.length ? 'These calls' : 'Some of these calls'} were covered by a subscription. Their cost is what they would have been at list price.</p>}
    </div>
  );
}
