import { say } from '@/contexts/LanguageContext';

type Pair = [en: string, ar: string];

/** Challenge and badge names as the database holds them, and the easy words students see. */
const NAMES: Record<string, Pair> = {
  // Study time
  'First Hour': ['First hour', 'أول ساعة'],
  'Half Day Grind': ['3 hours', '3 ساعات'],
  Grinder: ['3 hours', '3 ساعات'],
  'Full Day Scholar': ['8 hours', '8 ساعات'],
  Scholar: ['8 hours', '8 ساعات'],
  'Marathon Learner': ['Long run', 'نفس طويل'],
  'Dedicated Student': ['Serious student', 'طالب مجتهد'],
  'Century Club': ['100 hours', '100 ساعة'],
  Century: ['100 hours', '100 ساعة'],
  'Double Century': ['200 hours', '200 ساعة'],
  'Hyper Focus': ['300 hours', '300 ساعة'],
  'Master Learner': ['400 hours', '400 ساعة'],
  'Neural Titan': ['500 hours', '500 ساعة'],
  Titan: ['500 hours', '500 ساعة'],
  // Streak
  '3-Day Fire': ['3 days', '3 أيام'],
  'Fire Starter': ['3 days', '3 أيام'],
  'One Week Warrior': ['One week', 'أسبوع'],
  'Weekly Warrior': ['One week', 'أسبوع'],
  'Two Week Champion': ['Two weeks', 'أسبوعين'],
  Champion: ['Two weeks', 'أسبوعين'],
  '21-Day Habit': ['A new habit', 'عادة جديدة'],
  'Habit Forged': ['A new habit', 'عادة جديدة'],
  'Month Lock': ['One month', 'شهر'],
  'Persistent Fire': ['45 days', '45 يوم'],
  Persistent: ['45 days', '45 يوم'],
  'Legendary Streak': ['Two months', 'شهرين'],
  Legendary: ['Two months', 'شهرين'],
  'Quarter Year Focus': ['Three months', '3 شهور'],
  'Quarter Year': ['Three months', '3 شهور'],
  Unstoppable: ['Four months', '4 شهور'],
  'Half Year God': ['Half a year', 'نص سنة'],
  'Solar Orbit': ['One full year', 'سنة كاملة'],
  'Relentless Discipline': ['Two weeks', 'أسبوعين'],
  // Focus
  'Focus Initiator': ['First focus', 'أول تركيز'],
  Initiate: ['First focus', 'أول تركيز'],
  'Deep Work Starter': ['Good start', 'بداية حلوة'],
  'Deep Worker': ['Good start', 'بداية حلوة'],
  'Flow State': ['Full focus', 'تركيز كامل'],
  'Distraction Slayer': ['No more phone', 'الموبايل بعيد'],
  Slayer: ['No more phone', 'الموبايل بعيد'],
  'Locked In': ['Locked in', 'مقفول على المذاكرة'],
  'Iron Mind': ['Strong mind', 'دماغ حديد'],
  'Century Focus': ['100 sessions', '100 جلسة'],
  'Zero Distractions': ['Nothing stops you', 'مفيش حاجة توقفك'],
  'Absolute Zen': ['Quiet mind', 'دماغ رايقة'],
  'Monk Mode': ['300 sessions', '300 جلسة'],
  Transcendence: ['Focus hero', 'بطل التركيز'],
  'Deep Work Master': ['Focus master', 'أستاذ التركيز'],
  // Consistency
  'First Steps': ['First steps', 'أول خطوات'],
  'Routine Builder': ['Your own routine', 'روتين ليك'],
  'Committed Learner': ['You keep going', 'مكمّل'],
  Committed: ['You keep going', 'مكمّل'],
  'Disciplined Scholar': ['Every day', 'كل يوم'],
  Disciplined: ['Every day', 'كل يوم'],
  'Routine Master': ['Routine master', 'أستاذ الروتين'],
  'System Machine': ['Study machine', 'ماكينة مذاكرة'],
  Machine: ['Study machine', 'ماكينة مذاكرة'],
  'Study Engine': ['150 sessions', '150 جلسة'],
  'Consistency God': ['You never stop', 'مابتوقفش'],
  'Ceaseless Learner': ['Always learning', 'دايمًا بتتعلم'],
  Indefatigable: ['Never tired', 'مابتتعبش'],
  Apotheosis: ['1000 sessions', '1000 جلسة'],
  'Neural Onboarding': ['First session', 'أول جلسة'],
  'Night Owl Sync': ['Night student', 'بتاع السهر'],
  // AI coach
  'AI First Timer': ['Hello, ZED', 'أهلًا يا زِد'],
  'AI Pioneer': ['Hello, ZED', 'أهلًا يا زِد'],
  'Neural Connector': ['10 messages', '10 رسايل'],
  'Neural Link': ['Level 10', 'مستوى 10'],
  'AI Collaborator': ['Friend of ZED', 'صاحب زِد'],
  'AI Collab': ['Friend of ZED', 'صاحب زِد'],
  'Research Partner': ['Study partner', 'شريك مذاكرة'],
  'AI Synced': ['150 messages', '150 رسالة'],
  Synced: ['150 messages', '150 رسالة'],
  'Cyborg Scholar': ['You ask a lot', 'بتسأل كتير'],
  'Neural Architect': ['500 messages', '500 رسالة'],
  'Sentient Link': ['1000 messages', '1000 رسالة'],
  'Hive Mind': ['2000 messages', '2000 رسالة'],
  Singularity: ['5000 messages', '5000 رسالة'],
  // Groups
  'First Contact': ['First post', 'أول بوست'],
  'Community Member': ['Part of the group', 'واحد من المجموعة'],
  'Active Collaborator': ['Good friend', 'صاحب جدع'],
  Collaborator: ['Good friend', 'صاحب جدع'],
  'Squad Leader': ['Group leader', 'قائد المجموعة'],
  'Network Weaver': ['You know everyone', 'عارف الكل'],
  'Social Scholar': ['Study with friends', 'مذاكرة مع الصحاب'],
  'Community Pillar': ['Everyone needs you', 'الكل محتاجك'],
  'Guild Master': ['Group master', 'كبير المجموعة'],
  'Global Connector': ['500 times', '500 مرة'],
  'Ecosystem Backbone': ['1000 times', '1000 مرة'],
  'Collective Mindset': ['Study together', 'ذاكروا سوا'],
  // Badges on the profile page
  'Study Monk': ['Study hero', 'بطل المذاكرة'],
  'Focus Master': ['Focus master', 'أستاذ التركيز'],
  'Consistency King': ['One week', 'أسبوع كامل'],
  'Deck Master': ['Card master', 'أستاذ الكروت'],
  'Focus Legend': ['Full focus', 'تركيز كامل'],
  'Social Learner': ['Study together', 'ذاكروا سوا'],
  'Night Owl': ['Night student', 'بتاع السهر'],
  // Titles of the levels
  'Discipline Builder': ['Hard worker', 'مجتهد'],
  'Focused Beginner': ['Good beginner', 'بداية قوية'],
  'Fresh Initiate': ['Beginner', 'مبتدئ'],
};

type Rule = [pattern: RegExp, words: (...groups: string[]) => string];

/** Sentences the server writes with a number or a name inside. */
const RULES: Rule[] = [
  [/^(.*) \(Level (\d+)\)$/, (name, level) => `${name} (${say('Level', 'مستوى')} ${level})`],
  // Challenges
  [/^Log 60 minutes of total study time\.$/, () => say('Study for 60 minutes.', 'ذاكر 60 دقيقة.')],
  [/^Log (\d+) hours of total study time\.$/, n => say(`Study for ${n} hours in total.`, `ذاكر ${n} ساعة في المجموع.`)],
  [/^Maintain a (\d+)-day study streak/, n => say(`Study ${n} days in a row.`, `ذاكر ${n} يوم ورا بعض.`)],
  [/^Complete (\d+) locked (?:focus )?sessions?\.$/, n => say(`Finish ${n} sessions with the focus lock.`, `خلّص ${n} جلسة بقفل التركيز.`)],
  [/^Complete (\d+) study sessions\.$/, n => say(`Finish ${n} study sessions.`, `خلّص ${n} جلسة مذاكرة.`)],
  [/^Send your first AI coach message\.$/, () => say('Send your first message to ZED.', 'ابعت أول رسالة لزِد.')],
  [/^Send (\d+) AI coach messages\.$/, n => say(`Send ${n} messages to ZED.`, `ابعت ${n} رسالة لزِد.`)],
  [/^Make your first post in a study group\.$/, () => say('Write your first post in a study group.', 'اكتب أول بوست في مجموعة مذاكرة.')],
  [/^Make (\d+) group interactions\.$/, n => say(`Post or write in your groups ${n} times.`, `اكتب في مجموعاتك ${n} مرة.`)],
  [/^Complete your first synchronized study session/, () => say('Finish your first study session.', 'خلّص أول جلسة مذاكرة.')],
  [/^Maintain absolute focus for (\d+) minutes/, n => say(`Focus for ${n} minutes in total.`, `ركّز ${n} دقيقة في المجموع.`)],
  [/^Participate in (\d+) group study sessions/, n => say(`Join ${n} group study sessions.`, `ادخل ${n} جلسات جماعية.`)],
  [/^Complete (\d+) sessions between 00:00 and 04:00/, n => say(`Finish ${n} sessions between 12 and 4 at night.`, `خلّص ${n} جلسات بين 12 و4 بالليل.`)],
  // Activity
  [/^Completed Study Session: (.*?)(?: \(#\d+\))?$/, name => say(`You finished: ${serverText(name)}`, `خلصت: ${serverText(name)}`)],
  [/^Completed Group Study Session$/, () => say('You finished a group session', 'خلصت جلسة جماعية')],
  [/^Completed Challenge: (.*)$/, name => say(`You finished a challenge: ${serverText(name)}`, `خلصت تحدي: ${serverText(name)}`)],
  [/^Earned for completing: (.*)$/, name => say(`For the challenge: ${serverText(name)}`, `عشان خلصت تحدي: ${serverText(name)}`)],
  [/^Daily Streak Maintained!$/, () => say('You came back today', 'دخلت النهارده كمان')],
  [/^(\d+)-Day Streak Milestone!$/, n => say(`${n} days in a row!`, `${n} يوم ورا بعض!`)],
  [/^Reached Level (\d+): (.*)!$/, (n, title) => say(`You are at level ${n}: ${serverText(title)}`, `وصلت لمستوى ${n}: ${serverText(title)}`)],
  // Chats without a name yet
  [/^(New Neural Thread|Initial Link|New chat)$/, () => say('New chat', 'محادثة جديدة')],
  // Error messages
  [/^(Please login \(10001\)|UNAUTHORIZED)$/, () => say('Please sign in first.', 'ادخل بحسابك الأول.')],
  [/^(You do not have required permission \(10002\)|FORBIDDEN)$/, () => say("You can't do this.", 'مش مسموحلك تعمل كده.')],
  [/^Too many guests from this network/, () => say('Too many guests here. Please sign up, or try again in an hour.', 'فيه ضيوف كتير على النت ده. اعمل حساب، أو جرب بعد ساعة.')],
  [/^This sign-in link has expired/, () => say('This link is too old. Please sign in again.', 'اللينك ده قديم. ادخل تاني.')],
  [/^(البريد الإلكتروني موجود بالفعل|Email already registered)$/, () => say('This email already has an account. Sign in.', 'الإيميل ده ليه حساب. ادخل بيه.')],
  [/^لا يوجد طلب تحقق/, () => say('We found no code for this email. Please sign up again.', 'مفيش كود للإيميل ده. سجّل من الأول.')],
  [/^(كود التحقق غير صالح|الكود غير صالح|Invalid or expired code)/, () => say('This code is wrong or too old.', 'الكود غلط أو قديم.')],
  [/^انتهت صلاحية/, () => say('This code is too old. Ask for a new one.', 'الكود قديم. اطلب واحد جديد.')],
  [/^(البريد الإلكتروني أو كلمة المرور غير صالحة|Invalid email or password)$/, () => say('The email or password is wrong.', 'الإيميل أو الباسورد غلط.')],
  [/^User not found$/, () => say('We found no account with this email.', 'مفيش حساب بالإيميل ده.')],
  [/^(الجلسة غير موجودة|This session is no longer in your schedule\.)$/, () => say('This task is not in your schedule now.', 'المهمة دي مابقتش في جدولك.')],
  [/^This deck no longer exists\.$/, () => say('This deck was deleted.', 'المجموعة دي اتمسحت.')],
  [/^(The AI is busy right now|The AI couldn't read these pages right now)/, () => say('The AI is busy now. Wait a little and try again.', 'الـAI مشغول دلوقتي. استنى شوية وجرب تاني.')],
  [/^This session was already counted$/, () => say('We already counted this session.', 'الجلسة دي اتحسبت قبل كده.')],
  [/^Already a member or request pending$/, () => say('You are already in the group, or your request is waiting.', 'إنت في المجموعة أصلًا، أو طلبك مستني.')],
  [/^This invite link is not valid or has expired$/, () => say('This link is wrong or too old. Ask for a new one.', 'اللينك غلط أو قديم. اطلب واحد جديد.')],
  [/^Only members of this group can do that$/, () => say('Only members of this group can do this.', 'ده لأعضاء المجموعة بس.')],
];

/**
 * Text that comes from the server or the database, in the student's language and in easy words.
 * Text it doesn't know, such as what students and the AI write, comes back unchanged.
 */
export function serverText(text: string): string {
  const name = Object.hasOwn(NAMES, text) && NAMES[text];
  if (name) return say(...name);
  for (const [pattern, words] of RULES) {
    const match = text.match(pattern);
    if (match) return words(...match.slice(1));
  }
  return text;
}
