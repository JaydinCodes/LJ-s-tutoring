import { useState } from 'react';
import { MathEquation, MathText } from './LearnerMath';
import { UnscoredCheck } from './LessonInstructionBlocks';
import { MathBoard, ODYSSEY_GRAPH, Polygon, RightAngleMark, Text, type vec } from './MathGraphCanvas';

const legPairs = [[3, 4], [5, 12], [6, 8]] as const;

export function PythagorasExtension() {
  const [pair, setPair] = useState(0);
  const [a, b] = legPairs[pair];
  const side = a + b;
  const hypotenuseSquared = a * a + b * b;
  const hypotenuse = Math.sqrt(hypotenuseSquared);
  const triangles: vec.Vector2[][] = [
    [[0, side], [a, side], [0, a]],
    [[side, side], [side, b], [a, side]],
    [[side, 0], [b, 0], [side, b]],
    [[0, 0], [0, a], [b, 0]],
  ];

  return <details className="int-instruction int-disclosure">
    <summary>Pythagoras for a right triangle</summary>
    <p>A diagonal brace crosses a rectangular frame. The frame sides meet at a right angle, so the brace is the hypotenuse of a right triangle.</p>
    <p>Choose two perpendicular side lengths. Predict the length opposite the right angle.</p>
    <div className="int-toggle-row" role="group" aria-label="Choose perpendicular side lengths">
      {legPairs.map(([left, right], index) => <button key={left} type="button" aria-pressed={index === pair}
        onClick={() => setPair(index)}>{left} cm and {right} cm</button>)}
    </div>
    <div className="int-proof-square">
      <MathBoard height={240} viewBox={{ x: [-1, side + 1], y: [-1, side + 1] }}
        ariaLabel="Four equal right triangles sit in the corners of a square. Their hypotenuses form the sides of the central square.">
        {triangles.map((points, index) => <Polygon key={index} points={points}
          color={index === 0 ? ODYSSEY_GRAPH.blue : ODYSSEY_GRAPH.teal} fillOpacity={0.2} />)}
        <RightAngleMark vertex={[0, side]} dirA={[1, 0]} dirB={[0, -1]} size={side / 12} color={ODYSSEY_GRAPH.ink} />
        <Text x={a / 3} y={side - b / 3} color={ODYSSEY_GRAPH.ink}>ab/2</Text>
        <Text x={side / 2} y={side / 2} color={ODYSSEY_GRAPH.ink}>c²</Text>
      </MathBoard>
    </div>
    <p aria-live="polite">The outer square has side {side} cm. The central square has area {hypotenuseSquared} cm² and side {hypotenuse} cm.</p>
    <p><MathText value="The outer square has area \((a+b)^2\). Each corner triangle has area \(\frac12 ab\), so together they occupy \(2ab\). Removing them leaves \((a+b)^2-2ab=a^2+b^2\). The four hypotenuses form an inner square because each pair of acute angles adds to 90°." /></p>
    <MathEquation value="a^2+b^2=c^2" display />
    <p>a and b are perpendicular sides and c is the hypotenuse. Use consistent length units. Squaring gives area units. Taking the positive square root returns a length.</p>
    <p><MathText value="If you know the hypotenuse and a leg, subtract areas before taking the square root. A radius of 13 cm and half a chord of 5 cm form a right triangle with the perpendicular from the centre. The perpendicular bisects the chord. The distance to the chord is \(\sqrt{13^2-5^2}=12\) cm." /></p>
    <p>Check for a right angle before using the theorem. In a general triangle the squares of the sides need not have this relationship.</p>
    <UnscoredCheck prompt="A rectangular garden measures 9 m by 12 m. Which side of the right triangle is its diagonal, and what is the diagonal length?"
      solution="The diagonal is the hypotenuse because it is opposite the right angle. \(\sqrt{9^2+12^2}=\sqrt{225}=15\) m." />
  </details>;
}
