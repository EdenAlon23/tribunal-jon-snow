import type { Argument, Guess, Objection, Ruling } from '../models/contract';
import { FactRefs } from './Facts';

function ObjectionPart({ title, value }: { title: string; value: Objection }) {
  return (
    <>
      <h4>{title}</h4>
      <p>{value.objection}</p>
      <p><strong>The answer.</strong> {value.answer}</p>
    </>
  );
}

function Guesses({ guesses }: { guesses: Guess[] }) {
  return (
    <div className="guesses">
      <h4>Guesses, not facts</h4>
      {guesses.length === 0 ? <p>None were listed.</p> : (
        <ul>
          {guesses.map((guess, i) => <li key={i}>{guess.claim} <FactRefs ids={guess.basedOn} lead="Guessed from" /></li>)}
        </ul>
      )}
    </div>
  );
}

export function ArgumentPoints({ argument }: { argument: Argument }) {
  return (
    <>
      <p className="position">{argument.position}</p>
      <ol className="points">
        {argument.arguments.map((point, i) => (
          <li key={i}>
            <h4>{point.title}</h4>
            <p>{point.point} <FactRefs ids={point.facts} /></p>
          </li>
        ))}
      </ol>
    </>
  );
}

export function ArgumentRest({ argument }: { argument: Argument }) {
  return (
    <>
      <ObjectionPart title="The strongest point against" value={argument.strongestPointAgainst} />
      <h4>A doubt that could change the outcome</h4>
      <p>{argument.doubt}</p>
      <Guesses guesses={argument.guesses} />
      <h4>Closing words</h4>
      <p>{argument.closing}</p>
    </>
  );
}

export function RulingReasons({ ruling }: { ruling: Ruling }) {
  return (
    <>
      <p className="position">{ruling.mainPrinciple}</p>
      <h4>Reasons</h4>
      <ol className="reasons">
        {ruling.reasons.map((r, i) => <li key={i}>{r.reason} <FactRefs ids={r.facts} /></li>)}
      </ol>
      <ObjectionPart title="The strongest objection" value={ruling.strongestObjection} />
      <h4>What would change this ruling</h4>
      <p>{ruling.doubt}</p>
      <Guesses guesses={ruling.guesses} />
    </>
  );
}
