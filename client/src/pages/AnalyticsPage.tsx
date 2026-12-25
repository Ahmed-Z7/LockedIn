import { serverText } from "@/lib/serverText";
import React from 'react';
import { motion } from 'framer-motion';
import { Book, CheckCircle2, Clock, Zap, TrendingUp, BarChart3, PieChart, Target, BrainCircuit, Sparkles } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export default function AnalyticsPage() {
    const { say } = useLanguage();
    const { isAuthenticated } = useAuth();
    const { data: schedule } = trpc.study.getSchedule.useQuery(undefined, {
        enabled: isAuthenticated
    });

    const totalSessions = schedule?.length || 0;
    const completedSessions = schedule?.filter(s => s.completed === 1).length || 0;
    const totalMinutes = schedule?.reduce((acc, s) => acc + s.duration, 0) || 0;
    const completionRate = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

    const stats = [
        { label: say('Plan finished', 'خلصت من الخطة'), value: `${completionRate}%`, icon: BrainCircuit, color: 'text-purple-400', bg: 'bg-purple-500/10' },
        { label: say('Finished tasks', 'مهام خلصت'), value: completedSessions, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
        { label: say('Study hours', 'ساعات المذاكرة'), value: Math.round(totalMinutes / 60), icon: Clock, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    ];

    if (!isAuthenticated) return null;

    return (
        <div className="min-h-screen bg-background relative overflow-hidden">
            
            {/* Background Blobs */}
            <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-purple-500/5 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

            <main className="max-w-6xl mx-auto pt-28 pb-20 px-4 relative z-10">
                <header className="mb-12">
                    <motion.h1 
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="text-4xl font-extrabold bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent mb-2"
                    >
                        {say('Your progress', 'تقدمك')}
                    </motion.h1>
                    <p className="text-foreground/70 font-medium">{say('See how much you have studied.', 'شوف ذاكرت قد إيه.')}</p>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                    {stats.map((stat, i) => (
                        <motion.div
                            key={stat.label}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className="bg-card/30 backdrop-blur-xl border border-border/50 p-6 rounded-3xl group hover:border-purple-500/30 transition-all shadow-lg"
                        >
                            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110", stat.bg)}>
                                <stat.icon className={cn("w-6 h-6", stat.color)} />
                            </div>
                            <div className="text-3xl font-extrabold mb-1">{stat.value}</div>
                            <div className="text-sm font-semibold text-foreground/70 ">{stat.label}</div>
                        </motion.div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-card/30 backdrop-blur-xl border border-border/50 p-8 rounded-3xl"
                    >
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <TrendingUp className="w-5 h-5 text-purple-400" />
                                {say('Your tasks', 'مهامك')}
                            </h2>
                            <span className="text-2xl font-extrabold text-purple-400">{completionRate}%</span>
                        </div>
                        
                        <div className="space-y-6">
                            {(schedule || []).slice(0, 6).map((session, i) => (
                                <div key={i} className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className={cn("font-semibold", session.completed ? "text-emerald-400" : "text-foreground/70")}>
                                            {serverText(session.subject)}
                                        </span>
                                        <span className="text-foreground/65">{session.completed ? '100%' : '0%'}</span>
                                    </div>
                                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                                        <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: session.completed ? '100%' : '0%' }}
                                            className={cn(
                                                "h-full bg-gradient-to-r",
                                                session.completed ? "from-emerald-500 to-teal-500" : "from-purple-500 to-indigo-500 opacity-30"
                                            )}
                                        />
                                    </div>
                                </div>
                            ))}
                            {!schedule?.length && (
                                <p className="text-center py-12 text-foreground/65 ">{say('You have no study plan yet. Add one to see your progress here.', 'لسه ماعندكش خطة. اعمل واحدة وتقدمك هيظهر هنا.')}</p>
                            )}
                        </div>
                    </motion.div>

                    <div className="space-y-8">
                        {/* Weekly Efficiency */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-gradient-to-br from-purple-600/20 to-indigo-600/20 border border-purple-500/20 p-8 rounded-3xl relative overflow-hidden group hover:scale-[1.01] transition-transform"
                        >
                            <Sparkles className="absolute -top-4 -end-4 w-24 h-24 text-purple-400/10 rotate-12" />
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                                <Target className="w-5 h-5 text-purple-400" />
                                {say('Study tip', 'نصيحة للمذاكرة')}
                            </h2>
                            <p className="text-foreground/75 leading-relaxed mb-6 font-medium">
                                {say('Many people find it easy to focus in the', 'ناس كتير بتركز أسهل')} <strong>{say('evening', 'بالليل')}</strong>{say('. Try to study hard lessons between 7 and 9 PM.', '. جرب تذاكر الدروس الصعبة بين 7 و9 بالليل.')}
                            </p>
                            <div className="flex gap-4">
                                <div className="p-4 bg-background/40 border border-border/50 rounded-2xl flex-1 text-center">
                                    <div className="text-xs text-foreground/65 mb-1 font-extrabold">{say('Memory', 'التذكر')}</div>
                                    <div className="text-xl font-extrabold text-purple-400">84%</div>
                                </div>
                                <div className="p-4 bg-background/40 border border-border/50 rounded-2xl flex-1 text-center">
                                    <div className="text-xs text-foreground/65 mb-1 font-extrabold">{say('Focus', 'التركيز')}</div>
                                    <div className="text-xl font-extrabold text-blue-400">{say('Good', 'كويس')}</div>
                                </div>
                            </div>
                        </motion.div>

                        {/* Efficiency Metrics */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-card/30 backdrop-blur-xl border border-border/50 p-8 rounded-3xl"
                        >
                            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                                <BarChart3 className="w-5 h-5 text-blue-400" />
                                {say('How well you study', 'مذاكرتك عاملة إيه')}
                            </h2>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="text-center p-6 bg-white/5 border border-border/50 rounded-2xl group hover:border-blue-500/30 transition-all">
                                    <div className="text-3xl font-extrabold text-blue-400 mb-1">9.2</div>
                                    <div className="text-xs text-foreground/65 font-bold">{say('Focus score', 'درجة التركيز')}</div>
                                </div>
                                <div className="text-center p-6 bg-white/5 border border-border/50 rounded-2xl group hover:border-purple-500/30 transition-all">
                                    <div className="text-3xl font-extrabold text-purple-400">2.4x</div>
                                    <div className="text-xs text-foreground/65 font-bold">{say('Study speed', 'سرعة المذاكرة')}</div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </main>
        </div>
    );
}
