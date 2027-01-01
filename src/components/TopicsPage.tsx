import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Check, Clock, Play, Search, Volume2, X } from 'lucide-react';
import { ArtIcon } from '../assets/svgArt';
import { isFullSceneImage, WATERCOLOR_BY_ART_ID } from '../assets/watercolor';
import type { UiStrings } from '../data/localization';
import { getTopicsByAge } from '../data/topicsData';
import type { AccentCode, AgeGroupId, LangCode } from '../types';
import { getAccent } from '../utils/accentColors';
import { speakText } from '../utils/audio';
import { AgeSwitcher } from './AgeSwitcher';

interface TopicsPageProps {
  ageGroup: AgeGroupId;
  lang: LangCode;
  accent: AccentCode;
  learnedWordIds: string[];
  savedWordIds: string[];
  t: UiStrings;
  onChangeAge: (next: AgeGroupId) => void;
  onToggleLearned: (wordId: string) => void;
  onToggleSaved: (wordId: string) => void;
  onStartTopicQuiz: (topicId: string) => void;
}

export const TopicsPage: React.FC<TopicsPageProps> = ({
  ageGroup,
  lang,
  accent,
  learnedWordIds,
  savedWordIds,
  t,
  onChangeAge,
  onToggleLearned,
  onToggleSaved,
  onStartTopicQuiz,
}) => {
  const topics = getTopicsByAge(ageGroup);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [topicQuery, setTopicQuery] = useState('');
  const [wordQuery, setWordQuery] = useState('');

  useEffect(() => {
    setSelectedTopicId(null);
    setTopicQuery('');
    setWordQuery('');
  }, [ageGroup]);

  const activeTopic = topics.find((tp) => tp.id === selectedTopicId) || null;
  const normalizedTopicQuery = topicQuery.trim().toLowerCase();
  const filteredTopics = topics.filter((topic) => {
    if (!normalizedTopicQuery) return true;
    return (
      topic.title[lang].toLowerCase().includes(normalizedTopicQuery) ||
      topic.title.en.toLowerCase().includes(normalizedTopicQuery) ||
      topic.subtitle[lang].toLowerCase().includes(normalizedTopicQuery) ||
      topic.items.some((i) => i.word.toLowerCase().includes(normalizedTopicQuery))
    );
  });

  const handleSpeak = (id: string, text: string, rate = 0.9) => {
    setSpeakingId(id);
    speakText(text, {
      accent,
      rate,
      mood: 'word',
      onEnd: () => setSpeakingId(null),
    });
  };

  if (activeTopic) {
    const ac = getAccent(activeTopic.accentIndex);
    const normalizedWordQuery = wordQuery.trim().toLowerCase();
    const visibleItems = activeTopic.items.filter((item) => {
      if (!normalizedWordQuery) return true;
      return (
        item.word.toLowerCase().includes(normalizedWordQuery) ||
        item.phonics.toLowerCase().includes(normalizedWordQuery) ||
        item.example.toLowerCase().includes(normalizedWordQuery) ||
        item.exampleTwo.toLowerCase().includes(normalizedWordQuery) ||
        item.fact.toLowerCase().includes(normalizedWordQuery)
      );
    });
    return (
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-10 space-y-6">
        <button
          type="button"
          onClick={() => {
            setSelectedTopicId(null);
            setWordQuery('');
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-xl text-sm font-bold text-[#534C52] hover:text-[#C63F2C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t.backToTopics}
        </button>

        <div
          className="rounded-[28px] border-2 p-6 md:p-8 flex flex-wrap items-center justify-between gap-5"
          style={{ backgroundColor: ac.soft, borderColor: ac.border }}
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-28 h-28 md:w-32 md:h-32 rounded-[22px] bg-white p-2 shrink-0 flex items-center justify-center">
              <ArtIcon artId={activeTopic.artwork} className="w-full h-full" label={activeTopic.title.en} />
            </div>
            <div>
              <h1 className="font-display font-bold text-2xl md:text-3xl text-[#242124] m-0">
                {activeTopic.title[lang]}
              </h1>
              <p className="text-sm text-[#534C52] mt-1 m-0">{activeTopic.subtitle[lang]}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartTopicQuiz(activeTopic.id)}
            className="btn-press inline-flex items-center gap-2 min-h-[48px] px-6 py-2.5 rounded-2xl text-white font-extrabold cursor-pointer"
            style={{ backgroundColor: ac.main, boxShadow: `0 4px 0 ${ac.lip}` }}
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            {t.quizTopicBtn}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search
              className="w-4 h-4 text-[#6B6369] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              role="searchbox"
              value={wordQuery}
              onChange={(e) => setWordQuery(e.target.value)}
              placeholder={t.searchWordsPlaceholder}
              aria-label={t.searchWordsPlaceholder}
              className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-2xl border-2 border-[#E6DAC8] bg-white text-sm font-semibold text-[#242124] focus:outline-none focus:border-[#265EC4]"
            />
            {wordQuery && (
              <button
                type="button"
                onClick={() => setWordQuery('')}
                aria-label={t.clearBtn}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#534C52] hover:text-[#242124] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {normalizedWordQuery && (
            <span className="text-xs font-bold text-[#534C52] tabular-nums">
              {visibleItems.length} / {activeTopic.items.length}
            </span>
          )}
        </div>

        {visibleItems.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-[#CBBBA4] rounded-2xl p-6 text-center text-sm font-bold text-[#534C52]">
            {t.noSearchResults}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleItems.map((item) => {
            const wAc = getAccent(item.accentIndex);
            const learned = learnedWordIds.includes(item.id);
            const saved = savedWordIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="bg-white border border-[#E6DAC8] rounded-[26px] p-5 md:p-6 flex flex-col gap-4 shadow-[0_3px_0_rgba(36,33,36,0.04)]"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={
                      isFullSceneImage(WATERCOLOR_BY_ART_ID[item.artwork])
                        ? 'w-36 md:w-44 aspect-[4/3] rounded-[18px] overflow-hidden shrink-0 flex items-center justify-center'
                        : 'w-28 h-28 md:w-36 md:h-36 rounded-[22px] p-2 shrink-0 flex items-center justify-center'
                    }
                    style={{ backgroundColor: wAc.soft }}
                  >
                    <ArtIcon artId={item.artwork} className="w-full h-full" label={item.word} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-en-display font-bold text-3xl text-[#242124] m-0">
                        {item.word}
                      </h2>
                      {item.swatch && (
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 inline-block shrink-0"
                          style={{ backgroundColor: item.swatch }}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-sm font-bold m-0 mt-0.5" style={{ color: wAc.main }}>
                      {item.phonics} · <span className="text-[#6B6369] font-semibold">{item.ipa}</span> ·{' '}
                      <span className="text-[#6B6369] font-semibold">{item.pos}</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="bg-[#F8F1E6] rounded-2xl px-4 py-3 text-sm font-en-content">
                    <span className="font-bold text-[#6B6369] mr-1.5">{t.exampleOneLabel}:</span>
                    <span className="font-semibold text-[#242124]">{item.example}</span>
                  </div>
                  <div className="bg-[#FFFBF5] border border-[#E6DAC8] rounded-2xl px-4 py-3 text-sm font-en-content">
                    <span className="font-bold text-[#6B6369] mr-1.5">{t.exampleTwoLabel}:</span>
                    <span className="text-[#242124]">{item.exampleTwo}</span>
                  </div>
                </div>

                <p className="text-xs text-[#534C52] m-0">
                  <strong className="text-[#242124]">{t.funFactLabel}:</strong> {item.fact}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                  <button
                    type="button"
                    onClick={() => handleSpeak(item.id, `${item.word}. ${item.example}`, 0.92)}
                    className={`btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl text-white font-bold text-sm cursor-pointer ${
                      speakingId === item.id ? 'speaking-pulse' : ''
                    }`}
                    style={{ backgroundColor: wAc.main }}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    {t.readJokeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpeak(`${item.id}_slow`, item.example, 0.8)}
                    className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-[#FFFBF5] border border-[#CBBBA4] text-[#242124] font-bold text-sm cursor-pointer hover:bg-[#F8F1E6]"
                  >
                    <Clock className="w-4 h-4 text-[#265EC4]" aria-hidden="true" />
                    {t.speedSlow}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLearned(item.id)}
                    aria-pressed={learned}
                    className={`btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-bold text-sm cursor-pointer ${
                      learned
                        ? 'bg-[#E5F6EF] border-[#147A58] text-[#0A4733]'
                        : 'bg-white border-[#CBBBA4] text-[#242124] hover:bg-[#F8F1E6]'
                    }`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    {learned ? t.learnedBadge : t.markLearned}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSaved(item.id)}
                    aria-pressed={saved}
                    className={`btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-bold text-sm cursor-pointer ml-auto ${
                      saved
                        ? 'bg-[#FFF4D6] border-[#945C00] text-[#4A2E00]'
                        : 'bg-white border-[#CBBBA4] text-[#242124] hover:bg-[#F8F1E6]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
                    {saved ? t.savedWord : t.saveWord}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-10 space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(1.75rem,3.6vw,2.6rem)] text-[#242124] m-0">
            {t.topicsPageTitle}
          </h1>
          <p className="text-[#534C52] mt-1 m-0">{t.topicsPageSubtitle}</p>
        </div>
        <div className="text-sm font-bold text-[#147A58]">{t.uniqueGroupNote}</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AgeSwitcher ageGroup={ageGroup} lang={lang} onChange={onChangeAge} compact />

        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search
            className="w-4 h-4 text-[#6B6369] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            role="searchbox"
            value={topicQuery}
            onChange={(e) => setTopicQuery(e.target.value)}
            placeholder={t.searchTopicsPlaceholder}
            aria-label={t.searchTopicsPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-2xl border-2 border-[#E6DAC8] bg-white text-sm font-semibold text-[#242124] focus:outline-none focus:border-[#265EC4]"
          />
          {topicQuery && (
            <button
              type="button"
              onClick={() => setTopicQuery('')}
              aria-label={t.clearBtn}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#534C52] hover:text-[#242124] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {filteredTopics.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-[#CBBBA4] rounded-2xl p-6 text-center text-sm font-bold text-[#534C52]">
          {t.noSearchResults}
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredTopics.map((topic) => {
          const ac = getAccent(topic.accentIndex);
          const doneCount = topic.items.filter((i) => learnedWordIds.includes(i.id)).length;
          const pct = Math.round((doneCount / topic.items.length) * 100);
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => setSelectedTopicId(topic.id)}
              className="card-lift text-left bg-white border border-[#E6DAC8] rounded-[26px] p-5 flex flex-col gap-4 cursor-pointer shadow-[0_3px_0_rgba(36,33,36,0.04)] hover:border-[#CBBBA4]"
            >
              <div className="flex items-center gap-4">
                <div
                  className="w-24 h-24 rounded-[20px] p-2 shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: ac.soft }}
                >
                  <ArtIcon artId={topic.artwork} className="w-full h-full" label={topic.title.en} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-xl text-[#242124] m-0">
                    {topic.title[lang]}
                  </h2>
                  <p className="text-sm text-[#534C52] mt-1 m-0">{topic.subtitle[lang]}</p>
                </div>
              </div>

              <div className="space-y-1.5 mt-auto">
                <div className="flex items-center justify-between text-xs font-bold text-[#534C52] tabular-nums">
                  <span>
                    {topic.items.length} {t.wordsLabel}
                  </span>
                  <span style={{ color: ac.main }}>
                    {doneCount}/{topic.items.length}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#F0E7D8] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: ac.main }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
};
