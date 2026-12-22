import type { AgentProfile, Budget } from '../models/contract';
import { formatCount, formatDuration, formatUsd, outcomeText } from '../utils/format';

export function Ledger({ budget, agents, scripted }: { budget: Budget; agents: AgentProfile[]; scripted: boolean }) {
  const { totals } = budget;
  const calls = budget.calls.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt));
  const listPrice = calls.some((c) => c.costSource === 'list-price-equivalent');
  const name = (id: string) => agents.find((a) => a.id === id)?.name.split(':')[0] ?? id;
  return (
    <div className="ledger">
      <table>
        <caption>Every call that was made, in order, refused answers included.</caption>
        <thead>
          <tr><th scope="col">Call</th><th scope="col">Tokens in</th><th scope="col">Tokens out</th><th scope="col">Cost</th></tr>
        </thead>
        <tbody>
          {calls.map((call) => (
            <tr key={call.id}>
              <th scope="row">
                <span className="call-who">{name(call.agentId)}{call.attempt > 1 && `, attempt ${call.attempt}`}</span>
                <span className="call-model">
                  {call.servedModel ?? call.requestedModel}
                  {call.servedModel && call.servedModel !== call.requestedModel && ` (asked for ${call.requestedModel})`}, {formatDuration(call.durationMs)}
                </span>
                {call.outcome !== 'accepted' && <span className="call-problem">{outcomeText[call.outcome]}. {call.detail}</span>}
              </th>
              <td>{formatCount(call.inputTokens)}</td>
              <td>{formatCount(call.outputTokens)}</td>
              <td>{formatUsd(call.costUsd)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">
              <span className="call-who">{totals.calls} {totals.calls === 1 ? 'call' : 'calls'}, {totals.rejectedCalls} not accepted</span>
              <span className="call-model">{formatDuration(totals.wallTimeMs)} from start to end</span>
            </th>
            <td>{formatCount(totals.inputTokens)}</td>
            <td>{formatCount(totals.outputTokens)}</td>
            <td>{formatUsd(totals.costUsd)}</td>
          </tr>
        </tfoot>
      </table>
      {scripted && <p>No model was called, so nothing was paid. The times and token numbers are stand-ins too.</p>}
      {listPrice && <p>These calls were covered by a subscription. The cost is what they would have been at list price.</p>}
    </div>
  );
}
