import { VICTIM_TEXT, LANDMARK_NAMES, clueText } from '../engine/clues';
import { colOf, rowOf } from '../engine/grid';
import { type Landmark, type Puzzle, VICTIM } from '../engine/types';
import { Avatar } from '../icons/Avatar';
import { ObjectIcon } from '../icons/Furniture';
import { BOARD_VIEW, LineNumbers, RoomNames, SceneLayer } from '../ui/Board';
import { RULES, bandOf, objectsIn } from '../ui/labels';

const Objects = ({ title, kinds }: { title: string; kinds: Landmark[] }) => (
  <div className="p-objects">
    <b>{title}</b>
    {kinds.map((k) => <span key={k}><ObjectIcon kind={k} size="6mm" />{LANDMARK_NAMES[k]}</span>)}
  </div>
);

/** Only visible on paper. The puzzle is always printed blank. */
export const PrintSheet = ({ puzzle, withSolution }: { puzzle: Puzzle; withSolution: boolean }) => {
  const { scene, people, clues, solution, murderer, rating, seed } = puzzle;
  const objects = objectsIn(scene);
  const footer = `Seed ${seed} · set to ${puzzle.target}${puzzle.allowGuessing ? ' · guessing allowed' : ''}`;
  return (
    <div className="print-root">
      <section className="p-page">
        <header>
          <h1>{scene.title}</h1>
          <p>{scene.theme} · {bandOf(rating.score)}, difficulty {rating.score}</p>
        </header>
        <div className="p-top">
          <svg className="p-board" viewBox={BOARD_VIEW}><LineNumbers /><SceneLayer scene={scene} /><RoomNames scene={scene} /></svg>
          <aside>
            <Objects title="People can be on" kinds={objects.open} />
            <Objects title="Nobody can be on" kinds={objects.blocked} />
            <div className="p-notes"><b>Notes</b></div>
          </aside>
        </div>
        <ol className="p-clues">
          {people.map((person, p) => (
            <li key={person.initial}>
              <Avatar person={person} id={p} size="11mm" />
              <p><b>{person.name}</b> {p === VICTIM ? VICTIM_TEXT : clueText(p, clues[p], scene, people)}</p>
            </li>
          ))}
          <li className="p-answer"><p><b>The murderer was</b></p></li>
        </ol>
        <ul className="p-rules">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        <footer>{footer}</footer>
      </section>
      {withSolution && (
        <section className="p-page p-solution">
          <header>
            <h1>Solution: {scene.title}</h1>
            <p>The murderer was {people[murderer].name}, in the {scene.rooms[scene.roomOf[solution[VICTIM]]].name.toLowerCase()}.</p>
          </header>
          <svg className="p-board" viewBox={BOARD_VIEW}>
            <LineNumbers />
            <SceneLayer scene={scene} />
            <RoomNames scene={scene} />
            {solution.map((c, p) => (
              <text key={p} className="p-letter" x={colOf(c) * 100 + 50} y={rowOf(c) * 100 + 73} textAnchor="middle">{people[p].initial}</text>
            ))}
          </svg>
          <footer>{footer}</footer>
        </section>
      )}
    </div>
  );
};
