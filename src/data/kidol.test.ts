import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_AZ_ENTRIES, getAzByAge } from './azData';
import { LANGUAGES, STRINGS } from './localization';
import { ALL_JOKES, ALL_RIDDLES, ALL_SILLY_FACTS, ALL_STORIES, ALL_TONGUE_TWISTERS } from './storiesAndFun';
import { ALL_WORDS } from './topicsData';
import { buildQuizQuestions, checkAlliteration } from '../utils/quizEngine';

test('all 3 age groups have all 26 letters A-Z', () => {
  for (const age of ['ages_3_4', 'ages_5_7', 'ages_8_10'] as const) {
    const entries = getAzByAge(age);
    assert.equal(entries.length, 26, `Expected 26 entries for ${age}`);
    const letters = entries.map((e) => e.letter).join('');
    assert.equal(letters, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  }
});

test('every single word in all 78 A-Z sentences starts with that exact letter', () => {
  for (const entry of ALL_AZ_ENTRIES) {
    assert.equal(
      checkAlliteration(entry.letter, entry.sentence),
      true,
      `Alliteration failed for ${entry.ageGroup} ${entry.letter}: "${entry.sentence}"`
    );
  }
});

test('zero duplicate A-Z sentences and zero duplicate headline words across all 3 age groups', () => {
  const sentences = ALL_AZ_ENTRIES.map((e) => e.sentence.toLowerCase());
  assert.equal(new Set(sentences).size, sentences.length, 'Found duplicate A-Z sentence!');

  const headlines = ALL_AZ_ENTRIES.map((e) => e.headlineWord.toLowerCase());
  assert.equal(new Set(headlines).size, headlines.length, 'Found duplicate A-Z headline word!');
});

test('zero duplicate vocabulary words across all 3 age groups', () => {
  const words = ALL_WORDS.map((w) => w.word.toLowerCase());
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const w of words) {
    if (seen.has(w)) dupes.push(w);
    seen.add(w);
  }
  assert.deepEqual(dupes, [], `Found repeated vocab words across age groups: ${dupes.join(', ')}`);
});

test('zero duplicate stories, jokes, riddles, twisters, and silly facts', () => {
  assert.equal(new Set(ALL_STORIES.map((s) => s.title.toLowerCase())).size, ALL_STORIES.length);
  assert.equal(new Set(ALL_JOKES.map((j) => j.setup.toLowerCase())).size, ALL_JOKES.length);
  assert.equal(new Set(ALL_RIDDLES.map((r) => r.clue.toLowerCase())).size, ALL_RIDDLES.length);
  assert.equal(
    new Set(ALL_TONGUE_TWISTERS.map((t) => t.phrase.toLowerCase())).size,
    ALL_TONGUE_TWISTERS.length
  );
  assert.equal(
    new Set(ALL_SILLY_FACTS.map((f) => f.headline.toLowerCase())).size,
    ALL_SILLY_FACTS.length
  );
});

test('all 6 UI languages define every required string key', () => {
  assert.equal(LANGUAGES.length, 6);
  const enKeys = Object.keys(STRINGS.en);
  for (const lang of LANGUAGES) {
    const dict = STRINGS[lang.code];
    assert.ok(dict, `Missing dictionary for ${lang.code}`);
    for (const key of enKeys) {
      const value = (dict as unknown as Record<string, string>)[key];
      assert.equal(typeof value, 'string', `Missing key ${key} in ${lang.code}`);
      assert.ok(value.trim().length > 0, `Empty key ${key} in ${lang.code}`);
    }
  }
});

test('quiz engine produces valid non-empty questions for all 3 age groups', () => {
  for (const age of ['ages_3_4', 'ages_5_7', 'ages_8_10'] as const) {
    const qs = buildQuizQuestions(age, null, 0);
    assert.ok(qs.length >= 4, `Expected >=4 quiz questions for ${age}`);
    for (const q of qs) {
      assert.ok(q.spokenText.trim().length > 0);
    }
  }
});

test('all 6 UI languages include Character Friends and Storybook Badges keys', () => {
  for (const lang of LANGUAGES) {
    const dict = STRINGS[lang.code];
    assert.ok(dict.meetFriendsHeading.trim().length > 0);
    assert.ok(dict.sayHelloBtn.trim().length > 0);
    assert.ok(dict.badgesHeading.trim().length > 0);
    assert.ok(dict.badgeUnlocked.trim().length > 0);
    assert.ok(dict.badgeLocked.trim().length > 0);
  }
});

test('watercolor art files exist for hero, all 3 worlds, and core story characters', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const wcDir = path.resolve(process.cwd(), 'public/assets/watercolor');
  const files = fs.readdirSync(wcDir).filter((f) => /\.png$/i.test(f));
  assert.ok(files.length >= 24, `Expected at least 24 transparent PNG images, found ${files.length}`);

  const wcSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/assets/watercolor.ts'), 'utf8');
  const assetRefs = [...wcSrc.matchAll(/'(\/assets\/[^']+)'/g)].map((m) => m[1]);
  assert.ok(assetRefs.length >= 24, 'Expected at least 24 asset paths registered in watercolor.ts');
  for (const ref of assetRefs) {
    const absPath = path.resolve(process.cwd(), 'public', ref.replace(/^\//, ''));
    assert.ok(fs.existsSync(absPath), `Referenced asset missing on disk: ${ref}`);
  }
});

test('all 78 A-Z entries have 4 strictly alliterative, non-empty, non-duplicate word cards per letter', () => {
  assert.equal(ALL_AZ_ENTRIES.length, 78);
  let totalCards = 0;

  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const seenWords = new Set<string>();
    const dupes: string[] = [];
    for (const age of ['ages_3_4', 'ages_5_7', 'ages_8_10'] as const) {
      const entry = ALL_AZ_ENTRIES.find((e) => e.ageGroup === age && e.letter === letter);
      assert.ok(entry, `Missing entry for ${age} ${letter}`);
      assert.equal(
        entry.words.length,
        4,
        `Expected 4 word cards for ${age} ${letter}, got ${entry.words.length}`
      );
      for (const card of entry.words) {
        totalCards += 1;
        const w = card.word.trim();
        assert.ok(w.length > 0, `Empty word card in ${age} ${letter}`);
        assert.equal(
          w[0].toUpperCase(),
          letter,
          `Word "${w}" in ${age} ${letter} does not start with ${letter}`
        );
        assert.ok(
          card.sentence.trim().length >= 5,
          `Sentence too short for "${w}" in ${age} ${letter}: "${card.sentence}"`
        );
        const key = w.toLowerCase();
        if (seenWords.has(key)) {
          dupes.push(`${age}:${w}`);
        }
        seenWords.add(key);
      }
    }
    assert.deepEqual(dupes, [], `Duplicate words for letter ${letter}: ${dupes.join(', ')}`);
  }

  assert.equal(totalCards, 312);
});

test('all 6 UI languages include 4-word A-Z and Parent Feedback keys', () => {
  const required = [
    'fourWordsHeading',
    'fourWordsSubtitle',
    'listenWordBtn',
    'feedbackHeading',
    'feedbackSubtitle',
    'feedbackNameLabel',
    'feedbackNamePlaceholder',
    'feedbackCategoryLabel',
    'feedbackLevelLabel',
    'feedbackCommentLabel',
    'feedbackCommentPlaceholder',
    'feedbackSubmitBtn',
    'feedbackSubmittingBtn',
    'feedbackHelpfulBtn',
    'feedbackEmptyTitle',
    'feedbackEmptyBody',
    'feedbackSuccessMsg',
    'feedbackCatAll',
    'feedbackCatIdea',
    'feedbackCatContent',
    'feedbackCatIssue',
    'feedbackCatPraise',
    'feedbackLevelAll',
    'feedbackFooterLink',
  ] as const;

  for (const lang of LANGUAGES) {
    const dict = STRINGS[lang.code];
    for (const key of required) {
      assert.ok(
        dict[key] && dict[key].trim().length > 0,
        `Missing or empty "${key}" in language "${lang.code}"`
      );
    }
  }
});

test('every artwork ID in A-Z entries and 4-word cards resolves to a real SVG or watercolor asset', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const svg = fs.readFileSync(path.resolve(process.cwd(), 'src/assets/svgArt.tsx'), 'utf8');
  const svgBody = svg.slice(
    svg.indexOf('const ART_BODY'),
    svg.indexOf('};', svg.indexOf('const ART_BODY'))
  );
  const svgKeys = new Set([...svgBody.matchAll(/^\s{2}([a-zA-Z0-9_]+):/gm)].map((m) => m[1]));

  const wc = fs.readFileSync(path.resolve(process.cwd(), 'src/assets/watercolor.ts'), 'utf8');
  const wcBody = wc.slice(
    wc.indexOf('export const WATERCOLOR_BY_ART_ID'),
    wc.indexOf('};', wc.indexOf('export const WATERCOLOR_BY_ART_ID'))
  );
  const wcKeys = new Set([...wcBody.matchAll(/^\s{2}([a-zA-Z0-9_]+):/gm)].map((m) => m[1]));

  const valid = new Set([...svgKeys, ...wcKeys]);
  const invalid: string[] = [];

  for (const entry of ALL_AZ_ENTRIES) {
    if (entry.artwork && !valid.has(entry.artwork)) {
      invalid.push(`azData:${entry.ageGroup}:${entry.letter}:${entry.artwork}`);
    }
    for (const card of entry.words) {
      if (card.artwork && !valid.has(card.artwork)) {
        invalid.push(`wordCard:${entry.ageGroup}:${entry.letter}:${card.word}:${card.artwork}`);
      }
    }
  }

  assert.deepEqual(invalid, [], `Invalid artwork references found: ${invalid.join(', ')}`);
});

test('100% of artwork IDs across A-Z, Topics, Stories, Fun Corner, and Characters use unified sunny paintings', async () => {
  const { WATERCOLOR_BY_ART_ID, isFullSceneImage } = await import('../assets/watercolor');
  const { CHARACTER_FRIENDS } = await import('./charactersData');

  const missing = new Set<string>();
  const check = (id?: string) => {
    if (id && !WATERCOLOR_BY_ART_ID[id]) missing.add(id);
  };

  for (const entry of ALL_AZ_ENTRIES) {
    check(entry.artwork);
    for (const card of entry.words) check(card.artwork);
  }
  for (const w of ALL_WORDS) check(w.artwork);
  for (const s of ALL_STORIES) check(s.artwork);
  for (const j of ALL_JOKES) check(j.artwork);
  for (const r of ALL_RIDDLES) check(r.artwork);
  for (const t of ALL_TONGUE_TWISTERS) check(t.artwork);
  for (const f of ALL_SILLY_FACTS) check(f.artwork);
  for (const c of CHARACTER_FRIENDS) {
    assert.equal(isFullSceneImage(c.image), true, `Character ${c.name} is not using a sunny painting`);
  }

  assert.deepEqual([...missing], [], `Found artwork IDs without sunny paintings: ${[...missing].join(', ')}`);
});

test('all 9 stories are richly expanded and produce expressive same-voice narration beats', async () => {
  const { buildStorySpeechBeats, detectBeatEmotion } = await import('../utils/storySpeech');

  for (const story of ALL_STORIES) {
    const minParagraphs =
      story.ageGroup === 'ages_3_4' ? 5 : story.ageGroup === 'ages_5_7' ? 6 : 7;
    assert.ok(
      story.paragraphs.length >= minParagraphs,
      `Story "${story.title}" should have at least ${minParagraphs} paragraphs, got ${story.paragraphs.length}`
    );

    const beats = buildStorySpeechBeats(story.title, story.paragraphs, 260);
    assert.ok(beats.length >= minParagraphs + 1, `Expected rich beats for "${story.title}"`);
    for (const beat of beats) {
      assert.ok(beat.text.trim().length > 0);
      assert.ok(beat.text.length <= 290, `Beat exceeded safe length in "${story.title}": ${beat.text.length}`);
    }
  }

  assert.equal(detectBeatEmotion('Then he let out a silly sneeze: "A-A-ACHOO!"'), 'silly');
  assert.equal(detectBeatEmotion('A gentle breeze whispered goodnight softly.'), 'gentle');
  assert.equal(detectBeatEmotion('What made that mysterious sound inside the canyon?'), 'curious');
  assert.equal(detectBeatEmotion('Look out, cookie parade coming through!'), 'excited');
});

test('server TTS locks one unified narrator voice across all emotions', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes("const UNIFIED_VOICE = 'Zephyr'"));
  const voiceBlock = serverSrc.slice(
    serverSrc.indexOf('const EMOTION_VOICES'),
    serverSrc.indexOf('};', serverSrc.indexOf('const EMOTION_VOICES'))
  );
  for (const emotion of ['story', 'excited', 'silly', 'curious', 'gentle', 'word', 'celebrate']) {
    assert.ok(
      new RegExp(`${emotion}:\\s*UNIFIED_VOICE`).test(voiceBlock),
      `Emotion "${emotion}" should use UNIFIED_VOICE`
    );
  }
});

test('all 78 A-Z headline entries use unique non-duplicated artwork across all levels', () => {
  const seen = new Map<string, string>();
  const dupes: string[] = [];

  for (const entry of ALL_AZ_ENTRIES) {
    const slot = `${entry.ageGroup}:${entry.letter}`;
    const prev = seen.get(entry.artwork);
    if (prev) {
      dupes.push(`${entry.artwork} shared by ${prev} & ${slot}:${entry.headlineWord}`);
    } else {
      seen.set(entry.artwork, `${slot}:${entry.headlineWord}`);
    }
  }

  assert.deepEqual(dupes, [], `Found duplicate A-Z headline artworks: ${dupes.join('; ')}`);
  assert.equal(seen.size, 78, 'Expected 78 unique artwork IDs across all 78 A-Z headline entries');

  // Spot-check all key user-reported mismatches & final 3 Voyagers entries
  const monkey = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_5_7' && e.letter === 'M');
  const violin = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_5_7' && e.letter === 'V');
  const queen = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_3_4' && e.letter === 'Q');
  const mouse = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_3_4' && e.letter === 'M');
  const satellite = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_8_10' && e.letter === 'S');
  const xenon = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_8_10' && e.letter === 'X');
  const zodiac = ALL_AZ_ENTRIES.find((e) => e.ageGroup === 'ages_8_10' && e.letter === 'Z');
  assert.equal(monkey?.artwork, 'monkey');
  assert.equal(violin?.artwork, 'violin');
  assert.equal(queen?.artwork, 'queen');
  assert.equal(queen?.words[0]?.artwork, 'queen');
  assert.equal(mouse?.words[0]?.artwork, 'mouse');
  assert.equal(mouse?.words[2]?.artwork, 'milk');
  assert.equal(satellite?.artwork, 'satellite');
  assert.equal(xenon?.artwork, 'xenon');
  assert.equal(zodiac?.artwork, 'zodiac');
});

test('resolveApiBaseUrl defaults to Render on GitHub Pages while keeping localhost/AI Studio same-origin', async () => {
  const { DEFAULT_STATIC_API_BASE, apiUrl, resolveApiBaseUrl } = await import('../utils/apiBase');

  // Explicit env var always wins and trailing slashes are stripped
  assert.equal(
    resolveApiBaseUrl('https://custom-tts.example.com///', 'localhost', '/'),
    'https://custom-tts.example.com'
  );

  // Local dev and AI Studio preview/publish stay same-origin
  assert.equal(resolveApiBaseUrl('', 'localhost', '/'), '');
  assert.equal(resolveApiBaseUrl('', '127.0.0.1', '/'), '');
  assert.equal(
    resolveApiBaseUrl('', 'ais-dev-example.asia-southeast1.run.app', '/'),
    ''
  );

  // GitHub Pages host or subpath build automatically falls back to Render
  assert.equal(resolveApiBaseUrl('', 'mozahar34.github.io', '/kidol/'), DEFAULT_STATIC_API_BASE);
  assert.equal(resolveApiBaseUrl('', 'mozahar34.github.io', '/'), DEFAULT_STATIC_API_BASE);
  assert.equal(resolveApiBaseUrl('', '', '/kidol/'), DEFAULT_STATIC_API_BASE);

  // apiUrl joins base and path cleanly
  assert.equal(apiUrl('/api/tts', 'https://kidol.onrender.com/'), 'https://kidol.onrender.com/api/tts');
  assert.equal(apiUrl('/api/health', ''), '/api/health');
});

test('default progress starts at 0 streak and increments on real learning activity', async () => {
  const { bumpStreakOnActivity, createDefaultProgress, hasAnyLearningActivity } = await import(
    '../utils/storage'
  );

  const fresh = createDefaultProgress();
  assert.equal(fresh.stars, 0);
  assert.equal(fresh.streakDays, 0);
  assert.equal(fresh.learnedWordIds.length, 0);
  assert.equal(fresh.heardAzKeys.length, 0);
  assert.equal(hasAnyLearningActivity(fresh), false);

  const day1 = bumpStreakOnActivity({ ...fresh, stars: 1 }, '2026-12-30');
  assert.equal(day1.streakDays, 1);
  assert.equal(day1.lastActiveDate, '2026-12-30');

  const sameDay = bumpStreakOnActivity({ ...day1, stars: 2 }, '2026-12-30');
  assert.equal(sameDay.streakDays, 1);

  const nextDay = bumpStreakOnActivity(sameDay, '2026-12-31');
  assert.equal(nextDay.streakDays, 2);

  const afterGap = bumpStreakOnActivity(nextDay, '2027-01-05');
  assert.equal(afterGap.streakDays, 1);
});

test('all 6 languages use standardized Beginner, Intermediate, and Advanced level labels with age ranges', async () => {
  const { AGE_GROUP_COPY } = await import('./localization');
  for (const lang of LANGUAGES) {
    assert.ok(AGE_GROUP_COPY.ages_3_4[lang.code].rangeLabel.includes('3–4'));
    assert.ok(AGE_GROUP_COPY.ages_5_7[lang.code].rangeLabel.includes('5–7'));
    assert.ok(AGE_GROUP_COPY.ages_8_10[lang.code].rangeLabel.includes('8–10'));
  }
  assert.equal(AGE_GROUP_COPY.ages_3_4.en.rangeLabel, 'Beginner (3–4)');
  assert.equal(AGE_GROUP_COPY.ages_5_7.en.rangeLabel, 'Intermediate (5–7)');
  assert.equal(AGE_GROUP_COPY.ages_8_10.en.rangeLabel, 'Advanced (8–10)');
});

test('age-level cards use dedicated age-matched kid illustrations and footer omits language selector', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { WATERCOLOR_WORLDS } = await import('../assets/watercolor');

  assert.ok(WATERCOLOR_WORLDS.ages_3_4.includes('sunny_level_sprouts_kid.jpg'));
  assert.ok(WATERCOLOR_WORLDS.ages_5_7.includes('sunny_level_builders_kid.jpg'));
  assert.ok(WATERCOLOR_WORLDS.ages_8_10.includes('sunny_level_voyagers_kid.jpg'));

  const footerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Footer.tsx'), 'utf8');
  assert.equal(footerSrc.includes('footerLanguages'), false, 'Footer should not render language selector');
  assert.equal(footerSrc.includes('onChangeLang'), false, 'Footer should not accept onChangeLang prop');

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const audioSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/audio.ts'), 'utf8');
  assert.ok(serverSrc.includes('rawRate <= 0.85'), 'Server slow bucket must cover Slow 0.8x');
  assert.ok(audioSrc.includes('rate <= 0.85'), 'Client slow bucket must cover Slow 0.8x');
});

test('final release invariants: audio diagnostics, dynamic copyright, localized feedback levels, and SEO files intact', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // Audio diagnostics, playbackRate, and story prefetch abort cleanup
  const audioSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/audio.ts'), 'utf8');
  assert.ok(audioSrc.includes('getAudioDiagnostic'));
  assert.ok(audioSrc.includes('subscribeAudioDiagnostic'));
  assert.ok(audioSrc.includes('storyPrefetchControllers'));
  assert.ok(audioSrc.includes('audio.playbackRate = effectiveRate'));
  assert.ok(audioSrc.includes('preservesPitch'));

  // Dynamic copyright year and 44px touch targets in Footer
  const footerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Footer.tsx'), 'utf8');
  assert.ok(footerSrc.includes('getFullYear()'), 'Footer must compute dynamic copyright year');
  assert.equal(footerSrc.includes('© 2026 KidOL'), false, 'Footer must not hardcode stale 2026');
  assert.equal(footerSrc.includes('min-h-[40px]'), false, 'Footer buttons should be >= 44px');

  // Localized level options in Parent Feedback Corner
  const feedbackSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ParentFeedbackSection.tsx'),
    'utf8'
  );
  assert.ok(feedbackSrc.includes('AGE_GROUP_COPY.ages_3_4[lang]'));
  assert.ok(feedbackSrc.includes('AGE_GROUP_COPY.ages_5_7[lang]'));
  assert.ok(feedbackSrc.includes('AGE_GROUP_COPY.ages_8_10[lang]'));

  // Settings diagnostic indicator
  const settingsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'),
    'utf8'
  );
  assert.ok(settingsSrc.includes('Zephyr API'));
  assert.ok(settingsSrc.includes('Cached Audio'));
  assert.ok(settingsSrc.includes('Browser Fallback'));

  // Existing SEO files remain intact
  for (const seoFile of ['robots.txt', 'sitemap.xml', 'google0b3f76fe2b273e9a.html']) {
    assert.ok(
      fs.existsSync(path.resolve(process.cwd(), 'public', seoFile)),
      `SEO file missing: public/${seoFile}`
    );
  }
});


