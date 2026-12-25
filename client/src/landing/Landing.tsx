import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import Icon from '../onboarding/Icon';
import LandingNav from './LandingNav';
import Octopus from './Octopus';
import still from './octopus.webp';
import { TEXT } from './text';
import './landing.css';

/** One dot for each student in the survey. */
const STUDENTS = Array.from({ length: 60 }, (_, index) => index);
const SUPPORT_EMAIL = 'lockedin.eg.support@gmail.com';
/** Long enough to see the padlock shut. */
const LOCK_MS = 650;

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { isAr } = useLanguage();
  const [, setLocation] = useLocation();
  const [isLocked, setIsLocked] = useState(false);
  const [fact, setFact] = useState(0);
  const [step, setStep] = useState(1);
  const text = TEXT[isAr ? 'ar' : 'en'];
  const start = isAuthenticated ? '/dashboard' : '/auth';
  const counted = Math.round((text.survey[fact].percent / 100) * STUDENTS.length);

  const lockIn = () => {
    setIsLocked(true);
    setTimeout(() => setLocation(start), LOCK_MS);
  };

  return (
    <div className="lp">
      <LandingNav isSignedIn={isAuthenticated} />

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <h1>{text.title}</h1>
            <p>{text.intro}</p>
            <div className="lp-actions">
              <button type="button" className="lp-button" onClick={lockIn}>
                {text.lockIn}
              </button>
              <a className="lp-link" href="#session">
                {text.seeSession}
              </a>
            </div>
          </div>
          <Octopus isLocked={isLocked} label={text.octopus} />
        </section>

        <section className="lp-survey">
          <h2>{text.surveyTitle}</h2>
          <div className="lp-dots" aria-hidden="true">
            {STUDENTS.map((student) => (
              <i key={student} className={student < counted ? 'is-on' : ''} style={{ transitionDelay: `${student * 6}ms` }} />
            ))}
          </div>
          <div className="lp-facts">
            {text.survey.map(({ percent, text: line }, index) => (
              <button key={percent} type="button" aria-pressed={index === fact} onClick={() => setFact(index)} onMouseEnter={() => setFact(index)}>
                <b dir="ltr">{percent}%</b>
                <span>{line}</span>
              </button>
            ))}
            <p className="lp-note">{text.surveyNote}</p>
          </div>
        </section>

        <section className="lp-session" id="session">
          <h2>{text.sessionTitle}</h2>
          <figure>
            <img key={step} src={text.steps[step].image} alt={text.steps[step].alt} width={1600} height={1000} loading="lazy" />
            <figcaption className="lp-note">{text.sessionNote}</figcaption>
          </figure>
          <ol>
            {text.steps.map(({ name, text: line }, index) => (
              <li key={name}>
                <button type="button" aria-pressed={index === step} onClick={() => setStep(index)}>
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
            <Link href="/ai-coach" className="lp-button is-white">
              {text.zedTry}
            </Link>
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
          <h2>{text.moreTitle}</h2>
          <ul>
            {text.more.map(({ icon, name, text: line, path }) => (
              <li key={path}>
                <Link href={path}>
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
            <Link href={start} className="lp-button is-white">
              {text.lockIn}
            </Link>
          </div>
          <img src={still} alt="" loading="lazy" />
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
