import { FEATURES } from './features';
import Icon from './Icon';

export default function SolutionStep({ picked, onPick }: { picked: number; onPick: (index: number) => void }) {
  const feature = FEATURES[picked];
  return (
    <section className="li-solution">
      <div className="li-solution-copy">
        <h1>
          أخطبوط واحد، <em>وكل دراع شايل عنك حاجة.</em>
        </h1>
        <div className="li-features">
          {FEATURES.map((one, index) => (
            <button key={one.name} type="button" aria-pressed={index === picked} onClick={() => onPick(index)}>
              <Icon name={one.icon} color={index === picked ? '#ffffff' : '#a99bff'} />
              <strong>{one.name}</strong>
            </button>
          ))}
        </div>
        <div key={picked} className="li-feature" aria-live="polite">
          <p>{feature.text}</p>
          <ul>
            {feature.parts.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
