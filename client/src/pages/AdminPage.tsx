import React from 'react';
import { useAuth } from '@/_core/hooks/useAuth';
import { useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { ShieldAlert, Trash2, ShieldCheck, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { useLanguage } from "@/contexts/LanguageContext";

export default function AdminPage() {
    const { say } = useLanguage();
    const { user, loading } = useAuth();
    const [_, setLocation] = useLocation();

    React.useEffect(() => {
        if (!loading && (!user || user.role !== 'admin')) {
            setLocation('/dashboard');
            toast.error(say('This page is for admins only.', 'الصفحة دي للأدمن بس.'));
        }
    }, [user, loading, setLocation]);

    const utils = trpc.useUtils();
    const posts = trpc.community.getPosts.useQuery(undefined, { enabled: user?.role === 'admin' });
    const deletePost = trpc.community.deletePost.useMutation({
        onSuccess: () => {
            utils.community.getPosts.invalidate();
            toast.success(say('Post deleted.', 'البوست اتمسح.'));
        }
    });

    if (loading || !user || user.role !== 'admin') {
        return <div className="dark min-h-screen bg-[#0A0A0F] text-foreground flex items-center justify-center">{say('Please wait...', 'ثواني...')}</div>;
    }

    return (
        <div className="dark min-h-screen bg-[#0A0A0F] text-foreground pt-20 px-4 sm:px-8">
            <div className="max-w-6xl mx-auto">
                <header className="mb-12 flex items-center gap-6">
                    <div className="w-16 h-16 shrink-0 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                        <ShieldAlert className="text-red-500 w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-3xl sm:text-5xl font-extrabold text-red-500">{say('Admin page', 'صفحة الأدمن')}</h1>
                        <p className="text-foreground/70 font-medium">{say('Read and delete posts.', 'اقرا البوستات وامسحها.')}</p>
                    </div>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
                     <div className="p-8 rounded-[2.5rem] bg-card/30 border border-border/50">
                        <ShieldCheck className="text-emerald-500 w-10 h-10 mb-4" />
                        <h3 className="text-2xl font-bold mb-2">{say('The site', 'الموقع')}</h3>
                        <p className="text-emerald-500 text-sm font-bold ">{say('Everything works', 'كله شغال')}</p>
                    </div>
                    <div className="p-8 rounded-[2.5rem] bg-card/30 border border-border/50">
                        <Search className="text-blue-500 w-10 h-10 mb-4" />
                        <h3 className="text-2xl font-bold mb-2">{say('All posts', 'كل البوستات')}</h3>
                        <p className="text-foreground/75 text-sm">{posts.data?.length || 0} {say('posts', 'بوست')}</p>
                    </div>
                </div>

                <div className="p-4 sm:p-10 rounded-[2rem] sm:rounded-[3rem] bg-card/30 border border-border/50">
                    <h2 className="text-3xl font-extrabold mb-8 border-b border-border pb-4">{say('Posts', 'البوستات')}</h2>
                    
                    <ScrollArea className="h-[600px] pe-4 [&>[data-slot=scroll-area-viewport]>div]:block!">
                        <div className="space-y-6">
                            {posts.data?.map((post: any) => (
                                <div key={post.id} className="p-6 rounded-3xl bg-white/[0.02] border border-border/50 hover:border-red-500/30 transition-colors flex flex-col lg:flex-row justify-between items-start gap-4 group">
                                    <div className="flex gap-4 max-w-2xl">
                                        <Avatar className="border border-border mt-1">
                                            <AvatarImage src={post.authorAvatar || undefined} />
                                            <AvatarFallback>{post.authorName?.[0] || 'U'}</AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="flex items-center gap-3 mb-2">
                                                <span className="font-bold">{post.authorName}</span>
                                                <span className="text-xs text-foreground/65 ">{new Date(post.createdAt).toLocaleString()}</span>
                                            </div>
                                            <h4 className="text-lg font-bold text-foreground/80 mb-1">{post.title}</h4>
                                            <p className="text-sm text-foreground/70 wrap-anywhere">{post.content}</p>
                                        </div>
                                    </div>
                                    <Button 
                                        variant="destructive" 
                                        className="rounded-xl font-bold bg-red-600 hover:bg-red-700 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
                                        onClick={() => {
                                            if (confirm(say('Delete this post?', 'تمسح البوست ده؟'))) {
                                                deletePost.mutate({ postId: post.id });
                                            }
                                        }}
                                        disabled={deletePost.isPending}
                                    >
                                        <Trash2 className="w-4 h-4 me-2" />
                                        {say('Delete', 'امسح')}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            </div>
        </div>
    );
}
