import { serverText } from "@/lib/serverText";
import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, File, FileText, CheckCircle2, Loader2, X, FileMinus, HardDrive } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { TRPCClientError } from '@trpc/client';
import { toast } from 'sonner';
import { useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { showGuestLimit } from '@/components/GuestGate';
import { GUEST_LIMIT_MESSAGES, GUEST_MAX_FILES, isGuest } from '@shared/guest';
import { extractText, unsupportedReason, UnreadableFileError, READABLE_TYPES, MAX_MATERIAL_CHARS } from '@/lib/extractText';
import { useLanguage } from "@/contexts/LanguageContext";

export default function StartLearningPage() {
    const { say } = useLanguage();
    const [, setLocation] = useLocation();
    const [files, setFiles] = useState<File[]>([]);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [step, setStep] = useState(0);
    const [detail, setDetail] = useState('');
    const { user } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const utils = trpc.useUtils();
    const readPagesMutation = trpc.study.readPages.useMutation();
    const createPlanMutation = trpc.study.createPlan.useMutation();
    // Also refreshes the schedule when the names arrive after this page has closed
    const nameTasksMutation = trpc.study.nameTasks.useMutation({
        onSuccess: () => utils.study.getSchedule.invalidate(),
    });

    const analyzeSteps = [
        say('Reading your files', 'بنقرا ملفاتك'),
        say('Making 10 tasks from them', 'بنقسمها 10 مهام'),
        say('Giving names to your tasks', 'بنسمّي المهام'),
    ];

    const totalSize = files.reduce((acc, f) => acc + f.size, 0);
    const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(1);
    const maxSizeMB = 300;

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        addFiles(Array.from(e.target.files));
        e.target.value = ''; // lets the same file be picked again after removing it
    };

    const addFiles = (newFiles: File[]) => {
        if (isGuest(user) && files.length + newFiles.length > GUEST_MAX_FILES) {
            showGuestLimit('upload');
            return;
        }

        const unsupported = newFiles.map(f => unsupportedReason(f.name)).find(Boolean);
        if (unsupported) {
            toast.error(unsupported);
            return;
        }

        if (files.length + newFiles.length > 3) {
            toast.error(say('You can add 3 files at most.', 'آخرك 3 ملفات في المرة.'));
            return;
        }

        const newSize = totalSize + newFiles.reduce((acc, f) => acc + f.size, 0);
        if (newSize > maxSizeMB * 1024 * 1024) {
             toast.error(say(`Your files are too big. The limit is 300 MB, and you have ${(newSize / (1024*1024)).toFixed(1)} MB.`, `الملفات كبيرة أوي. الحد 300 ميجا وإنت معاك ${(newSize / (1024*1024)).toFixed(1)} ميجا.`));
             return;
        }

        setFiles(prev => [...prev, ...newFiles]);
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    /** Saves the plan. When the answer gets lost on a weak connection, checks if the plan was saved anyway. */
    const createPlan = async (upload: { content: string; title: string }) => {
        const planId = async () => (await utils.study.getSchedule.fetch(undefined, { staleTime: 0 }))
            .reduce((newest, s) => Math.max(newest, s.materialId ?? 0), 0);
        const before = await planId();
        for (let attempt = 1; ; attempt++) {
            try {
                return (await createPlanMutation.mutateAsync(upload)).materialId;
            } catch (error) {
                const isRefused = error instanceof TRPCClientError && !!error.data;
                if (isRefused) throw error;
                await new Promise(resolve => setTimeout(resolve, attempt * 2000));
                const now = await planId().catch(() => before);
                if (now > before) return now;
                if (attempt === 3) throw error;
            }
        }
    };

    const handleStartAnalysis = async () => {
        if (files.length === 0) {
            toast.error(say('Please add a file first.', 'ضيف ملف الأول.'));
            return;
        }

        setIsAnalyzing(true);
        setStep(0);

        setDetail('');

        try {
            const texts: string[] = [];
            for (const file of files) {
                setDetail(file.name);
                texts.push(await extractText(file, {
                    maxChars: Math.floor(MAX_MATERIAL_CHARS / files.length),
                    readPages: async pages => (await readPagesMutation.mutateAsync({ pages })).text,
                    onProgress: setDetail,
                }));
            }

            setStep(1);
            setDetail('');
            const materialId = await createPlan({
                content: texts.join("\n\n"),
                title: files.map(f => f.name).join(", ").slice(0, 200),
            });
            utils.study.getSchedule.invalidate();

            // The tasks are saved. Good names are worth a short wait, but not a long one.
            setStep(2);
            if (materialId) {
                const naming = nameTasksMutation.mutateAsync({ materialId }).catch(() => undefined);
                await Promise.race([naming, new Promise(resolve => setTimeout(resolve, 8000))]);
            }
            toast.success(say('Your file is now 10 study tasks.', 'ملفك بقى 10 مهام مذاكرة.'));
            setLocation('/schedule');
        } catch (error) {
            console.error('Upload failed', error);
            const message = error instanceof Error ? error.message : '';
            const isServerAnswer = error instanceof TRPCClientError && !!error.data;
            // The guest limit opens its own window
            if (message !== GUEST_LIMIT_MESSAGES.upload) {
                toast.error(error instanceof UnreadableFileError || isServerAnswer
                    ? serverText(message)
                    : say(`Your file didn't reach us (${message.slice(0, 120)}). Check your internet and try again.`, `ملفك ماوصلناش (${message.slice(0, 120)}). اتأكد من النت وجرب تاني.`));
            }
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="dark text-foreground min-h-screen pt-24 sm:pt-28 pb-12 px-4 bg-[#09090b] overflow-hidden relative">
            {/* Background Animations */}
            <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />

            <div className="max-w-4xl mx-auto relative z-10">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center mb-12"
                >
                    <h1 className="text-4xl md:text-5xl font-extrabold mb-4 text-white">
                        {say('Add your study files ✨', 'ضيف ملفات المذاكرة ✨')}
                    </h1>
                    <p className="text-foreground/70 text-sm sm:text-lg font-bold ">
                        {say('Books, notes or slides. Up to 3 files and 300 MB.', 'كتب أو ملخصات أو سلايدز. لحد 3 ملفات و300 ميجا.')}
                    </p>
                </motion.div>

                <AnimatePresence mode="wait">
                    {!isAnalyzing ? (
                        <motion.div
                            key="form"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 1.05 }}
                            className="bg-white/5 border border-border/50 p-5 sm:p-8 rounded-[2.5rem] sm:rounded-[3rem] shadow-2xl backdrop-blur-3xl"
                        >
                            {/* Stats Header */}
                            <div className="flex items-center justify-between mb-8 pb-4 border-b border-border/50">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-xl shrink-0 max-sm:hidden bg-purple-500/20 flex items-center justify-center">
                                     <HardDrive className="w-5 h-5 text-purple-400" />
                                   </div>
                                   <div>
                                     <p className="text-xs font-extrabold text-foreground/70 ">{say('Your files', 'ملفاتك')}</p>
                                     <p className="font-bold text-white sm:text-lg whitespace-nowrap">{files.length}{say('/3 files', '/3 ملفات')}</p>
                                   </div>
                                </div>
                                <div className="text-end">
                                   <p className="text-xs font-extrabold text-foreground/70 ">{say('Total size', 'الحجم كله')}</p>
                                   <div className="flex items-center gap-2 justify-end">
                                      <p className="font-bold text-white sm:text-lg whitespace-nowrap">{totalSizeMB}<span className="text-foreground/65">{say('/300 MB', '/300 ميجا')}</span></p>
                                      <div className="w-24 h-2 max-sm:hidden bg-white/10 rounded-full ms-2">
                                         <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${(totalSize / (maxSizeMB * 1024 * 1024)) * 100}%` }} />
                                      </div>
                                   </div>
                                </div>
                            </div>

                            {/* Dropzone */}
                            {files.length < 3 && (
                                <div 
                                    data-tour="upload"
                                    onClick={() => fileInputRef.current?.click()}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files)); }}
                                    className="border-2 border-dashed border-purple-500/30 hover:border-purple-500 hover:bg-purple-500/5 rounded-3xl px-5 py-10 sm:p-12 text-center transition-all cursor-pointer group mb-8"
                                >
                                    <input 
                                        type="file" 
                                        multiple 
                                        className="hidden" 
                                        ref={fileInputRef}
                                        onChange={handleFileSelect}
                                        accept={READABLE_TYPES.join(",")}
                                    />
                                    <div className="w-20 h-20 bg-purple-500/10 rounded-[2rem] flex items-center justify-center mx-auto mb-6 group-hover:scale-110 group-hover:bg-purple-500/20 transition-all shadow-[0_0_30px_rgba(168,85,247,0.1)]">
                                        <Upload className="w-10 h-10 text-purple-400" />
                                    </div>
                                    <h3 className="text-2xl font-extrabold text-white mb-2">{say('Drop a file here, or press to choose', 'ارمي الملف هنا، أو دوس واختاره')}</h3>
                                    <p className="text-foreground/70 font-bold text-xs">{say('PDF, PPTX, DOCX, TXT, MD or photos', 'PDF أو PPTX أو DOCX أو TXT أو MD أو صور')}</p>
                                </div>
                            )}

                            {/* File Queue */}
                            <AnimatePresence>
                               {files.length > 0 && (
                                  <div className="space-y-3 mb-8">
                                    {files.map((file, idx) => (
                                       <motion.div 
                                          initial={{ opacity: 0, x: -20 }}
                                          animate={{ opacity: 1, x: 0 }}
                                          exit={{ opacity: 0, scale: 0.9 }}
                                          key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10"
                                       >
                                          <div className="flex items-center gap-4 truncate">
                                             <FileText className="w-6 h-6 text-indigo-400 flex-shrink-0" />
                                             <div className="truncate">
                                                <p className="text-white font-bold text-sm truncate max-w-[48vw] sm:max-w-md">{file.name}</p>
                                                <p className="text-xs font-extrabold text-foreground/70">{(file.size / 1024 / 1024).toFixed(2)} {say('MB', 'ميجا')}</p>
                                             </div>
                                          </div>
                                          <button onClick={() => removeFile(idx)} className="p-2 hover:bg-red-500/20 rounded-xl text-foreground/70 hover:text-red-400 transition-all">
                                             <X className="w-5 h-5" />
                                          </button>
                                       </motion.div>
                                    ))}
                                  </div>
                               )}
                            </AnimatePresence>

                            <Button
                                onClick={handleStartAnalysis}
                                disabled={files.length === 0}
                                className="w-full h-16 rounded-[2rem] bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-base sm:text-lg disabled:opacity-50 transition-all"
                            >
                                {say('Make my study plan', 'اعملي خطة المذاكرة')}
                            </Button>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="analyzing"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white/5 border border-border px-5 py-10 sm:p-12 rounded-[3rem] shadow-2xl text-center backdrop-blur-3xl"
                        >
                            <div className="relative w-32 h-32 mx-auto mb-10">
                                <motion.div
                                    className="absolute inset-0 border-[6px] border-purple-500/10 rounded-[3rem]"
                                />
                                <motion.div
                                    className="absolute inset-0 border-[6px] border-t-purple-500 rounded-[3rem]"
                                    animate={{ rotate: 360, borderRadius: ['3rem', '4rem', '3rem'] }}
                                    transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                />
                                <Loader2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 text-purple-400 animate-spin" />
                            </div>

                            <h2 className="text-3xl font-extrabold mb-4 text-white ">{say('Making your plan', 'بنعمل خطتك')}</h2>
                            <p className="text-purple-400 font-bold animate-pulse mb-10 text-sm wrap-anywhere">
                                {detail || analyzeSteps[step]}
                            </p>

                            <div className="max-w-sm mx-auto space-y-4">
                                {analyzeSteps.map((s, i) => (
                                    <motion.div 
                                      initial={false}
                                      animate={{
                                        scale: i === step ? 1.05 : 1,
                                        opacity: i <= step ? 1 : 0.3
                                      }}
                                      key={i} className="flex items-center gap-4"
                                    >
                                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-lg ${i <= step ? 'bg-purple-500 shadow-purple-500/20' : 'bg-white/5'}`}>
                                            {i < step ? <CheckCircle2 className="w-4 h-4 text-white" /> : <div className="w-2 h-2 bg-white/20 rounded-full" />}
                                        </div>
                                        <span className={`text-sm ${i === step ? 'text-white font-extrabold' : i < step ? 'text-foreground/75 font-bold' : 'text-foreground/65 font-medium'}`}>
                                            {s}
                                        </span>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}

