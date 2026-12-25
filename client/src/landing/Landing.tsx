import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import Icon from '../onboarding/Icon';
import LandingNav from './LandingNav';
import Octopus, { type Pointing } from './Octopus';
import still from './octopus.webp';
import { TEXT } from './text';
import './landing.css';

/** One dot for each student in the survey. */
const STUDENTS = Array.from({ length: 60 }, (_, index) => index);
const SUPPORT_EMAIL = 'lockedin.eg.support@gmail.com';
/** Long enough to see the octopus jump. */
const LOCK_MS = 600;

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { isAr } = useLanguage();
  const [, setLocation] = useLocation();
  const [isLocked, setIsLocked] = useState(false);
  const [fact, setFact] = useState(0);
  const [step, setStep] = useState(1);
  const [pointing, setPointing] = useState<Pointing>(null);
  const [isSwimming, setIsSwimming] = useState(false);
  const text = TEXT[isAr ? 'ar' : 'en'];
  const start = isAuthenticated ? '/dashboard' : '/auth';
  const counted = Math.round((text.survey[fact].percent / 100) * STUDENTS.length);

  const lockIn = () => {
    setIsLocked(true);
    setTimeout(() => setLocation(start), LOCK_MS);
  };

  /** Where the octopus stops, with its tip above it. */
  const perch = (name: keyof typeof text.tips) => (
    <div className="lp-perch">
      <p className={`lp-tip ${pointing?.perch === name ? 'is-shown' : ''}`}>{pointing?.perch === name && text.tips[name][pointing.index]?.text}</p>
      <div data-perch={name} />
    </div>
  );
  const pointed = pointing && text.tips[pointing.perch as keyof typeof text.tips][pointing.index]?.target;
  /** The id the octopus points at, and the ring around it while it does. */
  const spot = (id: string) => ({ id, 'data-pointed': pointed === id || undefined });

  return (
    <div className={`lp ${isSwimming ? 'is-swimming' : ''}`}>
      <Octopus tips={text.tips} cheer={isLocked} onPoint={setPointing} onReady={() => setIsSwimming(true)} />
      <LandingNav isSignedIn={isAuthenticated} />

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <h1>
              {text.title[0]}
              <em>{text.title[1]}</em>
              {text.title[2]}
            </h1>
            <p>{text.intro}</p>
            <div className="lp-actions">
              <button type="button" className="lp-button" onClick={lockIn} {...spot('lp-start')}>
                {text.lockIn}
              </button>
              <a className="lp-link" href="#session">
                {text.seeSession}
              </a>
            </div>
          </div>
          <div className="lp-stage">
            <svg className="lp-rings" viewBox="0 0 600 200" aria-hidden="true">
              {[290, 236, 178, 120, 66].map((radius) => (
                <ellipse key={radius} cx="300" cy="100" rx={radius} ry={radius * 0.32} />
              ))}
              {[0, 30, 60, 90, 120, 150].map((turn) => {
                const [x, y] = [Math.cos((turn * Math.PI) / 180) * 290, Math.sin((turn * Math.PI) / 180) * 93];
                return <path key={turn} d={`M${300 - x} ${100 - y}L${300 + x} ${100 + y}`} />;
              })}
            </svg>
            <img className="lp-still" src={still} alt={text.octopus} />
            {perch('hero')}
            {text.hexes.map(({ icon, name, path }, index) => (
              <Link key={path} href={path} className="lp-hex" {...spot(`lp-hex-${index}`)}>
                <span>
                  <Icon name={icon} size={34} />
                </span>
                {name}
              </Link>
            ))}
          </div>
        </section>

        <section className="lp-survey">
          <div className="lp-head">
            <h2>{text.surveyTitle}</h2>
            {perch('survey')}
          </div>
          <div className="lp-dots" aria-hidden="true">
            {STUDENTS.map((student) => (
              <i key={student} className={student < counted ? 'is-on' : ''} style={{ transitionDelay: `${student * 6}ms` }} />
            ))}
          </div>
          <div className="lp-facts">
            {text.survey.map(({ percent, text: line }, index) => (
              <button key={percent} type="button" {...spot(`lp-fact-${index}`)} aria-pressed={index === fact} onClick={() => setFact(index)} onMouseEnter={() => setFact(index)}>
                <b dir="ltr">{percent}%</b>
                <span>{line}</span>
              </button>
            ))}
            <p className="lp-note">{text.surveyNote}</p>
          </div>
        </section>

        <section className="lp-session" id="session">
          <div className="lp-head">
            <h2>{text.sessionTitle}</h2>
            {perch('session')}
          </div>
          <figure>
            <div className="lp-shot">
              <img key={step} src={text.steps[step].image} alt={text.steps[step].alt} width={1600} height={1000} loading="lazy" />
            </div>
            <figcaption className="lp-note">{text.sessionNote}</figcaption>
          </figure>
          <ol>
            {text.steps.map(({ name, text: line }, index) => (
              <li key={name}>
                <button type="button" {...spot(`lp-step-${index}`)} aria-pressed={index === step} onClick={() => setStep(index)}>
                  <strong>{name}</strong>
                  <span>{line}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-zed">
          <div className="lp-zed-copy">
            <h2>{text.zedTitle}</h2>
            <p>{text.zedText}</p>
            <div className="lp-ask">
              <Link href="/ai-coach" className="lp-button is-white" {...spot('lp-ask')}>
                {text.zedTry}
              </Link>
              {perch('zed')}
            </div>
          </div>
          <div>
            <ul className="lp-chat">
              {text.chat.map(({ isMine, text: line }) => (
                <li key={line} className={isMine ? 'is-mine' : ''}>
                  {line}
                </li>
              ))}
            </ul>
            <p className="lp-note">{text.chatNote}</p>
          </div>
        </section>

        <section className="lp-more">
          <div className="lp-head">
            <h2>{text.moreTitle}</h2>
            {perch('more')}
          </div>
          <ul>
            {text.more.map(({ icon, name, text: line, path }, index) => (
              <li key={path}>
                <Link href={path} {...spot(`lp-more-${index}`)}>
                  <span className="lp-more-icon">
                    <Icon name={icon} size={30} />
                  </span>
                  <span>
                    <strong>{name}</strong>
                    <span>{line}</span>
                  </span>
                  <ArrowRight size={22} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-end">
          <div>
            <h2>{text.endTitle}</h2>
            <p>{text.endText}</p>
            <Link href={start} className="lp-button is-white" {...spot('lp-end-start')}>
              {text.lockIn}
            </Link>
          </div>
          {perch('end')}
        </section>
      </main>

      <footer className="lp-foot">
        <p>
          © {new Date().getFullYear()} {text.rights}
        </p>
        <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">
          {SUPPORT_EMAIL}
        </a>
        {/* A full page load, so the onboarding starts from the beginning. */}
        <a href="/?onboarding">{text.watchIntro}</a>
      </footer>
    </div>
  );
}
