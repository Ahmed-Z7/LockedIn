import { useEffect, useRef } from 'react';
import { STAT_PAINTERS, type StatKind } from './statPainters';

type Stat = { figure: string; unit: string; title: string; text: string; source: string; link: string };

const STATS: Record<StatKind, Stat> = {
  attention: {
    figure: '47',
    unit: 'ثانية',
    title: 'ده متوسط تركيزنا على شاشة واحدة قبل ما ننط على غيرها.',
    text: 'في 2004 كان دقيقتين ونص. تركيزنا على الشاشة خسر أكتر من تلتين وقته.',
    source: 'د. جلوريا مارك، جامعة كاليفورنيا في إرفاين',
    link: 'https://ics.uci.edu/2023/01/12/cnn-your-attention-span-is-shrinking-studies-say-heres-how-to-stay-focused/',
  },
  brain: {
    figure: '98,299',
    unit: 'مشارك في 71 دراسة',
    title: 'كل ما الفيديوهات القصيرة بتزيد، التركيز وضبط النفس بيقلّوا.',
    text: 'ده ارتباط ظهر في مراجعة كبيرة للأبحاث، ولسه مش إثبات إن السحب هو السبب. بس الناس سمّته خلاص: Brain Rot، كلمة سنة 2024 عند أكسفورد.',
    source: 'Psychological Bulletin 2025، وOxford University Press',
    link: 'https://www.psypost.org/large-meta-analysis-links-tiktok-and-instagram-reels-to-poorer-cognitive-and-mental-health/',
  },
  egypt: {
    figure: '57.5',
    unit: 'مليون حساب',
    title: 'المشكلة مش في كام طالب. دي في إيد نص مصر تقريبًا.',
    text: 'حسابات السوشيال في مصر بتساوي 47.7% من عدد السكان، وكل حساب فيهم وراه فيديو جاي بعده فيديو.',
    source: 'DataReportal، أكتوبر 2026. الحساب مش شرط يكون شخص مختلف',
    link: 'https://datareportal.com/reports/digital-2027-egypt',
  },
  class: {
    figure: '65%',
    unit: 'من الطلاب',
    title: 'في فصل فيه 20 طالب، 13 جهازهم بيشتتهم في حصة الرياضيات.',
    text: 'ده متوسط دول OECD، في بعض الحصص على الأقل. ولما سألنا إحنا 60 طالب، 83% قالوا إنهم بيعانوا من التركيز، و76% قالوا السوشيال هو السبب الأول.',
    source: 'PISA 2022 من OECD، واستبيان فريق LockedIn',
    link: 'https://edweek.org/leadership/digital-distractions-in-class-linked-to-lower-academic-performance/2023/12',
  },
};

export default function StatStep({ kind, calm }: { kind: StatKind; calm: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { figure, unit, title, text, source, link } = STATS[kind];

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const paintStat = STAT_PAINTERS[kind];
    const started = performance.now();
    let frame = 0;
    const paint = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      const { clientWidth: width, clientHeight: height } = element;
      if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      paintStat(context, width, height, calm ? 7 : (performance.now() - started) / 1000);
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [kind, calm]);

  return (
    <section className={`li-stat is-${kind}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="li-stat-copy">
        <p className="li-figure">
          <b dir="ltr">{figure}</b> <span>{unit}</span>
        </p>
        <h1>{title}</h1>
        <p>{text}</p>
        <a className="li-source" href={link} target="_blank" rel="noreferrer">
          المصدر: {source}
        </a>
      </div>
    </section>
  );
}
