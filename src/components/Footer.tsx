import React, { useState } from 'react';
import { Check, Copy, Mail, Printer } from 'lucide-react';
import { BrandMark } from '../assets/svgArt';
import { AGE_GROUP_COPY, type UiStrings } from '../data/localization';
import { AGE_GROUPS } from '../data/topicsData';
import type { AgeGroupId, LangCode, TabId } from '../types';

interface FooterProps {
  t: UiStrings;
  lang: LangCode;
  onNavigate: (tab: TabId) => void;
  onSelectAge: (age: AgeGroupId) => void;
  onPrintSheet: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  t,
  lang,
  onNavigate,
  onSelectAge,
  onPrintSheet,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const currentYear = new Date().getFullYear();
  const copyrightYear = currentYear > 2026 ? `2026–${currentYear}` : '2026';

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
    <footer className="no-print bg-[#2B2524] text-[#F6EFE4] pt-12 pb-8 mt-auto border-t border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-8 border-b border-white/15">
          {/* Brand summary */}
          <div className="lg:col-span-3 space-y-3.5">
            <div className="flex items-center gap-3">
              <BrandMark size={50} onDark />
              <span className="font-en-display font-extrabold text-3xl md:text-4xl tracking-tight text-white">
                KidOL
              </span>
            </div>
            <p className="text-sm text-[#DED3C5] leading-relaxed max-w-[22rem] m-0">
              {t.footerDesc}
            </p>
            <div className="text-xs font-semibold text-[#FFD270]/90 pt-0.5">
              Ages 3–10 · Ad-Free · Kid-Safe
            </div>
          </div>

          {/* Explore links arranged compactly in 2 columns */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold text-[#FFD270] tracking-wide mb-3.5">
              {t.footerExplore}
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm list-none p-0 m-0">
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
                    className="text-[#EAE0D2] hover:text-[#FFD270] transition-colors cursor-pointer text-left"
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
                  className="text-[#EAE0D2] hover:text-[#FFD270] transition-colors cursor-pointer text-left"
                >
                  {t.feedbackFooterLink}
                </button>
              </li>
            </ul>
          </div>

          {/* Learning Levels & Printables */}
          <div className="lg:col-span-3 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-[#FFD270] tracking-wide mb-3.5">
                {t.footerAgeWorlds}
              </h3>
              <ul className="space-y-2.5 text-sm list-none p-0 m-0">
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
                        className="group inline-flex items-center gap-2 text-left text-[#EAE0D2] hover:text-[#FFD270] transition-colors cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0 opacity-90 group-hover:scale-125 transition-transform"
                          style={{ backgroundColor: meta.accentHex }}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">
                          {copy.title} — {copy.rangeLabel}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#FFD270] tracking-wide mb-2.5">
                {t.footerAssetsTitle}
              </h3>
              <button
                type="button"
                onClick={onPrintSheet}
                className="inline-flex items-center gap-2 text-sm text-[#E5F6EF] hover:text-[#FFD270] font-bold cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.printSheetBtn}
              </button>
            </div>
          </div>

          {/* Contact Card */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#FFD270] tracking-wide m-0">Contact</h3>
              <a
                href="mailto:kidolsupport@gmail.com"
                className="inline-block text-sm text-[#F6EFE4] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors break-all"
              >
                kidolsupport@gmail.com
              </a>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href="mailto:kidolsupport@gmail.com?subject=KidOL%20Support"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFD270] text-[#242124] text-xs font-extrabold hover:brightness-105 transition-all"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  Email Support
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-white/25 text-xs font-bold text-[#F6EFE4] hover:border-[#FFD270] hover:text-[#FFD270] transition-colors cursor-pointer"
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

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#CFC3B4]">
          <span>
            © {copyrightYear} KidOL — Original watercolor storybook art &amp; expressive voice narration.
          </span>
          <span>
            Developed by{' '}
            <a
              href="https://mozahar34.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#EAE0D2] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors"
            >
              Md Mozaharul Islam
            </a>
            ,{' '}
            <a
              href="https://mozahar34.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#EAE0D2] hover:text-[#FFD270] hover:underline underline-offset-2 transition-colors"
            >
              portfolio
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};
