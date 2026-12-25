import { serverText } from "@/lib/serverText";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { motion } from "framer-motion";
import { BookOpen, Play, Plus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { FlashCardStudy } from "@/components/study/FlashCardStudy";
import { useLanguage } from "@/contexts/LanguageContext";

export default function FlashCardsPage() {
  const { say } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [showCreateDeck, setShowCreateDeck] = useState(false);
  const [deckTitle, setDeckTitle] = useState("");
  const [deckDescription, setDeckDescription] = useState("");
  const [selectedDeck, setSelectedDeck] = useState<number | null>(null);
  const [showAddCard, setShowAddCard] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isStudying, setIsStudying] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const openDeck = (deckId: number | null) => {
    setSelectedDeck(deckId);
    setIsStudying(false);
    setIsDeleting(false);
    setShowAddCard(false);
  };

  const { data: decks, isLoading: decksLoading } = trpc.flashCards.getDecks.useQuery(undefined, { enabled: isAuthenticated });
  const { data: cards } = trpc.flashCards.getCards.useQuery(
    { deckId: selectedDeck! },
    { enabled: isAuthenticated && selectedDeck !== null }
  );

  const utils = trpc.useUtils();

  const createDeckMutation = trpc.flashCards.createDeck.useMutation({
    onSuccess: () => {
      setDeckTitle("");
      setDeckDescription("");
      setShowCreateDeck(false);
      utils.flashCards.getDecks.invalidate();
    },
  });

  const addCardMutation = trpc.flashCards.addCard.useMutation({
    onSuccess: () => {
      setQuestion("");
      setAnswer("");
      setShowAddCard(false);
      utils.flashCards.invalidate();
    },
    onError: error => toast.error(serverText(error.message)),
  });

  const deleteDeckMutation = trpc.flashCards.deleteDeck.useMutation({
    onSuccess: () => {
      openDeck(null);
      utils.flashCards.invalidate();
      utils.studyTools.getSaved.invalidate();
    },
    onError: error => toast.error(serverText(error.message)),
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-foreground mb-4">{say('Flash cards', 'كروت المراجعة')}</h1>
          <p className="text-foreground/75 mb-8">{say('Sign in to make and study flash cards', 'ادخل بحسابك عشان تعمل كروت وتذاكرها')}</p>
          <Button onClick={() => setLocation("/")} className="bg-indigo-600 hover:bg-indigo-700">
            {say('Go to the home page', 'ارجع للرئيسية')}
          </Button>
        </div>
      </div>
    );
  }

  const handleCreateDeck = async () => {
    if (!deckTitle.trim()) return;
    await createDeckMutation.mutateAsync({
      title: deckTitle,
      description: deckDescription,
    });
  };

  const handleAddCard = async () => {
    if (!question.trim() || !answer.trim() || !selectedDeck) return;
    await addCardMutation.mutateAsync({
      deckId: selectedDeck,
      question,
      answer,
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 sm:px-6 pt-24 sm:pt-28 pb-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <BookOpen className="w-8 h-8 text-indigo-400" />
              <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                {say('Flash cards', 'كروت المراجعة')}
              </h1>
            </div>
            <Button
              onClick={() => setShowCreateDeck(!showCreateDeck)}
              className="bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-700 hover:to-cyan-700 text-foreground"
            >
              <Plus className="w-5 h-5 me-2" />
              {say('New deck', 'مجموعة جديدة')}
            </Button>
          </div>
          <p className="text-foreground/75">{say('Make cards and test yourself with them', 'اعمل كروت واختبر نفسك بيها')}</p>
        </motion.div>

        {/* Create Deck Form */}
        {showCreateDeck && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-background border border-indigo-500/20 rounded-2xl p-6 mb-8 backdrop-blur-sm"
          >
            <h2 className="text-2xl font-bold mb-4">{say('Make a new deck', 'اعمل مجموعة جديدة')}</h2>
            <div className="space-y-4">
              <input
                type="text"
                placeholder={say('Deck name', 'اسم المجموعة')}
                value={deckTitle}
                onChange={(e) => setDeckTitle(e.target.value)}
                className="w-full bg-background border border-indigo-500/30 rounded-lg px-4 py-3 text-foreground placeholder-foreground/40 focus:outline-none focus:border-indigo-500/60 transition-all duration-300"
              />
              <textarea
                placeholder={say('Description (optional)', 'وصف (لو حابب)')}
                value={deckDescription}
                onChange={(e) => setDeckDescription(e.target.value)}
                className="w-full bg-background border border-indigo-500/30 rounded-lg px-4 py-3 text-foreground placeholder-foreground/40 focus:outline-none focus:border-indigo-500/60 transition-all duration-300 h-24 resize-none"
              />
              <div className="flex gap-3">
                <Button
                  onClick={handleCreateDeck}
                  disabled={createDeckMutation.isPending}
                  className="bg-indigo-600 hover:bg-indigo-700 text-foreground"
                >
                  {createDeckMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : say('Make deck', 'اعمل المجموعة')}
                </Button>
                <Button
                  onClick={() => setShowCreateDeck(false)}
                  className="bg-background border border-foreground/20 hover:border-foreground/40 text-foreground"
                >
                  {say('Cancel', 'إلغاء')}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Decks Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
        >
          {decksLoading ? (
            <div className="col-span-full flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            </div>
          ) : decks && decks.length > 0 ? (
            decks.map((deck) => (
              <motion.div
                key={deck.id}
                whileHover={{ scale: 1.05 }}
                onClick={() => openDeck(deck.id)}
                className={`p-6 rounded-2xl cursor-pointer transition-all duration-300 border ${
                  selectedDeck === deck.id
                    ? "bg-indigo-600/20 border-indigo-500/60"
                    : "bg-background border-indigo-500/20 hover:border-indigo-500/40"
                }`}
              >
                <h3 className="text-xl font-bold text-foreground mb-2">{deck.title}</h3>
                <p className="text-foreground/75 text-sm mb-4">{deck.description}</p>
                <p className="text-indigo-400 font-semibold">{deck.cardCount || 0} {say('cards', 'كارت')}</p>
              </motion.div>
            ))
          ) : (
            <div className="col-span-full text-center py-12">
              <p className="text-foreground/75">{say('No decks yet. Make one here, or open a task in your schedule and press Flash cards.', 'مفيش مجموعات لسه. اعمل واحدة هنا، أو افتح مهمة من جدولك ودوس على كروت المراجعة.')}</p>
            </div>
          )}
        </motion.div>

        {/* Selected Deck Details */}
        {selectedDeck && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-background border border-indigo-500/20 rounded-2xl p-5 sm:p-8 backdrop-blur-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h2 className="text-2xl sm:text-3xl font-bold">
                {decks?.find((d) => d.id === selectedDeck)?.title}
              </h2>
              <div className="flex flex-wrap gap-2">
                {!!cards?.length && (
                  <Button onClick={() => setIsStudying(!isStudying)} className="bg-purple-600 hover:bg-purple-700 text-white">
                    <Play className="w-4 h-4 fill-current" />
                    {isStudying ? say('Show all cards', 'وريني كل الكروت') : say('Study', 'ذاكر')}
                  </Button>
                )}
                <Button variant="outline" onClick={() => { setIsStudying(false); setShowAddCard(!showAddCard); }}>
                  <Plus className="w-5 h-5" />
                  {say('Add card', 'ضيف كارت')}
                </Button>
                <Button variant="outline" aria-label={say('Delete deck', 'امسح المجموعة')} onClick={() => setIsDeleting(!isDeleting)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {isDeleting && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10">
                <p>{say("Delete this deck and all its cards? You can't get them back.", 'تمسح المجموعة وكل كروتها؟ مش هتقدر ترجّعهم.')}</p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setIsDeleting(false)}>{say('Keep it', 'خليها')}</Button>
                  <Button
                    onClick={() => deleteDeckMutation.mutate({ deckId: selectedDeck })}
                    disabled={deleteDeckMutation.isPending}
                    className="bg-rose-600 hover:bg-rose-700 text-white"
                  >
                    {say('Delete', 'امسح')}
                  </Button>
                </div>
              </div>
            )}

            {/* Add Card Form */}
            {showAddCard && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-background/50 border border-indigo-500/20 rounded-lg p-6 mb-6"
              >
                <h3 className="text-xl font-bold mb-4">{say('New card', 'كارت جديد')}</h3>
                <div className="space-y-4">
                  <textarea
                    placeholder={say('Question', 'السؤال')}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    className="w-full bg-background border border-indigo-500/30 rounded-lg px-4 py-3 text-foreground placeholder-foreground/40 focus:outline-none focus:border-indigo-500/60 transition-all duration-300 h-20 resize-none"
                  />
                  <textarea
                    placeholder={say('Answer', 'الإجابة')}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    className="w-full bg-background border border-indigo-500/30 rounded-lg px-4 py-3 text-foreground placeholder-foreground/40 focus:outline-none focus:border-indigo-500/60 transition-all duration-300 h-20 resize-none"
                  />
                  <div className="flex gap-3">
                    <Button
                      onClick={handleAddCard}
                      disabled={addCardMutation.isPending}
                      className="bg-cyan-600 hover:bg-cyan-700 text-foreground"
                    >
                      {addCardMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : say('Add card', 'ضيف كارت')}
                    </Button>
                    <Button
                      onClick={() => setShowAddCard(false)}
                      className="bg-background border border-foreground/20 hover:border-foreground/40 text-foreground"
                    >
                      {say('Cancel', 'إلغاء')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {isStudying && cards ? <FlashCardStudy key={selectedDeck} cards={cards} /> : <div className="space-y-4">
              <h3 className="text-xl font-bold mb-4">{say('Cards (', 'الكروت (')}{cards?.length || 0})</h3>
              {cards && cards.length > 0 ? (
                cards.map((card, idx) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="p-4 bg-background/50 border border-indigo-500/20 rounded-lg hover:border-indigo-500/40 transition-all duration-300"
                  >
                    <p dir="auto" className="font-semibold text-foreground mb-2">{card.question}</p>
                    <p dir="auto" className="text-foreground/70 text-sm">{card.answer}</p>
                  </motion.div>
                ))
              ) : (
                <p className="text-foreground/75 text-center py-8">{say('No cards yet. Add your first card!', 'مفيش كروت لسه. ضيف أول كارت!')}</p>
              )}
            </div>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
