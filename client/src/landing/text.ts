import type { IconName } from '../onboarding/paint';
import type { Tip } from './Octopus';
import done from './screens/done.webp';
import focus from './screens/focus.webp';
import pick from './screens/pick.webp';
import quiz from './screens/quiz.webp';

/** Every claim here is something the app does today. The numbers come from the team's own survey of 60 students. */
type Text = {
  menu: { label: string; path: string }[];
  openMenu: string;
  closeMenu: string;
  language: string;
  otherLanguage: string;
  theme: string;
  notifications: string;
  addPost: string;
  profile: string;
  signIn: string;
  dashboard: string;
  /** The middle part is the coloured one. */
  title: [string, string, string];
  intro: string;
  lockIn: string;
  seeSession: string;
  octopus: string;
  /** The hexagons around the octopus, in the order top start, top end, bottom start, bottom end. */
  hexes: { icon: IconName; name: string; path: string }[];
  tips: Record<'hero' | 'survey' | 'session' | 'zed' | 'more' | 'end', Tip[]>;
  surveyTitle: string;
  survey: { percent: number; text: string }[];
  surveyNote: string;
  sessionTitle: string;
  steps: { name: string; text: string; image: string; alt: string }[];
  sessionNote: string;
  zedTitle: string;
  zedText: string;
  zedTry: string;
  chat: { isMine: boolean; text: string }[];
  chatNote: string;
  moreTitle: string;
  more: { icon: IconName; name: string; text: string; path: string }[];
  endTitle: string;
  endText: string;
  watchIntro: string;
  rights: string;
};

const PATHS = ['/start-learning', '/schedule', '/ai-coach', '/challenges', '/leaderboard', '/analytics', '/community'];
const menu = (...labels: string[]) => labels.map((label, index) => ({ label, path: PATHS[index] }));

export const TEXT: Record<'en' | 'ar', Text> = {
  en: {
    menu: menu('Learning', 'Schedule', 'AI coach', 'Challenges', 'Leaderboard', 'Analytics', 'Community'),
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    language: 'Switch to Arabic',
    otherLanguage: 'ع',
    theme: 'Switch between light and dark',
    notifications: 'Notifications',
    addPost: 'New post',
    profile: 'Profile',
    signIn: 'Sign in',
    dashboard: 'Dashboard',
    title: ['Your focus kicks in the moment you are ', 'locked in', '.'],
    intro:
      'Pick a lesson and study it in a full-screen session that notices every time you leave. A short quiz at the end shows what actually stuck.',
    lockIn: 'Lock in',
    seeSession: 'See a session',
    octopus: 'The LockedIn octopus',
    hexes: [
      { icon: 'calendar', name: 'Schedule', path: '/schedule' },
      { icon: 'bolt', name: 'Challenges', path: '/challenges' },
      { icon: 'brain', name: 'AI coach', path: '/ai-coach' },
      { icon: 'people', name: 'Groups', path: '/groups' },
    ],
    tips: {
      hero: [
        { target: 'lp-start', text: 'Start here. One session is 25 minutes.' },
        { target: 'lp-hex-0', text: 'Your whole study plan is in here.' },
        { target: 'lp-hex-1', text: 'Want some competition? Press this.' },
        { target: 'lp-hex-2', text: 'Stuck on something? Ask the coach.' },
        { target: 'lp-hex-3', text: 'Bring your friends and study together.' },
      ],
      survey: [
        { target: 'lp-fact-0', text: 'Press a number and watch the dots.' },
        { target: 'lp-fact-2', text: 'This is why we built LockedIn.' },
      ],
      session: [
        { target: 'lp-step-0', text: 'Press a step to see its screen.' },
        { target: 'lp-step-2', text: 'No quiz, no way out.' },
      ],
      zed: [{ target: 'lp-ask', text: 'Ask ZED anything from here.' }],
      more: [
        { target: 'lp-more-0', text: 'Big subject? Start with this one.' },
        { target: 'lp-more-2', text: 'Exam soon? Make some cards.' },
        { target: 'lp-more-3', text: 'See who is on top right now.' },
      ],
      end: [{ target: 'lp-end-start', text: 'Your turn. Press it.' }],
    },
    surveyTitle: 'We asked 60 students. Most of them are losing the same fight.',
    survey: [
      { percent: 83, text: 'struggle to stay focused' },
      { percent: 76, text: 'blame social media first' },
      { percent: 85, text: 'want a system that helps them study' },
    ],
    surveyNote: 'From our own survey of 60 students.',
    sessionTitle: 'One session, start to finish',
    steps: [
      { name: 'Choose your rhythm', text: '25 minutes on and 5 off, 52 and 17, the Feynman method, or your own timing.', image: pick, alt: 'Choosing a study method' },
      { name: 'Lock in', text: 'The lesson takes the whole screen. Leave it, and the session counts a distraction.', image: focus, alt: 'A locked study session with its timer running' },
      { name: 'Prove it', text: 'A quiz on what you just read. Pass it and the lock opens.', image: quiz, alt: 'A quiz question at the end of a session' },
      { name: 'Collect', text: 'Finished sessions earn XP, and the next level of your plan opens.', image: done, alt: 'A passed quiz with XP awarded' },
    ],
    sessionNote: 'Screens from the app, with sample data.',
    zedTitle: 'Stuck? Ask ZED.',
    zedText: 'ZED is the coach inside LockedIn. It explains in Egyptian Arabic or English, remembers what you find hard, and can move your schedule around when life gets in the way.',
    zedTry: 'Talk to ZED',
    chat: [
      { isMine: true, text: "I don't get Ohm's law at all" },
      { isMine: false, text: 'Think of water in a pipe. Voltage is the push, current is how much water flows, and resistance is how narrow the pipe is.' },
      { isMine: true, text: 'so a narrower pipe means less current?' },
      { isMine: false, text: 'Exactly. That is V = I × R. Want two quick questions on it?' },
    ],
    chatNote: 'Example conversation.',
    moreTitle: 'Eight arms. Plenty to hold.',
    more: [
      { icon: 'calendar', name: 'A plan in 10 levels', text: 'A big subject becomes ten steps, from easy to hard.', path: '/start-learning' },
      { icon: 'lock', name: 'A schedule that moves', text: 'See every session ahead and shift it when you need to.', path: '/schedule' },
      { icon: 'cards', name: 'Flash cards', text: 'Make your own decks and test yourself on them.', path: '/flash-cards' },
      { icon: 'trophy', name: 'Challenges and ranks', text: 'Streaks, badges and a leaderboard worth climbing.', path: '/challenges' },
      { icon: 'people', name: 'Study groups', text: 'Shared tasks and a chat with people who show up.', path: '/groups' },
      { icon: 'brain', name: 'Your progress', text: 'Hours studied and lessons finished, in one place.', path: '/analytics' },
    ],
    endTitle: 'Stay locked in. Build your future.',
    endText: 'Your first session takes 25 minutes.',
    watchIntro: 'Watch the intro',
    rights: 'LockedIn, a student project from Egypt.',
  },
  ar: {
    menu: menu('المذاكرة', 'الجدول', 'المدرب زِد', 'التحديات', 'الترتيب', 'التحليلات', 'المجتمع'),
    openMenu: 'افتح القايمة',
    closeMenu: 'اقفل القايمة',
    language: 'حوّل للإنجليزي',
    otherLanguage: 'EN',
    theme: 'بدّل بين الفاتح والغامق',
    notifications: 'الإشعارات',
    addPost: 'بوست جديد',
    profile: 'البروفايل',
    signIn: 'دخول',
    dashboard: 'لوحة التحكم',
    title: ['تركيزك بيبدأ لحظة ما ', 'تقفل على التشتيت', '.'],
    intro: 'اختار درس، وذاكره في جلسة بشاشة كاملة بتلاحظ كل مرة تخرج منها. وفي الآخر اختبار قصير يوريك إيه اللي ثبت فعلًا.',
    lockIn: 'اقفل وابدأ',
    seeSession: 'شوف شكل الجلسة',
    octopus: 'أخطبوط LockedIn',
    hexes: [
      { icon: 'calendar', name: 'الجدول', path: '/schedule' },
      { icon: 'bolt', name: 'التحديات', path: '/challenges' },
      { icon: 'brain', name: 'المدرب زِد', path: '/ai-coach' },
      { icon: 'people', name: 'المجموعات', path: '/groups' },
    ],
    tips: {
      hero: [
        { target: 'lp-start', text: 'ابدأ من هنا. الجلسة 25 دقيقة.' },
        { target: 'lp-hex-0', text: 'خطة مذاكرتك كلها هنا.' },
        { target: 'lp-hex-1', text: 'بتحب المنافسة؟ دوس هنا.' },
        { target: 'lp-hex-2', text: 'وقفت في حاجة؟ اسأل المدرب.' },
        { target: 'lp-hex-3', text: 'هات صحابك وذاكروا سوا.' },
      ],
      survey: [
        { target: 'lp-fact-0', text: 'دوس على رقم وبص على النقط.' },
        { target: 'lp-fact-2', text: 'عشان كده عملنا LockedIn.' },
      ],
      session: [
        { target: 'lp-step-0', text: 'دوس على خطوة وشوف شاشتها.' },
        { target: 'lp-step-2', text: 'من غير الاختبار مفيش خروج.' },
      ],
      zed: [{ target: 'lp-ask', text: 'اسأل زِد أي حاجة من هنا.' }],
      more: [
        { target: 'lp-more-0', text: 'المادة كبيرة؟ ابدأ بدي.' },
        { target: 'lp-more-2', text: 'الامتحان قرب؟ اعمل كروت.' },
        { target: 'lp-more-3', text: 'شوف مين في الصدارة دلوقتي.' },
      ],
      end: [{ target: 'lp-end-start', text: 'دورك. دوس.' }],
    },
    surveyTitle: 'سألنا 60 طالب. أغلبهم بيخسروا نفس المعركة.',
    survey: [
      { percent: 83, text: 'بيعانوا عشان يركزوا' },
      { percent: 76, text: 'شايفين السوشيال هو السبب الأول' },
      { percent: 85, text: 'عايزين نظام يساعدهم يذاكروا' },
    ],
    surveyNote: 'من استبيان عملناه بنفسنا على 60 طالب.',
    sessionTitle: 'جلسة واحدة، من الأول للآخر',
    steps: [
      { name: 'اختار إيقاعك', text: '25 دقيقة و5 راحة، أو 52 و17، أو طريقة فاينمان، أو وقت على مزاجك.', image: pick, alt: 'اختيار طريقة المذاكرة' },
      { name: 'اقفل', text: 'الدرس بياخد الشاشة كلها. لو خرجت، الجلسة بتحسبها تشتيت.', image: focus, alt: 'جلسة مذاكرة مقفولة والتايمر شغال' },
      { name: 'اثبت إنك فهمت', text: 'اختبار على اللي لسه قاريه. عدّيه والقفل يتفتح.', image: quiz, alt: 'سؤال في آخر الجلسة' },
      { name: 'خد نقطك', text: 'كل جلسة تخلصها بتكسب XP، والمستوى اللي بعده في خطتك بيتفتح.', image: done, alt: 'اختبار ناجح ونقاط XP' },
    ],
    sessionNote: 'شاشات من التطبيق نفسه، ببيانات تجربة.',
    zedTitle: 'وقفت قدام حاجة؟ اسأل زِد.',
    zedText: 'زِد هو المدرب اللي جوه LockedIn. بيشرح بالمصري أو بالإنجليزي، ويفتكر إيه اللي بيصعب عليك، ويعدّل جدولك لما الدنيا تزحم.',
    zedTry: 'كلّم زِد',
    chat: [
      { isMine: true, text: 'أنا مش فاهم قانون أوم خالص' },
      { isMine: false, text: 'تخيّل مية ماشية في ماسورة. الجهد هو ضغط المية، والتيار هو كمية المية اللي بتعدي، والمقاومة هي ضيق الماسورة.' },
      { isMine: true, text: 'يعني لو الماسورة أضيق التيار يقل؟' },
      { isMine: false, text: 'بالظبط، وده معنى الجهد = التيار × المقاومة. تحب سؤالين عليه؟' },
    ],
    chatNote: 'محادثة للتوضيح.',
    moreTitle: 'تمن دراعات، وكلهم مشغولين عشانك.',
    more: [
      { icon: 'calendar', name: 'خطة من 10 مستويات', text: 'المادة الكبيرة بتبقى عشر خطوات، من السهل للصعب.', path: '/start-learning' },
      { icon: 'lock', name: 'جدول بيتحرك معاك', text: 'شوف كل جلساتك الجاية، وعدّلها وقت ما تحتاج.', path: '/schedule' },
      { icon: 'cards', name: 'كروت مراجعة', text: 'اعمل مجموعاتك بنفسك واختبر نفسك فيها.', path: '/flash-cards' },
      { icon: 'trophy', name: 'تحديات وترتيب', text: 'سلسلة أيام وشارات وترتيب يستاهل تطلعه.', path: '/challenges' },
      { icon: 'people', name: 'مجموعات مذاكرة', text: 'مهام مشتركة وشات مع ناس بتيجي فعلًا.', path: '/groups' },
      { icon: 'brain', name: 'تقدمك', text: 'ساعات مذاكرتك والدروس اللي خلصتها في مكان واحد.', path: '/analytics' },
    ],
    endTitle: 'خليك مركز، وابني مستقبلك.',
    endText: 'أول جلسة ليك 25 دقيقة بس.',
    watchIntro: 'شوف المقدمة',
    rights: 'LockedIn، مشروع طلابي من مصر.',
  },
};
