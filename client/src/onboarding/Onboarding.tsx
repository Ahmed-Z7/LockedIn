import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { FEATURES } from './features';
import logoLight from './logo-light.png';
import flatOctopus from './octopus-flat.webp';
import { OctopusStage, type StagePhase } from './OctopusStage';
import SolutionStep from './SolutionStep';
import { playCut, playGather, playLock, playSwipe, playTap, setMuted, startSound } from './sound';
import StatStep from './StatStep';
import VideoStep from './VideoStep';
import './onboarding.css';

type Step = 'start' | 'attention' | 'brain' | 'egypt' | 'class' | 'solution' | 'video';
const STEPS: Step[] = ['start', 'attention', 'brain', 'egypt', 'class', 'solution', 'video'];

const CHAPTERS: { label: string; steps: Step[] }[] = [
  { label: 'البداية', steps: ['start'] },
  { label: 'المشكلة', steps: ['attention', 'brain', 'egypt', 'class'] },
  { label: 'الحل', steps: ['solution'] },
  { label: 'الفيديو', steps: ['video'] },
];

/** Moments of the opening. The first one waits for a tap, which also unlocks sound. */
type Moment = 'gate' | 'feed' | 'overload' | 'dark' | 'form' | 'ready' | 'lock' | 'dive';

const FEATURE_MS = 4500;
/** Same length as the .is-leaving transition. */
const LEAVE_MS = 500;

const stepFromHash = (): Step => STEPS.find((name) => `#${name}` === window.location.hash) ?? 'start';

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reels and minutes that went by, racing up while the visitor watches. */
function LostTime({ isFast }: { isFast: boolean }) {
  const [reels, setReels] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => {
      setReels((count) => count + (isFast ? 5 : 1));
      playSwipe();
    }, isFast ? 90 : 420);
    return () => clearInterval(timer);
  }, [isFast]);
  // One and a half minutes for each video, starting at eight in the evening.
  const minutes = 20 * 60 + Math.round(reels * 1.5);
  const clock = `${Math.floor(minutes / 60) % 24}:${String(minutes % 60).padStart(2, '0')}`;
  return (
    <div className="li-lost" aria-hidden="true">
      <p>
        <b dir="ltr">{clock}</b> الساعة
      </p>
      <p>
        <b dir="ltr">{reels}</b> فيديو
      </p>
    </div>
  );
}

type Props = {
  /** The visitor finished or skipped. The page behind takes over. */
  onDone: () => void;
};

/** The story a first-time visitor sees before the landing page. */
export default function Onboarding({ onDone }: Props) {
  const [step, setStep] = useState<Step>(stepFromHash);
  const index = STEPS.indexOf(step);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<OctopusStage | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasNo3d, setHasNo3d] = useState(false);
  const [moment, setMoment] = useState<Moment>('gate');
  const [picked, setPicked] = useState(0);
  const [hasPicked, setHasPicked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [calm] = useState(prefersCalm);
  useEffect(() => {
    const follow = () => setStep(stepFromHash());
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, []);

  const go = useCallback((target: Step) => {
    window.history.pushState(null, '', target === 'start' ? window.location.pathname : `#${target}`);
    setStep(target);
  }, []);

  const leave = useCallback(() => {
    setIsLeaving(true);
    setTimeout(onDone, calm ? 0 : LEAVE_MS);
  }, [onDone, calm]);

  // One 3D scene for the whole visit, created once.
  useEffect(() => {
    if (!canvas.current) return;
    let scene: OctopusStage;
    try {
      scene = new OctopusStage(canvas.current, calm);
    } catch {
      setHasNo3d(true);
      setIsReady(true);
      return;
    }
    stage.current = scene;
    scene.onPhaseEnd = (phase) => {
      if (phase === 'form') setMoment('ready');
    };
    scene.resize();
    // The gate shows first; compiling the materials then does not hold up the page.
    const timer = setTimeout(() => {
      scene.prepare();
      setIsReady(true);
    }, 60);
    window.addEventListener('resize', scene.resize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', scene.resize);
      scene.dispose();
      stage.current = null;
    };
  }, [calm]);

  useEffect(() => {
    const scene = stage.current;
    if (!scene || !isReady) return;
    const phase: StagePhase = step === 'start' ? moment : step === 'solution' ? step : 'hidden';
    scene.setPhase(phase);
    if (phase !== 'hidden') scene.start();
  }, [step, moment, isReady]);

  useEffect(() => stage.current?.pick(picked), [picked, isReady]);

  // The octopus shows its features one by one until the visitor takes over.
  useEffect(() => {
    if (step !== 'solution' || hasPicked || calm) return;
    const timer = setInterval(() => setPicked((value) => (value + 1) % FEATURES.length), FEATURE_MS);
    return () => clearInterval(timer);
  }, [step, hasPicked, calm]);

  // The opening plays by itself between the first tap and the lock.
  useEffect(() => {
    if (step !== 'start') return;
    if (moment === 'dark') playCut();
    if (moment === 'form') playGather();
    if (moment === 'lock') playLock();
    if (moment === 'dive') {
      const timer = setTimeout(() => go('attention'), 800);
      return () => clearTimeout(timer);
    }
    const following: Partial<Record<Moment, [Moment, number]>> = {
      feed: ['overload', 4200],
      overload: ['dark', 3400],
      dark: ['form', 4200],
      // Without 3D nothing reports that the octopus is complete.
      ...(hasNo3d ? { form: ['ready', 1200] as [Moment, number] } : {}),
    };
    const next = following[moment];
    if (!next) return;
    const timer = setTimeout(() => setMoment(next[0]), next[1]);
    return () => clearTimeout(timer);
  }, [step, moment, hasNo3d, go]);

  const isLast = index === STEPS.length - 1;

  const toggleSound = () => {
    startSound();
    setMuted(!isMuted);
    setIsMuted(!isMuted);
  };

  const forward = () => {
    startSound();
    if (step === 'start') {
      if (moment === 'ready') setMoment('lock');
      else if (moment === 'lock') setMoment('dive');
      else setMoment('ready');
      return;
    }
    playTap();
    if (isLast) leave();
    else go(STEPS[index + 1]);
  };

  const back = () => {
    if (index === 1) setMoment('ready');
    go(STEPS[index - 1]);
  };

  const canDrag = (step === 'start' && (moment === 'ready' || moment === 'lock')) || step === 'solution';
  const isOpening = step === 'start' && !['ready', 'lock', 'gate'].includes(moment);
  const nextLabel =
    step === 'start'
      ? moment === 'ready'
        ? 'اقفل على التشتيت'
        : 'شوف المشكلة قد إيه'
      : isLast
        ? 'ادخل LockedIn'
        : ({ class: 'شوف الحل', solution: 'شوف الفيديو' } as Partial<Record<Step, string>>)[step] ?? 'التالي';

  const drag = {
    onPointerDown: (event: PointerEvent) => canDrag && stage.current?.grab(event.clientX, event.clientY),
    onPointerMove: (event: PointerEvent) => stage.current?.watch(event.clientX, event.clientY),
    onPointerUp: () => stage.current?.release(),
    onPointerLeave: () => stage.current?.release(),
    onPointerCancel: () => stage.current?.release(),
  };

  return (
    <div dir="rtl" lang="ar" className={`li ${isLeaving ? 'is-leaving' : ''} at-${step} moment-${moment} ${canDrag ? 'can-drag' : ''}`} {...drag}>
      <canvas ref={canvas} className="li-stage" aria-hidden="true" />
      {hasNo3d && (step === 'solution' || (step === 'start' && ['gate', 'form', 'ready', 'lock'].includes(moment))) && (
        <img className="li-flat" src={flatOctopus} alt="أخطبوط LockedIn" />
      )}

      <header className="li-top">
        <img className="li-brand" src={logoLight} alt="LockedIn" />
        <div>
          <button type="button" className="li-skip" onClick={leave}>
            تخطي المقدمة
          </button>
        <button type="button" className="li-icon-button" onClick={toggleSound} aria-label={isMuted ? 'شغّل الصوت' : 'اكتم الصوت'}>
          {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        </div>
      </header>

      <main key={step} className="li-main">
        {step === 'start' && (
          <section className="li-opening">
            {moment === 'gate' && (
              <div className="li-gate">
                <img src={logoLight} alt="LockedIn" />
                <div>
                  <h1>آخر مرة ركّزت ساعة كاملة، كانت إمتى؟</h1>
                  <button
                    type="button"
                    className="li-button"
                    disabled={!isReady}
                    onClick={() => {
                      startSound();
                      setMoment('feed');
                    }}
                  >
                    {isReady ? 'ابدأ التجربة' : 'ثواني'}
                  </button>
                  <p>الأحسن تشغّل الصوت</p>
                </div>
              </div>
            )}
            {moment === 'feed' && <h1 className="li-line">"سحبة واحدة كمان وهقوم أذاكر."</h1>}
            {moment === 'overload' && <h1 className="li-line is-loud">كمان واحدة. كمان واحدة. كمان واحدة.</h1>}
            {(moment === 'feed' || moment === 'overload') && <LostTime isFast={moment === 'overload'} />}
            {moment === 'dark' && (
              <h1 className="li-line is-still">
                المشكلة مش في ذكاءك.
                <br />
                <span>المشكلة في انتباهك.</span>
              </h1>
            )}
            {(moment === 'ready' || moment === 'lock') && (
              <h1 key={moment} className="li-headline">
                {moment === 'ready' ? 'اللي سرق انتباهك له ألف إيد. إحنا جبنالك تمانية.' : 'اتقفل. من هنا التركيز بيبدأ.'}
              </h1>
            )}
          </section>
        )}
        {(step === 'attention' || step === 'brain' || step === 'egypt' || step === 'class') && <StatStep kind={step} calm={calm} />}
        {step === 'solution' && (
          <SolutionStep
            picked={picked}
            onPick={(value) => {
              setHasPicked(true);
              setPicked(value);
            }}
          />
        )}
        {step === 'video' && <VideoStep />}
      </main>

      {!(step === 'start' && moment === 'gate') && (
        <nav className={`li-nav ${isOpening ? 'is-quiet' : ''}`} aria-label="خطوات التجربة">
          {index > 0 ? (
            <button type="button" className="li-back" onClick={back}>
              <ArrowRight size={18} /> <span>رجوع</span>
            </button>
          ) : (
            <span className="li-back is-empty" />
          )}
          <ol>
            {CHAPTERS.map((chapter) => (
              <li
                key={chapter.label}
                className={chapter.steps.includes(step) ? 'is-now' : STEPS.indexOf(chapter.steps[0]) < index ? 'is-past' : ''}
                aria-current={chapter.steps.includes(step) ? 'step' : undefined}
              >
                {chapter.label}
              </li>
            ))}
          </ol>
          {isOpening ? (
            <button type="button" className="li-back" onClick={forward}>
              <span>تخطي</span> <ArrowLeft size={18} />
            </button>
          ) : (
            <button type="button" className="li-button" onClick={forward}>
              {nextLabel} <ArrowLeft size={18} />
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
