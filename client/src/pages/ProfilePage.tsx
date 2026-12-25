import { serverText } from "@/lib/serverText";
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, Flame, Clock, Zap, Target, 
  Settings, Edit3, Camera, CheckCircle2, 
  ChevronRight, Calendar, Star, Shield, 
  Award, Activity, LogOut, ArrowRight, MessageSquare,
  Bot, Sparkles
} from 'lucide-react';
import React, { useState, useRef, useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/_core/hooks/useAuth';
import { useParams, useLocation } from 'wouter';
import { AvatarWithFrame, StatusBadge, AVATAR_FRAMES, STATUS_PRESETS } from '@/components/ProfileCustomization';
import { OctopusCelebration } from '@/components/OctopusCelebration';
import { cn } from '@/lib/utils';
import { UserPlus, UserCheck, Heart, Share2, MoreHorizontal, Users, Languages } from 'lucide-react';
import { say, useLanguage } from '@/contexts/LanguageContext';

const BADGE_MAP: Record<string, { icon: any, color: string }> = {
  "Study Monk": { icon: Shield, color: "text-blue-400" },
  "Consistency King": { icon: Award, color: "text-orange-400" },
  "Deck Master": { icon: Zap, color: "text-purple-400" },
  "Focus Legend": { icon: Target, color: "text-red-400" },
  "AI Collaborator": { icon: Zap, color: "text-indigo-400" },
  "Social Learner": { icon: Award, color: "text-pink-400" },
  "Night Owl": { icon: Shield, color: "text-yellow-400" },
  "Neural Link": { icon: Zap, color: "text-green-400" },
};

const getLevelTitle = (level: number): string => {
  if (level >= 20) return say('Focus master', 'أستاذ التركيز');
  if (level >= 10) return say('Hard worker', 'مجتهد');
  if (level >= 5) return say('Good beginner', 'بداية قوية');
  return say('Beginner', 'مبتدئ');
};

export default function ProfilePage() {
  const { user } = useAuth();
  const params = useParams();
  const { language, setLanguage, t, say, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const targetUserId = params.id ? Number(params.id) : user?.id;
  const isOwnProfile = !params.id || Number(params.id) === user?.id;

  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState('');
  const [tempBio, setTempBio] = useState('');
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [showOctopus, setShowOctopus] = useState(false);
  const [activeTab, setActiveTab] = useState('badges');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();

  // Queries
  const ownProfileQuery = trpc.userAccount.getProfile.useQuery(undefined, { enabled: isOwnProfile });
  const publicProfileQuery = trpc.social.getPublicProfile.useQuery(targetUserId || 0, { enabled: !isOwnProfile && !!targetUserId });
  const progressionQuery = trpc.progression.getProfile.useQuery(undefined, { enabled: isOwnProfile });

  const updateNameMutation = trpc.userAccount.updateName.useMutation();
  const updateBioMutation = trpc.userAccount.updateBio.useMutation();
  const updatePhotoMutation = trpc.userAccount.updateProfilePhoto.useMutation();

  const profile = isOwnProfile ? ownProfileQuery.data : publicProfileQuery.data;
  const progression = isOwnProfile ? progressionQuery.data : { 
    badges: publicProfileQuery.data?.badges, 
    activities: publicProfileQuery.data?.activities 
  };

  const isLoading = isOwnProfile ? ownProfileQuery.isLoading : publicProfileQuery.isLoading;

  // XP Progress Calculation
  const level = profile?.level || 1;
  const currentXP = profile?.xp || 0;
  
  const getXPForLevel = (lv: number) => {
    let total = 0;
    for (let i = 2; i <= lv; i++) total += i * 50;
    return total;
  };

  const xpThisLevel = currentXP - getXPForLevel(level);
  const xpNeededForNext = (level + 1) * 50;
  const progressPercent = Math.min(100, (xpThisLevel / xpNeededForNext) * 100);

  const stats = useMemo(() => [
    { label: say('Daily streak', 'سلسلة الأيام'), value: say(profile?.streak === 1 ? '1 day' : `${profile?.streak || 0} days`, (n => n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n > 2 && n < 11 ? `${n} أيام` : `${n} يوم`)(profile?.streak || 0)), icon: Flame, color: 'text-orange-400' },
    { label: say('Study sessions', 'جلسات المذاكرة'), value: progression?.activities?.filter((a: any) => a?.type === 'xp_gain')?.length || 0, icon: Target, color: 'text-purple-400' },
    { label: say('Total XP', 'مجموع الـXP'), value: (currentXP || 0).toLocaleString(), icon: Zap, color: 'text-yellow-400' },
    { label: say('Badges', 'الشارات'), value: progression?.badges?.length || 0, icon: Award, color: 'text-blue-400' },
  ], [profile, progression, currentXP, say]);

  const handleUpdateProfile = async () => {
    try {
      if (tempName) await updateNameMutation.mutateAsync({ name: tempName });
      if (tempBio) await updateBioMutation.mutateAsync({ bio: tempBio });
      setIsEditing(false);
      toast.success(say('Your profile is saved!', 'بروفايلك اتحفظ!'));
      utils.userAccount.getProfile.invalidate();
    } catch (err) {
      toast.error(say("We couldn't save your profile. Try again.", 'البروفايل ماتحفظش. جرب تاني.'));
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      try {
        await updatePhotoMutation.mutateAsync({ photo: base64 });
        toast.success(say('Your new photo is ready!', 'صورتك الجديدة جاهزة!'));
        utils.userAccount.getProfile.invalidate();
      } catch (err) {
        toast.error(say("We couldn't change your photo. Try again.", 'الصورة ماتغيرتش. جرب تاني.'));
      }
    };
    reader.readAsDataURL(file);
  };

  const updateProfileMutation = trpc.profileData.update.useMutation();
  const updateStatusMutation = trpc.profileData.updateStatus.useMutation();
  const updateFrameMutation = trpc.profileData.updateAvatarFrame.useMutation();
  const socialMutation = trpc.social.requestFriend.useMutation();
  const favoriteMutation = trpc.social.toggleFavorite.useMutation();

  const handleUpdateStatus = async (status: string) => {
    await updateStatusMutation.mutateAsync({ status });
    toast.success(say('Status saved!', 'الحالة اتحفظت!'));
    utils.userAccount.getProfile.invalidate();
    utils.social.getPublicProfile.invalidate(targetUserId);
  };

  const handleUpdateFrame = async (frameId: string) => {
    await updateFrameMutation.mutateAsync({ avatarFrame: frameId });
    toast.success(say('Frame saved!', 'الإطار اتحفظ!'));
    utils.userAccount.getProfile.invalidate();
    utils.social.getPublicProfile.invalidate(targetUserId);
  };

  const handleManualLevelUp = () => {
    setShowOctopus(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground pt-24 pb-20 relative overflow-hidden selection:bg-purple-500/30">
      <div className="absolute top-[-10%] left-[-10%] w-[70vw] h-[70vw] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 pt-12 relative z-10">
        {isLoading ? (
             <div className="pt-20">
                <div className="h-64 w-full bg-white/5 animate-pulse rounded-[3rem]" />
             </div>
        ) : (
            <>
                <div className="absolute inset-0 pointer-events-none">
                    {[...Array(15)].map((_, i) => (
                        <motion.div
                            key={i}
                            className="absolute w-1 h-1 bg-purple-500/20 rounded-full"
                            animate={{
                                y: [-100, 1000],
                                opacity: [0, 1, 0],
                                scale: [0, 1.5, 0]
                            }}
                            transition={{
                                duration: Math.random() * 10 + 10,
                                repeat: Infinity,
                                delay: Math.random() * 20
                            }}
                            style={{
                                left: `${Math.random() * 100}%`,
                                top: `-10%`
                            }}
                        />
                    ))}
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_350px] gap-12">
                <div className="space-y-12">
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative group px-4 py-8 sm:p-10 rounded-[2.5rem] sm:rounded-[3rem] bg-card/40 backdrop-blur-3xl border border-border overflow-hidden shadow-2xl shadow-purple-500/10"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-cyan-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
                    
                    <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10 relative z-10">
                      <div className="relative">
                        <AvatarWithFrame 
                          src={profile?.profilePhoto} 
                          username={profile?.username || ''} 
                          frameId={(profile as any)?.avatarFrame || 'none'} 
                          size="xl" 
                        />
                        {isOwnProfile && (
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="absolute bottom-2 end-2 p-3 bg-purple-600 rounded-full shadow-lg hover:scale-110 transition-all border-2 border-background"
                          >
                            <Camera className="w-5 h-5 text-white" />
                          </button>
                        )}
                        <input type="file" ref={fileInputRef} className="hidden" onChange={handlePhotoUpload} />
                      </div>

                      <div className="text-center md:text-start flex-1 max-md:w-full min-w-0 md:min-w-[15rem]">
                        <div className="flex flex-col items-center md:items-start gap-3 mb-4">
                            <div className="flex flex-col md:flex-row md:flex-wrap items-center gap-4">
                                <h1 className="text-4xl wrap-anywhere font-extrabold bg-gradient-to-r from-purple-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
                                    {profile?.name}
                                </h1>
                                {!isOwnProfile && (
                                    <div className="flex gap-2">
                                        <Button 
                                            size="sm" 
                                            className={cn(
                                                "rounded-full bg-purple-600 hover:bg-purple-700 h-9 px-4 transition-all",
                                                socialMutation.isPending ? "opacity-50 cursor-not-allowed" : ""
                                            )}
                                            disabled={socialMutation.isPending}
                                            onClick={async () => {
                                                await socialMutation.mutateAsync(targetUserId!);
                                                toast.success(say('Friend request sent!', 'طلب الصداقة اتبعت!'));
                                                utils.social.getFriendRequests.invalidate();
                                            }}
                                        >
                                            <UserPlus className="w-4 h-4 me-2" /> {socialMutation.isPending ? say('Please wait...', 'ثواني...') : say('Add friend', 'ضيف صاحب')}
                                        </Button>
                                        <Button 
                                            size="sm" 
                                            variant="outline"
                                            className="rounded-full border-border bg-white/5 h-9 px-4 transition-all"
                                            onClick={() => setLocation(`/messages?user=${targetUserId}`)}
                                        >
                                            <MessageSquare className="w-4 h-4 me-2" /> {say('Message', 'رسالة')}
                                        </Button>
                                    </div>
                                )}
                            </div>
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                                <span className="text-foreground/70 font-bold ">@{profile?.username}</span>
                                <StatusBadge status={(profile as any)?.status || 'Ana LOCKEDIN'} />
                                <span className="px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-extrabold ">
                                    {getLevelTitle(profile?.level || 1)}
                                </span>
                            </div>
                        </div>

                        {isOwnProfile ? (
                            <div className="flex flex-wrap max-md:justify-center items-center gap-3 mb-6">
                                <div className="flex flex-wrap max-md:justify-center gap-2">
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="rounded-xl border-border/50 bg-white/5 text-xs font-bold h-9"
                                        onClick={() => setIsCustomizing(true)}
                                    >
                                        <Sparkles className="w-3.5 h-3.5 me-2 text-cyan-400" /> {say('Change style', 'غيّر الشكل')}
                                    </Button>
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="rounded-xl border-border/50 bg-white/5 text-xs font-bold h-10 px-5"
                                        onClick={() => { setTempName(profile?.name || ''); setTempBio(profile?.bio || ''); setIsEditing(true); }}
                                    >
                                        <Edit3 className="w-3.5 h-3.5 me-2 text-purple-400" /> {say('Edit profile', 'عدّل البروفايل')}
                                    </Button>
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="rounded-xl border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-extrabold h-10 px-5 hover:bg-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]"
                                        onClick={() => setActiveTab('friends')}
                                    >
                                        <Users className="w-3.5 h-3.5 me-2" /> {say('Friends', 'أصحابي')}
                                    </Button>
                                </div>
                                {level > 5 && (
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="text-xs text-cyan-400/20 hover:text-cyan-400 font-extrabold p-0 h-auto"
                                        onClick={handleManualLevelUp}
                                    >
                                        {say('Show my level', 'وريني مستوايا')}
                                    </Button>
                                )}
                            </div>
                        ) : null}
                        
                        {isEditing ? (
                            <div className="flex flex-col gap-4 max-w-md max-md:mx-auto">
                                <input 
                                    value={tempName}
                                    onChange={(e) => setTempName(e.target.value)}
                                    placeholder={say('Your nickname', 'اسم الشهرة')}
                                    className="bg-white/5 border border-border rounded-2xl p-4 text-sm focus:outline-none focus:border-purple-500/50 transition-all text-foreground"
                                />
                                <textarea 
                                    value={tempBio}
                                    onChange={(e) => setTempBio(e.target.value)}
                                    placeholder={say('Write a little about you...', 'اكتب حاجة عن نفسك...')}
                                    className="bg-white/5 border border-border rounded-2xl p-4 text-sm focus:outline-none focus:border-purple-500/50 transition-all resize-none h-20 text-foreground"
                                />
                                <div className="flex gap-2">
                                    <Button onClick={handleUpdateProfile} className="bg-purple-600 hover:bg-purple-700 rounded-xl px-6 font-bold h-9 text-xs">{say('Save', 'احفظ')}</Button>
                                    <Button variant="ghost" onClick={() => setIsEditing(false)} className="rounded-xl px-6 text-foreground/70 h-9 text-xs">{say('Cancel', 'إلغاء')}</Button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-foreground/75 leading-relaxed max-w-xl text-sm ">
                                "{profile?.bio || say('Nothing written here yet.', 'مفيش حاجة مكتوبة هنا لسه.')}"
                            </p>
                        )}
                      </div>

                      <div className="hidden lg:block w-px h-32 bg-white/5" />

                      <div className="flex flex-col items-center md:items-start gap-6 px-8">
                        <div className="text-center md:text-start">
                          <p className="text-xs text-foreground/65 font-extrabold mb-2">{say('Level', 'المستوى')}</p>
                          <p className="text-5xl font-extrabold text-foreground leading-tight bg-gradient-to-br from-foreground to-foreground/40 bg-clip-text text-transparent">{level}</p>
                        </div>
                      </div>
                    </div>

                    <div className="w-full mt-8 sm:mt-10 p-5 sm:p-8 rounded-[2rem] bg-white/[0.03] border border-border backdrop-blur-md relative overflow-hidden">
                      <div className="flex items-center justify-between gap-2 mb-4">
                          <div className="flex items-center gap-2 sm:gap-3">
                          <Zap className="shrink-0 w-5 h-5 text-cyan-400 fill-cyan-400/20" />
                          <span className="text-xs sm:text-xs font-extrabold text-foreground/75">{say('XP to the next level', 'الـXP للمستوى الجاي')}</span>
                          </div>
                          <span className="whitespace-nowrap text-xs sm:text-xs font-extrabold text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.4)]">{say('Done:', 'وصلت:')} {progressPercent.toFixed(0)}%</span>
                      </div>
                      
                      <div className="h-4 bg-white/5 rounded-full overflow-hidden p-[2px] border border-border shadow-inner relative">
                          <motion.div 
                              className="h-full rounded-full bg-gradient-to-r from-purple-600 via-cyan-500 to-blue-500 relative overflow-hidden"
                              initial={{ width: 0 }}
                              animate={{ width: `${progressPercent}%` }}
                              transition={{ duration: 2, ease: "circOut" }}
                          >
                              <motion.div 
                                  className="absolute inset-0 bg-white/20"
                                  animate={{ x: ['-100%', '100%'] }}
                                  transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                              />
                          </motion.div>
                      </div>
                      
                      <div className="flex justify-between gap-2 mt-4 text-xs font-extrabold text-foreground/60">
                          <span>{say('Level', 'مستوى')} {level}</span>
                          <span className="text-foreground/70">{xpNeededForNext - xpThisLevel} {say('XP left', 'XP فاضلين')}</span>
                          <span>{say('Level', 'مستوى')} {level + 1}</span>
                      </div>
                    </div>
                  </motion.div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                      {stats.map((stat, i) => (
                      <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + (i * 0.1) }}
                          className="px-3 py-6 sm:p-8 text-center rounded-[2.5rem] bg-card/40 backdrop-blur-3xl border border-border flex flex-col items-center justify-center group hover:bg-white/[0.05] transition-all hover:scale-105 shadow-xl shadow-purple-500/5">
                          <div className={cn("p-4 rounded-2xl bg-white/5 mb-4 group-hover:scale-110 transition-transform", stat.color)}>
                              <stat.icon className="w-8 h-8" />
                          </div>
                          <p className="text-xs font-extrabold text-foreground/65 mb-1">{stat.label}</p>
                          <p className="text-3xl font-extrabold text-foreground">{stat.value}</p>
                      </motion.div>
                      ))}
                  </div>

                  <div className="w-full">
                      <TabsList className="bg-card/20 backdrop-blur-xl border border-border/50 p-1 rounded-2xl mb-8 max-sm:w-full">
                      <TabsTrigger value="badges" className="rounded-xl px-1.5 sm:px-10 max-sm:text-xs font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white transition-all">
                          {say('Badges', 'الشارات')}
                      </TabsTrigger>
                      <TabsTrigger value="activity" className="rounded-xl px-1.5 sm:px-10 max-sm:text-xs font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white transition-all">
                          {say('Activity', 'النشاط')}
                      </TabsTrigger>
                      <TabsTrigger value="friends" className="rounded-xl px-1.5 sm:px-10 max-sm:text-xs font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white transition-all">
                          {say('Friends', 'الأصحاب')}
                      </TabsTrigger>
                      </TabsList>

                      <TabsContent value="badges" className="outline-none">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-6">
                              {Object.entries(BADGE_MAP).map(([name, meta], idx) => {
                              const isEarned = progression?.badges?.some(b => b.badgeName === name);
                              const Icon = meta.icon;
                              return (
                                  <motion.div key={name} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: idx * 0.05 }}
                                      className={cn("relative p-4 sm:p-6 rounded-[2rem] border flex flex-col items-center text-center transition-all group backdrop-blur-xl", isEarned ? "bg-purple-900/10 border-purple-500/20 shadow-lg shadow-purple-500/5 hover:shadow-purple-500/10" : "bg-white/[0.01] border-border/50 grayscale opacity-30")}>
                                      <div className={cn("p-4 rounded-xl mb-4 group-hover:scale-110 transition-transform", isEarned ? meta.color + " bg-white/5 shadow-inner" : "text-foreground/60")}>
                                          <Icon className="w-8 h-8" />
                                      </div>
                                      <h4 className="text-sm font-bold mb-1 text-foreground">{serverText(name)}</h4>
                                      <p className="text-xs text-foreground/65 leading-tight font-extrabold">{isEarned ? say('You have it', 'معاك') : say('Not yet', 'لسه')}</p>
                                  </motion.div>
                              );
                              })}
                          </div>
                      </TabsContent>

                      <TabsContent value="activity">
                          <div className="space-y-4">
                              {progression?.activities?.length === 0 ? (
                                  <div className="py-20 text-center text-foreground/60 font-bold bg-white/[0.01] rounded-3xl border border-dashed border-border/50">
                                      {say('Nothing here yet. Finish a session to start.', 'مفيش حاجة لسه. خلّص جلسة وابدأ.')}
                                  </div>
                              ) : (
                                  progression?.activities?.map((activity, i) => (
                                      <motion.div key={activity.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                                          className="p-4 sm:p-6 rounded-2xl bg-card/10 backdrop-blur-xl border border-border/50 flex items-center justify-between gap-3 group hover:bg-white/[0.05] transition-all shadow-lg">
                                          <div className="flex items-center gap-5">
                                              <div className={`p-3 rounded-xl shadow-inner ${activity.type === 'level_up' ? 'bg-amber-500/10 text-amber-400' : activity.type === 'badge_earned' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-purple-500/10 text-purple-400'}`}>
                                                  {activity.type === 'level_up' ? <Trophy className="w-5 h-5" /> : activity.type === 'badge_earned' ? <Award className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
                                              </div>
                                              <div>
                                                  <p className="font-bold text-sm text-foreground/80 group-hover:text-foreground transition-colors">{serverText(activity.description ?? "")}</p>
                                                  <p className="text-xs text-foreground/60 font-extrabold mt-1">{new Date(activity.createdAt).toLocaleDateString(locale)}</p>
                                              </div>
                                          </div>
                                          <div className="flex flex-col items-end">
                                              <p className={`font-extrabold shadow-sm ${(activity.xpGain ?? 0) > 0 ? 'text-emerald-400' : 'text-foreground/10'}`}>
                                                  {(activity.xpGain ?? 0) > 0 ? `+${activity.xpGain} XP` : '--'}
                                              </p>
                                          </div>
                                      </motion.div>
                                  ))
                              )}
                          </div>
                      </TabsContent>

                      <TabsContent value="friends">
                          <AnimatePresence mode="wait">
                              <motion.div
                                  key="friends-tab"
                                  initial={{ opacity: 0, x: 20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: -20 }}
                              >
                                  <FriendsList isOwnProfile={isOwnProfile} targetUserId={targetUserId} />
                              </motion.div>
                          </AnimatePresence>
                      </TabsContent>
                  </div>
                </div>

                <div className="space-y-8">
                    <StreakCalendar profile={profile} />
                    <ZedCorePreview setLocation={setLocation} />
                </div>
                    </div>
                </Tabs>
            </>
        )}
      </div>


      <AnimatePresence>
        {isCustomizing && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsCustomizing(false)} className="absolute inset-0 bg-background/80 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-card/90 backdrop-blur-3xl border border-border rounded-[2rem] sm:rounded-[3rem] max-h-full overflow-x-hidden overflow-y-auto shadow-2xl p-5 sm:p-10">
              
              <h2 className="text-3xl font-extrabold mb-8 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">{say('Change your style', 'غيّر شكلك')}</h2>
              
              <div className="space-y-10">
                <div>
                  <h3 className="text-xs font-extrabold text-foreground/70 mb-6 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" /> {say('Photo frames', 'إطار الصورة')}
                  </h3>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-4">
                    {AVATAR_FRAMES.map((f) => (
                      <button key={f.id} onClick={() => handleUpdateFrame(f.id)}
                        className={cn("flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all hover:scale-105", 
                        (profile as any)?.avatarFrame === f.id ? "bg-purple-500/10 border-purple-500" : "bg-white/5 border-border/50 hover:border-white/20")}>
                        <div className={cn("w-12 h-12 rounded-full border-2", f.color, f.glow)} />
                        <span className="text-xs font-bold text-foreground/75">{f.name()}</span>
                      </button>
                    ))}
                  </div>
                </div>

                  <div>
                  <h3 className="text-xs font-extrabold text-foreground/70 mb-6 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-purple-400" /> {say('Your status', 'الحالة بتاعتك')}
                  </h3>
                  <div className="space-y-3">
                    {STATUS_PRESETS.map((s) => (
                      <button key={s.id} onClick={() => handleUpdateStatus(s.text)}
                        className={cn("w-full text-start p-4 rounded-2xl border transition-all hover:translate-x-2 flex items-center justify-between group",
                        (profile as any)?.status === s.text ? "bg-cyan-500/10 border-cyan-500 shadow-[0_0_20px_rgba(34,211,238,0.2)]" : "bg-white/5 border-border/50 hover:border-purple-500/30")}>
                        <div className="flex items-center gap-3">
                            <div className={cn("w-2 h-2 rounded-full", (profile as any)?.status === s.text ? "bg-cyan-400 animate-pulse" : "bg-white/10")} />
                            <span className="text-sm font-medium text-foreground/80 group-hover:text-foreground">{s.text}</span>
                        </div>
                        {(profile as any)?.status === s.text && <CheckCircle2 className="w-4 h-4 text-cyan-400" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-foreground/70 mb-6 flex items-center gap-2">
                    <Languages className="w-4 h-4 text-emerald-400" /> {t('profile.settings.language')}
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => setLanguage('en')}
                      className={cn(
                        "p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3",
                        language === 'en' ? "bg-emerald-500/10 border-emerald-500 shadow-lg shadow-emerald-500/10" : "bg-white/5 border-border/50 hover:border-white/20"
                      )}
                    >
                      <span className="text-2xl">🇺🇸</span>
                      <span className="text-xs font-extrabold ">{t('profile.settings.lang_en')}</span>
                    </button>
                    <button 
                      onClick={() => setLanguage('ar-eg')}
                      className={cn(
                        "p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3",
                        language === 'ar-eg' ? "bg-emerald-500/10 border-emerald-500 shadow-lg shadow-emerald-500/10" : "bg-white/5 border-border/50 hover:border-white/20"
                      )}
                    >
                      <span className="text-2xl">🇪🇬</span>
                      <span className="text-xs font-extrabold ">{t('profile.settings.lang_ar')}</span>
                    </button>
                  </div>
                </div>
              </div>

              <Button onClick={() => setIsCustomizing(false)} className="w-full mt-10 bg-gradient-to-r from-purple-600 to-indigo-600 py-6 rounded-2xl font-extrabold text-xs ">
                {say('Done', 'تمام')}
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <OctopusCelebration 
        show={showOctopus} 
        onClose={() => setShowOctopus(false)} 
        title={say(`You are at level ${level}!`, `وصلت لمستوى ${level}!`)}
        subtitle={say('You worked hard for this. Keep going!', 'تعبت لحد ما وصلت. كمّل!')}
      />
      
      {/* Activity Monitor for Auto-Celebration */}
      {profile && <ActivityMonitor level={level} activities={progression?.activities as any[]} onLevelUp={handleManualLevelUp} />}
    </div>
  );
}

const ActivityMonitor = ({ level, activities, onLevelUp }: { level: number, activities?: any[], onLevelUp: () => void }) => {
    const lastLevelRef = React.useRef(level);
    
    React.useEffect(() => {
        if (level > lastLevelRef.current) {
            onLevelUp();
            lastLevelRef.current = level;
        }
    }, [level, onLevelUp]);

    return null;
};

const FriendsList = ({ isOwnProfile, targetUserId }: { isOwnProfile: boolean, targetUserId?: number }) => {
    const { say } = useLanguage();
    const friendsQuery = trpc.social.getFriends.useQuery(undefined, { enabled: isOwnProfile });
    const requestsQuery = trpc.social.getFriendRequests.useQuery(undefined, { enabled: isOwnProfile });
    const acceptMutation = trpc.social.acceptFriend.useMutation();
    const favoriteMutation = trpc.social.toggleFavorite.useMutation();
    const removeMutation = trpc.social.removeFriend.useMutation();
    const utils = trpc.useUtils();
    const [, setLocation] = useLocation();

    const friends = useMemo(() => {
        if (!friendsQuery.data) return [];
        return [...friendsQuery.data].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [friendsQuery.data]);

    const requests = requestsQuery.data || [];
    const favorites = friends.filter(f => f.isFavorite);
    const regularFriends = friends.filter(f => !f.isFavorite);
    const handleAction = async (friendId: number, action: 'view' | 'dm' | 'fav' | 'unfav' | 'delete') => {
        try {
            switch (action) {
                case 'view': setLocation(`/profile/${friendId}`); break;
                case 'dm': setLocation(`/messages?user=${friendId}`); break;
                case 'fav':
                    await favoriteMutation.mutateAsync({ friendId, favorite: true });
                    toast.success(say('Added to favorites', 'اتضاف للمفضلين'));
                    break;
                case 'unfav':
                    await favoriteMutation.mutateAsync({ friendId, favorite: false });
                    toast.success(say('Removed from favorites', 'اتشال من المفضلين'));
                    break;
                case 'delete':
                    if (confirm(say('Remove this friend?', 'تشيل الصاحب ده؟'))) {
                        await removeMutation.mutateAsync(friendId);
                        toast.success(say('Friend removed.', 'اتشال من أصحابك.'));
                    }
                    break;
            }
            utils.social.getFriends.invalidate();
        } catch (err) {
            toast.error(say('Something went wrong. Try again.', 'حصلت مشكلة. جرب تاني.'));
        }
    };

    if (!isOwnProfile) {
        return (
            <div className="py-20 text-center flex flex-col items-center gap-4 bg-white/[0.02] border border-dashed border-border rounded-[3rem]">
                 <Shield className="w-8 h-8 text-foreground/10" />
                 <p className="text-xs font-extrabold text-foreground/60 ">{say('This friend list is private.', 'قايمة الأصحاب دي خاصة.')}</p>
            </div>
        );
    }

    if (friendsQuery.isLoading) return (
        <div className="h-64 flex flex-col items-center justify-center gap-4">
            <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" />
            <div className="font-extrabold text-foreground/60 text-xs">{say('Loading friends...', 'بنجيب أصحابك...')}</div>
        </div>
    );

    return (
        <div className="space-y-12">
            {requests.length > 0 && (
                <div className="space-y-6">
                    <h3 className="text-xs font-extrabold text-cyan-400 flex items-center gap-2">
                        <UserPlus className="w-4 h-4" /> {say('Friend requests (', 'طلبات الصداقة (')}{requests.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {requests.map(req => (
                            <motion.div layout key={req.id} className="p-4 sm:p-5 rounded-3xl bg-cyan-500/5 border border-cyan-500/20 flex items-center justify-between gap-3 backdrop-blur-xl">
                                <div className="flex items-center gap-4">
                                    <AvatarWithFrame src={req.avatar} username={req.username || ''} size="sm" />
                                    <div>
                                        <p className="font-bold text-sm text-foreground">{req.name}</p>
                                        <p className="text-xs text-foreground/70 font-mono">@{req.username}</p>
                                    </div>
                                </div>
                                <Button size="sm" onClick={() => { acceptMutation.mutate(req.id); utils.social.getFriends.invalidate(); utils.social.getFriendRequests.invalidate(); toast.success(say('You are now friends!', 'بقيتوا أصحاب!')); }} 
                                    className="bg-cyan-600 hover:bg-cyan-500 text-white h-9 px-6 font-extrabold text-xs rounded-xl shadow-lg shadow-cyan-500/20">{say('Accept', 'اقبل')}</Button>
                            </motion.div>
                        ))}
                    </div>
                </div>
            )}

            {favorites.length > 0 && (
                <div className="space-y-6">
                    <h3 className="text-xs font-extrabold text-pink-400 flex items-center gap-2">
                        <Heart className="w-4 h-4 fill-pink-400" /> {say('Favorites (', 'المفضلين (')}{favorites.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {favorites.map(friend => (
                            <FriendCard key={friend.id} friend={friend} isFavorite onAction={handleAction} />
                        ))}
                    </div>
                </div>
            )}

            <div className="space-y-6">
                <h3 className="text-xs font-extrabold text-foreground/70 flex items-center gap-2">
                    <Zap className="w-4 h-4" /> {say('All friends (', 'كل الأصحاب (')}{regularFriends.length})
                </h3>
                {friends.length === 0 ? (
                    <div className="py-20 text-center flex flex-col items-center gap-4 bg-white/[0.02] border border-dashed border-border rounded-[3rem]">
                         <div className="p-4 bg-white/5 rounded-full"><UserPlus className="w-8 h-8 text-foreground/10" /></div>
                         <p className="text-xs font-extrabold text-foreground/60 ">{say('No friends yet. Find people in the community.', 'مفيش أصحاب لسه. دوّر على ناس في المجتمع.')}</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {regularFriends.map(friend => (
                            <FriendCard key={friend.id} friend={friend} onAction={handleAction} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

const FriendCard = ({ friend, isFavorite = false, onAction }: { friend: any, isFavorite?: boolean, onAction: any }) => {
  const { say } = useLanguage();
  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="p-6 rounded-[2.5rem] bg-card/20 border border-border/50 backdrop-blur-xl group hover:border-purple-500/30 transition-all shadow-xl hover:shadow-purple-500/5">
        <div className="flex items-center gap-4 mb-6">
            <AvatarWithFrame src={friend.avatar} username={friend.username || ''} size="md" />
            <div className="flex-1 overflow-hidden">
                <p className="font-bold text-sm truncate text-foreground">{friend.name}</p>
                <p className="text-xs text-foreground/70 truncate font-mono">@{friend.username}</p>
            </div>
            <div className="flex flex-col gap-1">
                {isFavorite && <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}><Heart className="w-4 h-4 text-pink-500 fill-pink-500" /></motion.div>}
            </div>
        </div>
        
        <div className="mb-6">
            <StatusBadge status={friend.status || 'Ana LOCKEDIN'} />
        </div>

        <div className="grid grid-cols-4 gap-2">
            <Button variant="outline" size="sm" onClick={() => onAction(friend.id, 'view')} className="bg-white/5 border-none hover:bg-purple-500/30 h-10 w-full p-0 rounded-xl transition-all hover:scale-105 active:scale-95" title={say('See profile', 'شوف البروفايل')}>
                <ArrowRight className="rtl:-scale-x-100 w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => onAction(friend.id, 'dm')} className="bg-white/5 border-none hover:bg-cyan-500/30 h-10 w-full p-0 rounded-xl transition-all hover:scale-105 active:scale-95" title={say('Send a message', 'ابعت رسالة')}>
                <MessageSquare className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => onAction(friend.id, isFavorite ? 'unfav' : 'fav')} className="bg-white/5 border-none hover:bg-pink-500/30 h-10 w-full p-0 rounded-xl transition-all hover:scale-105 active:scale-95 text-pink-400" title={isFavorite ? say('Remove from favorites', 'شيله من المفضلين') : say('Add to favorites', 'ضيفه للمفضلين')}>
                {isFavorite ? <Heart className="w-4 h-4 fill-pink-400" /> : <Heart className="w-4 h-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => onAction(friend.id, 'delete')} className="bg-white/5 border-none hover:bg-red-500/30 h-10 w-full p-0 rounded-xl transition-all hover:scale-105 active:scale-95 text-red-500/60 hover:text-red-500" title={say('Remove friend', 'شيل الصاحب')}>
                <LogOut className="w-4 h-4" />
            </Button>
        </div>
    </motion.div>
);
};

const StreakCalendar = ({ profile }: { profile: any }) => {
  const { say } = useLanguage();
  return (
    <div className="p-5 sm:p-8 rounded-[2.5rem] bg-card/40 backdrop-blur-3xl border border-border relative overflow-hidden shadow-2xl shadow-cyan-500/5 group">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="flex items-center justify-between mb-8 relative z-10">
            <h3 className="font-extrabold text-xs text-foreground/70 flex items-center gap-2">
                <Flame className="w-4 h-4 text-cyan-400" /> {say('Daily streak', 'سلسلة الأيام')}
            </h3>
            <div className="text-4xl font-extrabold text-cyan-400 drop-shadow-[0_0_15px_rgba(34,211,238,0.5)]">{profile?.streak || 0}</div>
        </div>
        <div className="grid grid-cols-7 gap-2 mb-8 relative z-10">
            {[1, 2, 3, 4, 5, 6, 7].map((d, i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                    <span className="text-xs font-extrabold text-foreground/60 ">{d}</span>
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center transition-all", i < (profile?.streak || 0) ? "bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30 scale-110" : "bg-white/5 text-foreground/10")}>
                        {i < (profile?.streak || 0) && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </div>
                </div>
            ))}
        </div>
        <p className="text-xs text-foreground/70 leading-relaxed font-bold relative z-10">{say('Come back every day to keep your streak.', 'ادخل كل يوم عشان سلسلتك تفضل.')}</p>
    </div>
);
};

const ZedCorePreview = ({ setLocation }: { setLocation: any }) => {
  const { say } = useLanguage();
  return (
    <div className="p-5 sm:p-8 rounded-[2.5rem] bg-card/40 backdrop-blur-3xl border border-border relative overflow-hidden shadow-2xl shadow-purple-500/5">
        <h3 className="text-xl font-bold mb-6 flex items-center gap-3 text-foreground">
           <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-500 rounded-xl"><Bot className="w-5 h-5 text-white" /></div>
           {say('ZED', 'زِد')}
        </h3>
        <p className="text-xs text-foreground/70 mb-6 font-medium leading-relaxed">{say('ZED is your AI coach. Ask it anything about your study.', 'زِد مدربك الذكي. اسأله أي حاجة في مذاكرتك.')}</p>
        <Button onClick={() => setLocation('/ai-coach')} className="w-full bg-white/5 hover:bg-white/10 border border-border py-6 rounded-2xl font-extrabold text-xs gap-2 text-foreground">
            <Settings className="w-4 h-4" /> {say('Talk to ZED', 'كلّم زِد')}
        </Button>
    </div>
);
};
