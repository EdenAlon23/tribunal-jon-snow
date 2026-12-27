/** Burning fuel in a basket or a cup. Where it stands and how large it is comes from hall.css. */
export function Fire({ sparks = 0 }: { sparks?: number }) {
  return (
    <span className="fire">
      <i className="fire-glow" />
      <i className="fire-frame"><i className="fire-film" /></i>
      {Array.from({ length: sparks }, (_, i) => <i key={i} className="fire-spark" />)}
    </span>
  );
}

/** A pier with a torch. `b` and `c` are the same stones with the fire a little to one side. */
export function Torch() {
  return (
    <>
      <i className="wall" />
      <i className="wall wall-b" />
      <i className="wall wall-c" />
      <i className="wall-dark" />
      <span className="torch"><Fire sparks={4} /><i className="torch-bars" /></span>
    </>
  );
}
