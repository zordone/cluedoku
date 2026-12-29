import { colOf, rowOf } from '../engine/grid';
import { type Landmark, type Puzzle, VICTIM } from '../engine/types';
import { useText } from '../i18n';
import { Avatar } from '../icons/Avatar';
import { ObjectIcon } from '../icons/Furniture';
import { BOARD_VIEW, LineNumbers, RoomNames, SceneLayer } from '../ui/Board';
import { bandOf, objectsIn } from '../ui/labels';

const Objects = ({ title, kinds }: { title: string; kinds: Landmark[] }) => {
  const t = useText();
  return (
    <div className="p-objects">
      <b>{title}</b>
      {kinds.map((k) => <span key={k}><ObjectIcon kind={k} size="4.8mm" />{t.landmarks[k]}</span>)}
    </div>
  );
};

/** Only visible on paper. The puzzle is always printed blank. */
export const PrintSheet = ({ puzzle, withSolution }: { puzzle: Puzzle; withSolution: boolean }) => {
  const t = useText();
  const { scene, people, clues, solution, murderer, rating, seed } = puzzle;
  const objects = objectsIn(scene);
  const footer = t.paper.footer(seed, puzzle.target, puzzle.allowGuessing);
  return (
    <div className="print-root">
      <section className="p-page">
        <header>
          <h1>{t.title(scene.title)}</h1>
          <p>{t.theme(scene.theme)} · {t.paper.rating(t.bands[bandOf(rating.score)], rating.score)}</p>
        </header>
        <div className="p-top">
          <svg className="p-board" viewBox={BOARD_VIEW}><LineNumbers /><SceneLayer scene={scene} /><RoomNames scene={scene} /></svg>
          <aside>
            <Objects title={t.paper.openObjects} kinds={objects.open} />
            <Objects title={t.paper.blockedObjects} kinds={objects.blocked} />
            <div className="p-notes"><b>{t.notes}</b></div>
          </aside>
        </div>
        <ol className="p-clues">
          {people.map((person, p) => (
            <li key={person.initial}>
              <Avatar person={person} id={p} size="11mm" />
              <p><b>{t.person(person.name)}</b> {p === VICTIM ? t.victimClue : t.clue(p, clues[p], scene, people)}</p>
            </li>
          ))}
          <li className="p-answer"><p><b>{t.paper.murdererWas}</b></p></li>
        </ol>
        <ul className="p-rules">{t.rules.map((r) => <li key={r}>{r}</li>)}</ul>
        <footer>{footer}</footer>
      </section>
      {withSolution && (
        <section className="p-page p-solution">
          <header>
            <h1>{t.paper.solution(t.title(scene.title))}</h1>
            <p>{t.paper.answer(people[murderer].name, scene.rooms[scene.roomOf[solution[VICTIM]]].name)}</p>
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
