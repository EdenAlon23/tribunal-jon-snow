import { Link } from 'react-router';

export function BuiltPage() {
  return (
    <div className="page reading built">
      <title>How it was built. Tribunal</title>
      <h1>How it was built</h1>
      <p className="lead opening">Most of this is ordinary code. A model speaks in seven places and nowhere else.</p>

      <h2>First the rules, then the code</h2>
      <p>The case was fixed before anything was built: what is agreed, what is open, what counts as evidence, and the two verdicts that are allowed. Then came a specification, a list of criteria that can each be checked with yes or no. A test that proves one of them carries its number in its name.</p>

      <h2>Walls made of code</h2>
      <p>It would be easy to ask the judges not to influence each other. Here they cannot. The program builds what a judge reads from the charge sheet, the four arguments and that judge&rsquo;s profile. The data it is built from has no place where another ruling could go.</p>
      <p>Each agent is its own call and starts with nothing but what it is handed. The judges are called only after all four arguments are in, and all three get the same arguments, letter for letter.</p>

      <h2>An answer has to be complete</h2>
      <p>A model can write three good paragraphs and forget to rule. It can hedge inside the verdict, or cite a ninth fact when there are eight. The program checks every answer. If something is missing, it throws the answer away and asks again from the beginning. An agent gets three attempts in all.</p>
      <p>If a judge fails all three, or its model stays too busy to answer, the record says that no verdict was recorded. If that happens to an advocate, the trial stops, because a judge must hear all four.</p>

      <h2>Three separate verdicts</h2>
      <p>The three rulings are never combined, not on this site and not in the files. Each judge starts from different principles, so a single result would hide the only thing worth reading: where they part and why.</p>

      <h2>From one model to several</h2>
      <p>With all seven roles on one model, the judges share its blind spots, and their agreement means little. So the plan has three stages.</p>
      <ol>
        <li><strong>One model</strong> plays all seven roles. This proves the engine and the walls.</li>
        <li><strong>Two models</strong>, one for the advocates and one for the judges. No model rules on its own argument.</li>
        <li><strong>Several models</strong>, a different one for each judge.</li>
      </ol>
      <p><Link to="/trials">The trials page</Link> lists the runs that were recorded, so the stages can be compared.</p>

      <h2>Two agents wrote the code</h2>
      <p>One coding agent built the server and one built this site. They shared a single document, the contract that says what the two halves send each other, and never touched each other&rsquo;s files. The rules, the contract, the checks and the merging stayed outside both.</p>
      <p>Before a change was merged, another agent that had not seen the work ran it and tried to break it. Its findings, and what came of them, are written down.</p>
      <p>The hall, the gate, the fire and the hammer are rendered by scripts made for this site. No picture is taken from the series.</p>
      <p><a href="https://github.com/EdenAlon23/tribunal-jon-snow">The repository</a> holds the code, the prompts, both files of every run and the whole history of how it was made.</p>

      <h2>What the checks do not tell you</h2>
      <p>They prove that a ruling is complete, traceable to the facts and made alone. They do not prove that it is wise. That part is yours to judge.</p>
    </div>
  );
}
