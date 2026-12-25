import { motion } from 'framer-motion';
import { Zap, Target, Brain, Award, Lock, Rocket } from 'lucide-react';
import { useLocation } from 'wouter';
import { useLanguage } from "@/contexts/LanguageContext";

export default function CoreBenefitsPage() {
  const { say } = useLanguage();
  const [, setLocation] = useLocation();

  const benefits = [
    {
      icon: Brain,
      title: say('Learn with AI', 'اتعلم مع الـAI'),
      description: say('An AI coach that helps you in the way you like to learn', 'مدرب ذكي بيساعدك بالطريقة اللي تريحك'),
      color: 'from-purple-600 to-purple-700',
      iconColor: 'text-purple-400',
    },
    {
      icon: Lock,
      title: say('Focus lock', 'قفل التركيز'),
      description: say('Study in a full screen that sees every time you leave', 'ذاكر في شاشة كاملة بتلاحظ كل مرة تخرج منها'),
      color: 'from-blue-600 to-blue-700',
      iconColor: 'text-blue-400',
    },
    {
      icon: Target,
      title: say('A clear schedule', 'جدول واضح'),
      description: say('Your files become a study plan with 10 tasks', 'ملفاتك بتبقى خطة مذاكرة من 10 مهام'),
      color: 'from-purple-600 to-blue-700',
      iconColor: 'text-purple-400',
    },
    {
      icon: Award,
      title: say('Study like a game', 'مذاكرة زي اللعب'),
      description: say('Win badges and XP, and study every day to grow your streak', 'اكسب شارات وXP، وذاكر كل يوم عشان سلسلتك تكبر'),
      color: 'from-blue-600 to-purple-600',
      iconColor: 'text-blue-400',
    },
    {
      icon: Zap,
      title: say('Your progress', 'تقدمك'),
      description: say('See your study hours and the tasks you finished', 'شوف ساعات مذاكرتك والمهام اللي خلصتها'),
      color: 'from-purple-600 to-purple-700',
      iconColor: 'text-purple-400',
    },
    {
      icon: Rocket,
      title: say('Learn better', 'افهم أحسن'),
      description: say('Use good study methods, like Pomodoro and Feynman', 'استخدم طرق مذاكرة كويسة زي بومودورو وفاينمان'),
      color: 'from-blue-600 to-blue-700',
      iconColor: 'text-blue-400',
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
          <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-blue-400 bg-clip-text text-transparent">
            {say('How LockedIn helps you', 'LockedIn هيفيدك في إيه')}
          </span>
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto">
          {say('See what you can do with LockedIn', 'شوف تقدر تعمل إيه مع LockedIn')}
        </p>
      </motion.div>

      {/* Benefits Grid */}
      <div className="container mb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {benefits.map((benefit, idx) => {
            const Icon = benefit.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                whileHover={{ scale: 1.05, y: -10 }}
                className="group relative"
              >
                <div className={`absolute inset-0 bg-gradient-to-r ${benefit.color} rounded-2xl blur-xl opacity-0 group-hover:opacity-20 transition-opacity duration-300`} />
                <div className="relative bg-background border border-gray-700/50 rounded-2xl p-8 backdrop-blur-sm hover:border-purple-500/50 transition-all duration-300">
                  <div className={`w-12 h-12 rounded-lg bg-gradient-to-r ${benefit.color} flex items-center justify-center mb-4`}>
                    <Icon className={`w-6 h-6 ${benefit.iconColor}`} />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{benefit.title}</h3>
                  <p className="text-gray-400 text-sm">{benefit.description}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        className="container text-center mb-20"
      >
        <button
          onClick={() => setLocation('/dashboard')}
          className="px-8 py-4 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-foreground font-semibold transition-all duration-300 glow-purple"
        >
          {say('Try it now', 'جربه دلوقتي')}
        </button>
      </motion.div>
    </div>
  );
}
