import React from 'react';
import { BookMarked, Globe, Printer, Star } from 'lucide-react';
import { BrandMark } from '../assets/svgArt';
import { LANGUAGES, type UiStrings } from '../data/localization';
import type { LangCode, TabId } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  stars: number;
  lang: LangCode;
  t: UiStrings;
  onOpenSettings: () => void;
  onPrintSheet: () => void;
  savedCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onNavigate,
  stars,
  lang,
  t,
  onOpenSettings,
  onPrintSheet,
  savedCount,
}) => {
  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  const navItems: { id: TabId; label: string }[] = [
    { id: 'az', label: t.navAz },
    { id: 'topics', label: t.navTopics },
    { id: 'stories', label: t.navStories },
    { id: 'fun', label: t.navFun },
    { id: 'play', label: t.navPlay },
  ];

  return (
    <header className="no-print sticky top-0 z-40 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E6DAC8]">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 h-[72px] md:h-[82px] flex items-center justify-between gap-3 md:gap-6">
        {/* Zone 1: Brand wordmark (single line, prominent) */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="KidOL Home"
          className="inline-flex items-center gap-2.5 sm:gap-3 min-h-[44px] shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-2"
        >
          <BrandMark size={44} />
          <span className="font-en-display font-extrabold text-[1.85rem] md:text-[2.35rem] leading-none tracking-tight text-[#C63F2C]">
            KidOL
          </span>
        </button>

        {/* Zone 2: 5 focused single-line learning tabs */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 lg:gap-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center min-h-[44px] px-3.5 py-2 text-sm font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#C63F2C] bg-[#FFEAE5]'
                    : 'text-[#534C52] hover:text-[#242124] hover:bg-[#F8F1E6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Stars + grouped secondary utilities (Notebook & Print) + Language */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#FFF4D6] text-[#4A2E00] border border-[#F2D28B] text-sm font-extrabold tabular-nums whitespace-nowrap"
            aria-label={`${t.starsLabel}: ${stars}`}
            data-testid="header-stars"
          >
            <Star className="w-4 h-4 fill-[#F6B72B] text-[#945C00]" aria-hidden="true" />
            <span>{stars}</span>
          </div>

          <div
            role="group"
            aria-label="Study tools"
            className="inline-flex items-center rounded-xl border border-[#CBBBA4] bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onNavigate('notebook')}
              aria-label={`${t.navNotebook} (${savedCount})`}
              aria-current={activeTab === 'notebook' ? 'page' : undefined}
              title={t.navNotebook}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'notebook'
                  ? 'bg-[#147A58] text-white'
                  : 'text-[#242124] hover:bg-[#F8F1E6]'
              }`}
            >
              <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{t.navNotebook}</span>
              {savedCount > 0 && (
                <span className="tabular-nums text-xs opacity-90">{savedCount}</span>
              )}
            </button>
            <span className="w-px h-6 bg-[#E6DAC8] hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={onPrintSheet}
              aria-label={t.printSheetBtn}
              title={t.printSheetBtn}
              className="hidden sm:inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 text-[#242124] hover:bg-[#F8F1E6] cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4 shrink-0 text-[#265EC4]" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settingsTitle}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white border border-[#CBBBA4] text-[#242124] text-sm font-extrabold whitespace-nowrap cursor-pointer hover:bg-[#F8F1E6] transition-colors"
          >
            <Globe className="w-4 h-4 text-[#C63F2C] shrink-0" aria-hidden="true" />
            <span>{currentLang.shortCode}</span>
          </button>
        </div>
      </div>

      {/* Mobile horizontal single-line nav row with 44px minimum touch targets */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden flex items-center gap-1 px-2.5 py-1 overflow-x-auto border-t border-[#E6DAC8] bg-[#FFFBF5]"
      >
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'home' ? 'text-[#C63F2C] bg-[#FFEAE5]' : 'text-[#534C52]'
          }`}
        >
          {t.navHome}
        </button>
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#C63F2C] bg-[#FFEAE5]' : 'text-[#534C52]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
