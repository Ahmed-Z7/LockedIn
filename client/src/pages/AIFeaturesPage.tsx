import { motion } from 'framer-motion';
import { MessageCircle, Lightbulb, Zap, BookOpen, TrendingUp, Sparkles } from 'lucide-react';
import { useLanguage } from "@/contexts/LanguageContext";

export default function AIFeaturesPage() {
  const { say } = useLanguage();
  const aiFeatures = [
    {
      icon: MessageCircle,
      title: say('Chat with the AI coach', 'كلّم المدرب الذكي'),
      description: say('Ask the coach anything and get an answer that fits you', 'اسأل المدرب أي حاجة وخد إجابة على مقاسك'),
      features: [say('Day and night', 'ليل ونهار'), say('Fast answers', 'إجابات سريعة'), say('Simple explanations', 'شرح بسيط')],
    },
    {
      icon: Lightbulb,
      title: say('Ideas for you', 'اقتراحات ليك'),
      description: say('Get ideas about what to study next', 'خد أفكار تذاكر إيه بعد كده'),
      features: [say('A plan for you', 'خطة ليك'), say('Things to read', 'حاجات تقراها'), say('Find what is missing', 'اعرف ناقصك إيه')],
    },
    {
      icon: Zap,
      title: say('It changes with you', 'بيتغير معاك'),
      description: say('Ask ZED to make your plan easier or harder', 'قول لزِد يسهّل خطتك أو يصعّبها'),
      features: [say('Easy to hard', 'من السهل للصعب'), say('See your progress', 'شوف تقدمك'), say('Content for your level', 'محتوى على مستواك')],
    },
    {
      icon: BookOpen,
      title: say('Study tools', 'أدوات مذاكرة'),
      description: say('The AI makes quizzes, cards and mind maps from your files', 'الـAI بيعمل اختبارات وكروت وخرايط ذهنية من ملفاتك'),
      features: [say('Your own quizzes', 'اختبارات ليك'), say('Practice questions', 'أسئلة تدريب'), say('Study notes', 'ملخصات')],
    },
    {
      icon: TrendingUp,
      title: say('How you are doing', 'ماشي إزاي'),
      description: say('See what you know well and what you need to study again', 'اعرف إنت شاطر في إيه ومحتاج تراجع إيه'),
      features: [say('Your numbers', 'أرقامك'), say('Weak points', 'نقط الضعف'), say('Strong points', 'نقط القوة')],
    },
    {
      icon: Sparkles,
      title: say('A friend who helps you go on', 'صاحب بيشجعك'),
      description: say('Kind words when you need them', 'كلمة حلوة وقت ما تحتاجها'),
      features: [say('Kind messages', 'رسايل تشجيع'), say('Daily streak', 'سلسلة الأيام'), say('XP and badges', 'XP وشارات')],
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground pt-24">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="container text-center mb-16"
      >
        <h1 className="text-5xl md:text-6xl font-bold mb-6">
          <span className="bg-gradient-to-r from-purple-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
            {say('What the AI can do', 'الـAI بيعمل إيه')}
          </span>
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto">
          {say('The AI in LockedIn helps you study and understand', 'الـAI اللي في LockedIn بيساعدك تذاكر وتفهم')}
        </p>
      </motion.div>

      {/* Features Grid */}
      <div className="container mb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {aiFeatures.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                whileHover={{ scale: 1.05 }}
                className="group relative"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl blur-xl opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
                <div className="relative bg-background border border-gray-700/50 rounded-2xl p-8 backdrop-blur-sm hover:border-purple-500/50 transition-all duration-300">
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-foreground" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{feature.title}</h3>
                  <p className="text-gray-400 text-sm mb-4">{feature.description}</p>
                  <ul className="space-y-2">
                    {feature.features.map((f, i) => (
                      <li key={i} className="text-xs text-purple-400 flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Info Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        className="container bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-500/30 rounded-2xl p-8 mb-20"
      >
        <h2 className="text-2xl font-bold text-foreground mb-4">{say('How the AI helps you', 'الـAI بيساعدك إزاي')}</h2>
        <p className="text-gray-300 mb-4">
          {say('You give the AI your files, and it makes study tasks, cards and quizzes from them. When you talk to ZED, it remembers what is hard for you.', 'بتدي الـAI ملفاتك، وهو بيعمل منها مهام وكروت واختبارات. ولما بتكلم زِد، بيفتكر إيه اللي صعب عليك.')}
        </p>
        <p className="text-gray-300">
          {say('After each session you take a short quiz. It shows you what you know and what to study again.', 'بعد كل جلسة فيه اختبار قصير، يوريك إنت فاهم إيه ومحتاج تراجع إيه.')}
        </p>
      </motion.div>
    </div>
  );
}
