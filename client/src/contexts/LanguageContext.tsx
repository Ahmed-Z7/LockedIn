import { DirectionProvider } from '@radix-ui/react-direction';
import React, { createContext, useCallback, useContext, useState, useEffect, ReactNode } from 'react';

type Language = 'en' | 'ar-eg';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  /** The words saved here under a key, for text that several places share. */
  t: (key: string) => string;
  /** Picks between simple English (A2 to B1) and Egyptian Arabic, for text used in one place. */
  say: (en: string, ar: string) => string;
  /** For dates and numbers. Digits stay 0-9 in both languages. */
  locale: string;
  isAr: boolean;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    // NAV
    'nav.learning': 'Study',
    'nav.schedule': 'Schedule',
    'nav.leaderboard': 'Ranking',
    'nav.aicoach': 'AI coach',
    'nav.challenges': 'Challenges',
    'nav.analytics': 'Progress',
    'nav.community': 'Community',
    'nav.dashboard': 'Home',
    'nav.getstarted': 'Start now',
    'nav.flashcards': 'Flash cards',
    'nav.newpost': 'New post',
    'nav.profile': 'Profile',
    'nav.notifications': 'Notifications',
    'nav.openmenu': 'Open menu',
    'nav.closemenu': 'Close menu',
    // PROFILE
    'profile.settings.language': 'Language',
    'profile.settings.lang_en': 'English',
    'profile.settings.lang_ar': 'Egyptian Arabic',
    // DASHBOARD
    'dash.hello': 'Hello',
    'dash.subtitle': 'Ready to study today?',
    'dash.hero.title': 'Study better with AI',
    'dash.hero.subtitle': 'Add your files, and LockedIn makes a study plan for you in seconds.',
    'dash.start': 'Start studying',
    'dash.schedule': 'See my schedule',
    'dash.stats.users': 'Students',
    'dash.stats.success': 'Success',
    'dash.stats.ai': 'AI help',
    'dash.streak': 'Days in a row',
    'dash.sessions': 'Sessions done',
    'dash.xp': 'XP',
    'dash.challenges': 'Challenges',
    'dash.view_all': 'See all',
    'dash.weekly': 'My study plan',
    'dash.sessions_of': 'of',
    'dash.sessions_done': 'sessions done',
    'dash.no_goals': 'You have no study plan yet.',
    'dash.plan_done': 'of your plan is done',
    'dash.rankings': 'See the ranking',
    'dash.rankings_sub': 'What is your place among the other students?',
    // CHALLENGES
    'chall.badge': 'Win XP',
    'chall.title': 'Challenges',
    'chall.subtitle': 'Go up, one step at a time',
    'chall.desc': 'Study every day, finish challenges and win XP.',
    'chall.in_progress': 'Started',
    'chall.mastered': 'Done',
    'chall.all': 'All',
    'chall.progress': 'Your progress',
    'chall.xp': 'You win',
    'chall.difficulty': 'Level',
    'chall.reinforce': 'Keep going',
    'chall.mastered_btn': 'Done',
    'chall.empty': 'There are no challenges here.',
    // AI COACH
    'ai.title': 'ZED, your AI coach',
    'ai.online': 'Online',
    'ai.history': 'Your chats',
    'ai.new': 'New chat',
    'ai.training': 'Settings',
    'ai.recent': 'Last chats',
    'ai.no_history': 'No chats yet.',
    'ai.knowledge': 'Your XP',
    'ai.input': 'Ask ZED anything...',
    'ai.syncing': 'ZED is thinking...',
    'ai.study_night': 'I study at night',
    'ai.exam': 'Exam in 3 days',
    'ai.easier': 'Make it easier',
    'ai.weekend': 'More at the weekend',
    'ai.review': 'More review',
    'ai.welcome': 'Hi! I am ZED, your AI coach. Ask me anything.',
    'ai.welcome_back': 'Hi again! What do you want to study?',
    'ai.learned': 'ZED learned something new about you.',
    'ai.synced': 'Done.',
    'ai.error': "I couldn't answer. Check your internet and try again.",
    'ai.new_thread': 'New chat started.',
    'ai.error_new': "We couldn't start a new chat. Try again.",
    'ai.purged': 'Chat deleted.',
    'ai.error_purge': "We couldn't delete the chat. Try again.",
    'ai.renamed': 'Name changed.',
    'ai.error_rename': "We couldn't change the name. Try again.",
    'ai.updated': 'Settings saved.',
    'ai.error_update': "We couldn't save the settings. Try again.",
    'ai.memory_removed': 'ZED forgot it.',
    'ai.error_remove': "We couldn't remove it. Try again.",
    // TOUR
    'tour.welcome.title': 'Welcome to LockedIn',
    'tour.welcome.text': 'Come with me for a quick look. Seven short stops, and you will know where everything is.',
    'tour.start.title': 'Start here',
    'tour.start.text': 'Press this button when you have something new to study.',
    'tour.upload.title': 'Add your file',
    'tour.upload.text': 'Add your notes or a PDF here, and get a study plan with 10 levels.',
    'tour.schedule.title': 'Your plan is here',
    'tour.schedule.text': 'Every level has its own time. Start a focus session, or take an exam on it.',
    'tour.coach.title': 'Need help? Ask ZED',
    'tour.coach.text': 'Ask your AI coach a question, in Egyptian Arabic or English.',
    'tour.challenges.title': 'Win XP with challenges',
    'tour.challenges.text': 'Choose a type of challenge. You win XP for every one you finish.',
    'tour.community.title': 'Study with other people',
    'tour.community.text': 'Read the posts, join a study group, or write to a friend.',
    'tour.progress.title': 'See how you get better',
    'tour.progress.text': 'Your days, sessions and XP are always here. Ready for your first session?',
    'tour.begin': 'Show me',
    'tour.skip': 'Skip',
    'tour.back': 'Back',
    'tour.next': 'Next',
    'tour.finish': 'Start studying',
    'tour.close': 'Close the tour',
    'tour.replay': 'Take the tour',
  },
  'ar-eg': {
    // NAV
    'nav.learning': 'المذاكرة',
    'nav.schedule': 'الجدول',
    'nav.leaderboard': 'الترتيب',
    'nav.aicoach': 'المدرب زِد',
    'nav.challenges': 'التحديات',
    'nav.analytics': 'تقدمك',
    'nav.community': 'المجتمع',
    'nav.dashboard': 'الرئيسية',
    'nav.getstarted': 'ابدأ دلوقتي',
    'nav.flashcards': 'كروت المراجعة',
    'nav.newpost': 'بوست جديد',
    'nav.profile': 'البروفايل',
    'nav.notifications': 'الإشعارات',
    'nav.openmenu': 'افتح القايمة',
    'nav.closemenu': 'اقفل القايمة',
    // PROFILE
    'profile.settings.language': 'اللغة',
    'profile.settings.lang_en': 'إنجليزي',
    'profile.settings.lang_ar': 'عامية مصرية',
    // DASHBOARD
    'dash.hello': 'أهلًا',
    'dash.subtitle': 'جاهز تذاكر النهارده؟',
    'dash.hero.title': 'ذاكر أحسن مع الـAI',
    'dash.hero.subtitle': 'ارفع ملفاتك، وLockedIn يعملك خطة مذاكرة في ثواني.',
    'dash.start': 'ابدأ مذاكرة',
    'dash.schedule': 'شوف جدولي',
    'dash.stats.users': 'طالب',
    'dash.stats.success': 'نجاح',
    'dash.stats.ai': 'مساعدة الـAI',
    'dash.streak': 'أيام ورا بعض',
    'dash.sessions': 'جلسات خلصت',
    'dash.xp': 'XP',
    'dash.challenges': 'التحديات',
    'dash.view_all': 'شوف الكل',
    'dash.weekly': 'خطة مذاكرتي',
    'dash.sessions_of': 'من',
    'dash.sessions_done': 'جلسة خلصت',
    'dash.no_goals': 'لسه ماعندكش خطة مذاكرة.',
    'dash.plan_done': 'من خطتك خلصت',
    'dash.rankings': 'شوف الترتيب',
    'dash.rankings_sub': 'إنت فين وسط باقي الطلبة؟',
    // CHALLENGES
    'chall.badge': 'اكسب XP',
    'chall.title': 'التحديات',
    'chall.subtitle': 'خطوة خطوة لفوق',
    'chall.desc': 'ذاكر كل يوم، وخلّص التحديات، واكسب XP.',
    'chall.in_progress': 'بدأتها',
    'chall.mastered': 'خلصت',
    'chall.all': 'الكل',
    'chall.progress': 'وصلت لفين',
    'chall.xp': 'هتكسب',
    'chall.difficulty': 'الصعوبة',
    'chall.reinforce': 'كمّل',
    'chall.mastered_btn': 'خلص',
    'chall.empty': 'مفيش تحديات هنا.',
    // AI COACH
    'ai.title': 'زِد، مدربك الذكي',
    'ai.online': 'متصل',
    'ai.history': 'محادثاتك',
    'ai.new': 'محادثة جديدة',
    'ai.training': 'الإعدادات',
    'ai.recent': 'آخر المحادثات',
    'ai.no_history': 'مفيش محادثات لسه.',
    'ai.knowledge': 'الـXP بتاعك',
    'ai.input': 'اسأل زِد أي حاجة...',
    'ai.syncing': 'زِد بيفكر...',
    'ai.study_night': 'بذاكر بالليل',
    'ai.exam': 'امتحان بعد 3 أيام',
    'ai.easier': 'خففه شوية',
    'ai.weekend': 'أكتر في الويك إند',
    'ai.review': 'مراجعة أكتر',
    'ai.welcome': 'أهلًا! أنا زِد، مدربك الذكي. اسألني أي حاجة.',
    'ai.welcome_back': 'أهلًا بيك تاني! عايز تذاكر إيه؟',
    'ai.learned': 'زِد عرف عنك حاجة جديدة.',
    'ai.synced': 'تمام.',
    'ai.error': 'ماقدرتش أرد. اتأكد من النت وجرب تاني.',
    'ai.new_thread': 'بدأنا محادثة جديدة.',
    'ai.error_new': 'ماقدرناش نبدأ محادثة جديدة. جرب تاني.',
    'ai.purged': 'المحادثة اتمسحت.',
    'ai.error_purge': 'المحادثة ماتمسحتش. جرب تاني.',
    'ai.renamed': 'الاسم اتغير.',
    'ai.error_rename': 'الاسم ماتغيرش. جرب تاني.',
    'ai.updated': 'الإعدادات اتحفظت.',
    'ai.error_update': 'الإعدادات ماتحفظتش. جرب تاني.',
    'ai.memory_removed': 'زِد نسيها.',
    'ai.error_remove': 'ماتشالتش. جرب تاني.',
    // TOUR
    'tour.welcome.title': 'أهلًا بيك في LockedIn',
    'tour.welcome.text': 'تعالى معايا نلف لفة سريعة. سبع وقفات صغيرة، وهتعرف كل حاجة فين.',
    'tour.start.title': 'ابدأ من هنا',
    'tour.start.text': 'دوس على الزرار ده لما يكون عندك حاجة جديدة تذاكرها.',
    'tour.upload.title': 'ارفع ملفك',
    'tour.upload.text': 'ارفع ملخصاتك أو PDF هنا، وخد خطة مذاكرة من 10 مستويات.',
    'tour.schedule.title': 'خطتك هنا',
    'tour.schedule.text': 'كل مستوى ليه وقته. ابدأ جلسة تركيز، أو امتحن نفسك فيه.',
    'tour.coach.title': 'وقفت في حاجة؟ اسأل زِد',
    'tour.coach.text': 'اسأل مدربك الذكي أي سؤال، بالمصري أو بالإنجليزي.',
    'tour.challenges.title': 'اكسب XP من التحديات',
    'tour.challenges.text': 'اختار نوع التحدي. كل واحد تخلصه بتكسب عليه XP.',
    'tour.community.title': 'ذاكر مع ناس تانية',
    'tour.community.text': 'اقرا البوستات، أو انضم لمجموعة مذاكرة، أو كلّم صاحبك.',
    'tour.progress.title': 'شوف نفسك وإنت بتتحسن',
    'tour.progress.text': 'أيامك وجلساتك والـXP بتوعك دايمًا هنا. جاهز لأول جلسة؟',
    'tour.begin': 'يلا بينا',
    'tour.skip': 'عدّي',
    'tour.back': 'رجوع',
    'tour.next': 'اللي بعده',
    'tour.finish': 'ابدأ مذاكرة',
    'tour.close': 'اقفل الجولة',
    'tour.replay': 'لفة في الموقع',
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const readLanguage = (): Language => (localStorage.getItem('lockedin_lang') === 'ar-eg' ? 'ar-eg' : 'en');

/** `say` for code outside components. Components take it from `useLanguage`, so they redraw when the language changes. */
export const say = (en: string, ar: string) => (readLanguage() === 'ar-eg' ? ar : en);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readLanguage);

  const isAr = language === 'ar-eg';

  const setLanguage = (lang: Language) => {
    localStorage.setItem('lockedin_lang', lang);
    setLanguageState(lang);
  };

  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.documentElement.lang = isAr ? 'ar' : 'en';
  }, [isAr]);

  const t = (key: string) => {
    return translations[language][key] || translations['en'][key] || key;
  };

  const sayNow = useCallback((en: string, ar: string) => (isAr ? ar : en), [isAr]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, say: sayNow, locale: isAr ? 'ar-EG-u-nu-latn' : 'en-GB', isAr }}>
      <DirectionProvider dir={isAr ? 'rtl' : 'ltr'}>{children}</DirectionProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
