import React, { useState } from 'react';
import { Check, Copy, Mail, Printer } from 'lucide-react';
import { BrandMark } from '../assets/svgArt';
import { AGE_GROUP_COPY, LANGUAGES, type UiStrings } from '../data/localization';
import { AGE_GROUPS } from '../data/topicsData';
import type { AgeGroupId, LangCode, TabId } from '../types';

interface FooterProps {
  t: UiStrings;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  onNavigate: (tab: TabId) => void;
  onSelectAge: (age: AgeGroupId) => void;
  onPrintSheet: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  t,
  lang,
  onChangeLang,
  onNavigate,
  onSelectAge,
  onPrintSheet,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = () => {
    const email = 'kidolsupport@gmail.com';
    const markCopied = () => {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email).then(markCopied).catch(() => {
        try {
          const el = document.createElement('textarea');
          el.value = email;
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          document.execCommand('copy');
          document.body.removeChild(el);
          markCopied();
        } catch {
          // safe no-op
        }
      });
    } else {
      try {
        const el = document.createElement('textarea');
        el.value = email;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        markCopied();
      } catch {
        // safe no-op
      }
    }
  };

  return (
    <footer className="no-print bg-[#2B2524] text-[#F6EFE4] pt-12 pb-8 mt-auto">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-white/15">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <BrandMark size={52} onDark />
              <span className="font-en-display font-extrabold text-4xl tracking-tight text-white">
                KidOL
              </span>
            </div>
            <p className="text-sm text-[#DED3C5] leading-relaxed max-w-xs m-0">
              {t.footerDesc}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#FFD270] mb-3">{t.footerExplore}</h3>
            <ul className="space-y-2 text-sm list-none p-0 m-0">
              {([
                ['home', t.navHome],
                ['az', t.navAz],
                ['topics', t.navTopics],
                ['stories', t.navStories],
                ['fun', t.navFun],
                ['play', t.navPlay],
                ['notebook', t.navNotebook],
              ] as [TabId, string][]).map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(id)}
                    className="hover:text-[#FFD270] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('home');
                    window.setTimeout(() => {
                      document
                        .getElementById('parent-feedback')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="hover:text-[#FFD270] transition-colors cursor-pointer"
                >
                  {t.feedbackFooterLink}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#FFD270] mb-3">{t.footerAgeWorlds}</h3>
            <ul className="space-y-2 text-sm list-none p-0 m-0">
              {AGE_GROUPS.map((meta) => {
                const copy = AGE_GROUP_COPY[meta.id][lang];
                return (
                  <li key={meta.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAge(meta.id);
                        onNavigate('az');
                      }}
                      className="hover:text-[#FFD270] transition-colors cursor-pointer"
                    >
                      {copy.title} · {copy.rangeLabel}
                    </button>
                  </li>
                );
              })}
            </ul>

            <h3 className="text-sm font-bold text-[#FFD270] mt-6 mb-3">{t.footerAssetsTitle}</h3>
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={onPrintSheet}
                className="inline-flex items-center gap-2 text-sm text-[#E5F6EF] hover:text-[#FFD270] font-bold cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                {t.printSheetBtn}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#FFD270] mb-3">{t.footerLanguages}</h3>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((l) => {
                const active = l.code === lang;
                return (
                  <button
                    key={l.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeLang(l.code)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#FFD270] border-[#FFD270] text-[#242124]'
                        : 'border-white/25 text-[#F6EFE4] hover:border-[#FFD270]'
                    }`}
                  >
                    {l.nativeLabel}
                  </button>
                );
              })}
            </div>

            <h3 className="text-sm font-bold text-[#FFD270] mt-6 mb-3">Contact</h3>
            <div className="space-y-2.5 text-sm">
              <a
                href="mailto:kidolsupport@gmail.com"
                className="inline-block text-[#DED3C5] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors break-all"
              >
                kidolsupport@gmail.com
              </a>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="mailto:kidolsupport@gmail.com?subject=KidOL%20Support"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-bold text-[#E5F6EF] hover:border-[#FFD270] hover:text-[#FFD270] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  Email Support
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-bold text-[#F6EFE4] hover:border-[#FFD270] hover:text-[#FFD270] transition-colors cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#7AE5BE]" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Email
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col gap-1.5 text-xs text-[#CFC3B4]">
          <span>
            © 2026 KidOL — Original watercolor storybook art &amp; expressive voice narration.
          </span>
          <span>
            Developed by{' '}
            <a
              href="https://mozahar34.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#CFC3B4] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors"
            >
              Md Mozaharul Islam
            </a>
            ,{' '}
            <a
              href="https://mozahar34.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#CFC3B4] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors"
            >
              portfolio
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};
