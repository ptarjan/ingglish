// Temporary: dumps translations in every format and language, to compare two checkouts.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const DICTS = process.env.DICTS!,
  OLD = process.env.OLD!,
  ROOT = process.argv[2]!,
  OUT = process.argv[3]!,
  ONLY = process.argv[4];
const P = (p: string) => `${ROOT}/packages/${p}/src/index.ts`;
async function main() {
  mkdirSync(OUT, { recursive: true });
  const D = await import(P('dictionary'));
  const ph = await import(P('phonemes'));
  const ipa = await import(P('ipa'));
  const fb = await import(P('fallback'));
  const g2p = await import(P('g2p'));
  const norm = await import(P('normalize'));
  const core = await import(P('core'));
  const dl = await import(`${ROOT}/packages/core/src/dict-loader.ts`);
  const revm = await import(`${ROOT}/packages/core/src/translate/reverse.ts`);
  await import(P('shavian'));
  await import(P('deseret'));
  const conv = ph.createCustomConverter({
    phonemeMap: { AH0: 'a', IY: 'i', OW: 'o' },
    rColoredPrefixes: { AA: 'aa' },
  });
  ph.registerFormat('experiment', {
    forward: conv,
    isLatinScript: true,
    label: 'x',
    preservesCase: true,
  });
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
  const section = async (name: string, f: (w: (s: string) => void) => void | Promise<void>) => {
    if (ONLY && !ONLY.split(',').some((o) => name.startsWith(o))) return;
    seed = 7;
    const t = Date.now();
    const buf: string[] = [];
    await f((s) => buf.push(s));
    writeFileSync(`${OUT}/${name}.txt`, buf.join('\n'));
    console.log(name, buf.length, Date.now() - t, 'ms');
  };
  const safe = (f: () => unknown) => {
    try {
      const r = f();
      return typeof r === 'string' ? r : JSON.stringify(r);
    } catch (e) {
      return 'ERR ' + (e as Error).message;
    }
  };
  await Promise.all([D.loadReverseDictionary(), D.loadFrequencies(), core.loadLangDict('en')]);
  const words = Object.keys(D.getDictionary()).concat(Object.keys(D.CUSTOM_PRONUNCIATIONS));
  const FM = ['ingglish', 'ipa', 'shavian', 'deseret', 'pronunciation', 'experiment'];
  const T = core.translateSync,
    R = core.reverseTranslateSync,
    RM = core.reverseTranslateSyncWithMapping,
    TM = core.translateSyncWithMapping;
  await section('fwd-words', (w) => {
    for (const x of words) {
      w(x + '\t' + FM.map((f) => T(x, { format: f })).join('\t'));
    }
  });
  await section('fwd-case', (w) => {
    words.forEach((x, i) => {
      if (i % 3) return;
      const t = x[0]!.toUpperCase() + x.slice(1);
      for (const v of [t, x.toUpperCase(), t + "'s", x + "'ll"])
        w(v + '\t' + T(v) + '\t' + T(v, { format: 'shavian' }));
    });
  });
  const MISC = [
    'UI',
    'API',
    'APIs',
    "API's",
    "API'll",
    "UK'd",
    'ids',
    'IDs',
    'TVs',
    'us',
    'US',
    'pm',
    'iPhone',
    'ChatGPT',
    'MacBook',
    'GitHub',
    'NASA',
    'sssss',
    'hmmm',
    'brrr',
    'brûlée',
    'piñata',
    'zygote’s',
    "Frodo's",
    "I'm",
    "I'LL",
    "o'clock",
    'McDonald',
    'aBc',
    'É',
    'éa',
    'HELLOworld',
    'HéLLoworld',
    'colour',
    'Colouring',
    'unyeeted',
    'github',
    '3rd',
    'win32',
    "rock'n'roll",
    "dogs'",
    'I',
    'A',
    'x',
    'XX',
  ];
  const mutate = (x: string, y: string): string[] => [
    x + y.slice(-3),
    x.slice(0, 4) + y,
    x + y,
    x + y[0]!.toUpperCase() + y.slice(1),
    'un' + x + 'ing',
    x.slice(0, -1) + 'ed',
    x.replace(/e/, 'é'),
    x + "'d",
    x.replace(/or/, 'our').replace(/ize/, 'ise') + 's',
    x.slice(1).toUpperCase() + 'q',
  ];
  await section('fwd-unknown', (w) => {
    const go = (v: string) => {
      w(v + '\t' + FM.map((f) => T(v, { format: f })).join('\t') + '\t' + JSON.stringify(TM(v)));
    };
    MISC.forEach(go);
    for (let i = 0; i < 2500; i++) mutate(pick(words), pick(words)).forEach(go);
  });
  await section('fallback', (w) => {
    for (const v of [
      ...MISC,
      ...Array.from({ length: 1500 }, () => mutate(pick(words), pick(words))).flat(),
    ]) {
      w(
        [
          v,
          safe(() => fb.translateUnknown(v)),
          safe(() => fb.translateUnknown(v, 'ipa')),
          safe(() => fb.translateUnknown(v, 'ingglish', undefined, undefined, 's')),
          safe(() => fb.diagnoseUnknown(v)),
          fb.translateAsCompound(v),
          fb.translateAsAcronym(v),
          fb.isInitialism(v),
          JSON.stringify(fb.parseInitialismWithSuffix(v)),
          JSON.stringify(fb.letterSpellingPhonemes(v)),
          JSON.stringify(fb.matchBritish(v)),
          JSON.stringify(fb.matchStemming(v)),
          JSON.stringify(fb.dpDecompose(v.toLowerCase())),
        ].join('\t')
      );
    }
  });
  await section('g2p', (w) => {
    words.forEach((x, i) => {
      w(
        x +
          '\t' +
          (i % 5 ? g2p.wordToArpabet(x).join(' ') : JSON.stringify(g2p.wordToArpabetTraced(x)))
      );
    });
    for (let i = 0; i < 20000; i++) {
      const v = mutate(pick(words), pick(words))[i % 10]!;
      w(v + JSON.stringify(g2p.wordToArpabetTraced(v)) + g2p.wordToPhonetic(v));
    }
  });
  const PH = [
    ...ph.ARPABET_VOWELS.flatMap((v: string) => [v, v + '0', v + '1', v + '2']),
    ...ph.ARPABET_CONSONANTS,
    'R',
    'R',
    'R',
    'XX',
  ];
  await section('phonemes', (w) => {
    const go = (s: string[]) => {
      w(
        s.join(' ') +
          '\t' +
          FM.map(
            (f) =>
              ph.arpabetToFormat(s, f) + '|' + ph.arpabetToFormat(s, f, { disableRColoring: true })
          ).join('\t') +
          '\t' +
          ph.arpabetToIngglish(s) +
          '\t' +
          ipa.arpabetToIPARaw(s)
      );
    };
    go([]);
    for (const a of PH) {
      w(
        ipa.arpabetPhonemeToIPA(a) +
          ph.arpabetPhonemeToIngglish(a) +
          ph.getStress(a) +
          ph.isVowel(a) +
          ph.stripStress(a)
      );
      for (const b of PH) go([a, b]);
    }
    for (let i = 0; i < 30000; i++)
      go(Array.from({ length: 1 + Math.floor(rnd() * 9) }, () => pick(PH)));
  });
  const mapped = (x: string, f: string) =>
    R(x, { format: f }) + '\t' + JSON.stringify(RM(x, { format: f }));
  await section('rev-words', (w) => {
    words.forEach((x, i) => {
      const s = T(x);
      w(s + '\t' + R(s));
      if (i % 4 === 0) w(mapped(s[0]!.toUpperCase() + s.slice(1), 'ingglish'));
      if (i % 2 === 0)
        for (const f of ['ipa', 'shavian', 'deseret']) w(R(T(x, { format: f }), { format: f }));
      if (i % 10 === 0)
        for (const f of ['ipa', 'shavian', 'deseret', 'experiment', 'nosuch'])
          w(mapped(T(x, { format: f }), f));
      if (i % 5 === 0)
        w(
          JSON.stringify(revm.reverseTranslateWord(x)) +
            JSON.stringify(revm.reverseTranslateIPAWord(x)) +
            JSON.stringify(revm.reverseTranslateIPAWord(T(x, { format: 'ipa' })))
        );
    });
  });
  await section('rev-garbage', (w) => {
    const A = [
      ..."abcdefghijklmnoprstuvwyz' -.",
      'er',
      'air',
      'eer',
      'uh',
      'sh',
      'th',
      'ər',
      'ˈ',
      'æ',
      '𐑖',
      '𐑱',
      '𐐔',
      '𐐯',
      '𐐲𐑉',
      'É',
      '/',
      '[',
      '1',
    ];
    w(mapped('', 'ipa'));
    for (let i = 0; i < 15000; i++) {
      const s = Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => pick(A)).join('');
      for (const f of ['ingglish', 'ipa', 'shavian', 'deseret']) w(mapped(s, f));
      w(
        JSON.stringify(ph.ingglishToArpabet(s)) +
          JSON.stringify(ipa.ipaToArpabet(s)) +
          JSON.stringify(ipa.ipaToArpabetClean(s)) +
          JSON.stringify(norm.tokenizeIPA(s)) +
          JSON.stringify(norm.tokenizeText(s))
      );
    }
  });
  const SEP = [
    ' ',
    ' ',
    ' ',
    ' ',
    '. ',
    '! ',
    '? ',
    '\n',
    ', ',
    '.',
    '-',
    ' "',
    '" ',
    '…',
    ' 3rd ',
    ' 3.14 ',
    ' https://a.b/c?d=e. ',
    ' me@x.com ',
    ' node.js ',
    ' e.g. ',
    ' U.S.A. ',
    '。',
    " '",
    "' ",
    '\u2019',
    ' (',
    ') ',
    ' 1.2.3 ',
    '\\u2014',
    ' 2? ',
  ];
  const text = (pool: string[], n: number) => {
    let s = pick(['', '', ' ', '"', 'https://x.y ']);
    for (let i = 0; i < n; i++) {
      const x = pick(pool);
      const r = rnd();
      s +=
        (r < 0.7
          ? x
          : r < 0.9
            ? x[0]!.toUpperCase() + x.slice(1)
            : r < 0.95
              ? x.toUpperCase()
              : pick(MISC)) + pick(SEP);
    }
    return s;
  };
  const common = words.filter((x) => (D.getWordFrequency(x) ?? 0) > 3000);
  const docs = ['README.md', 'CHANGELOG.md', 'CLAUDE.md']
    .flatMap((f) => readFileSync(`${OLD}/${f}`, 'utf8').split('\n'))
    .filter(Boolean);
  await section('texts', (w) => {
    const go = (s: string) => {
      for (const f of ['ingglish', 'ipa', 'shavian', 'pronunciation']) {
        const o = T(s, { format: f });
        const m = TM(s, { format: f });
        w(JSON.stringify(s) + '\t' + JSON.stringify(o) + '\t' + JSON.stringify(m));
        if (f !== 'pronunciation') w(JSON.stringify(mapped(o, f)));
      }
    };
    docs.forEach(go);
    [
      '',
      ' ',
      'hello',
      'Hello. ',
      'a. b',
      '_._ hi there',
      'read',
      'I have read it. I read the lead.',
    ].forEach(go);
    for (let i = 0; i < 5000; i++) go(text(common, 1 + Math.floor(rnd() * 14)));
  });
  await section('normalize', (w) => {
    const A = [..."abcXYZ'’éÉßİı 1.@-", 'I', '𐑖', '\u2060', 'ə', 'http://a.b ', 'a@b.co '];
    for (let i = 0; i < 60000; i++) {
      const s = Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => pick(A)).join('');
      const c = norm.detectCasePattern(s);
      w(
        [
          JSON.stringify(s),
          c,
          norm.applyCasePattern(s, c, s),
          norm.applyCasePattern('hɛllo', c, s),
          norm.applyCasePattern(s, 'lower'),
          norm.applyCasePattern(s, 'mixed'),
          norm.splitCamelCase(s),
          JSON.stringify(norm.tokenizeText(s)),
          norm.stripDiacritics(s),
          norm.normalizeApostrophes(s),
          JSON.stringify([...norm.extractPreservedPatterns(s).preserved]),
        ].join('\t')
      );
    }
  });
  await section('dictionary', (w) => {
    w(JSON.stringify([...D.HETERONYMS]));
    w(JSON.stringify(D.CUSTOM_PRONUNCIATIONS));
    w(String(D.getCorpusTotal()));
    words.forEach((x, i) => {
      if (i % 3 === 0)
        w(x + '\t' + D.getWordFrequency(x) + '\t' + JSON.stringify(D.lookupPronunciation(x)));
    });
    for (const x of ['constructor', 'toString', 'zzzz', 'Hello'])
      w(JSON.stringify(D.lookupPronunciation(x)));
    const rk = new Set(
      words.map((x) =>
        (D.lookupPronunciation(x) as string[]).map((p) => ph.stripStress(p)).join(' ')
      )
    );
    let bad = 0;
    for (const k of rk) {
      const m = D.lookupPhonemeKey(k);
      w(k + '\t' + JSON.stringify(m));
      if (m && JSON.stringify(D.sortByFrequency(m)) !== JSON.stringify(m)) bad++;
    }
    console.log('unsorted reverse entries', bad, 'of', rk.size);
  });
  // languages
  const lits = [
    ...readFileSync(`${OLD}/packages/ipa/src/resolvers.ts`, 'utf8').matchAll(/'([^'\s]{1,8})'/g),
  ].map((m) => m[1]!);
  for (const L of ipa.LANGUAGES) {
    const lang = L.code;
    if (lang === 'en') continue;
    if (ONLY && !ONLY.split(',').some((o) => `lang-${lang}`.startsWith(o))) continue;
    let raw = JSON.parse(readFileSync(`${DICTS}/${lang}.json`, 'utf8')) as Record<string, unknown>;
    const ks = Object.keys(raw);
    const step = Math.max(1, Math.ceil(ks.length / 40000));
    if (step > 1) {
      const small: Record<string, unknown> = {};
      ks.forEach((k, i) => {
        if (i % step === 0 || k.length < 4) small[k] = raw[k];
      });
      raw = small;
    }
    const entries = ipa.convertIpaEntries(raw, lang);
    const dict = {
      conventionalCapitals: L.conventionalCapitals,
      disableRColoring: L.disableRColoring,
      entries,
      lang,
      nonLatinScript: L.nonLatinScript,
      preprocess: L.preprocess,
    };
    dl.setLangDict(lang, dict);
    const keys = Object.keys(entries);
    const big = lang !== 'km';
    await section(`lang-${lang}`, async (w) => {
      const N = big ? 1500 : 150;
      const look = (v: string) => {
        w(
          v +
            '\t' +
            JSON.stringify(ipa.lookupDict(dict, v)) +
            '\t' +
            JSON.stringify(ipa.WORD_RESOLVERS[lang]?.(entries, v.toLowerCase())) +
            '\t' +
            T(v, { lang }) +
            '\t' +
            T(v, { lang, format: 'pronunciation' })
        );
      };
      for (let i = 0; i < N; i++) {
        const x = pick(keys),
          y = pick(keys);
        [
          x,
          x + y.slice(-1),
          x + y.slice(-2),
          x + y.slice(-3),
          x.slice(0, -1) + y.slice(-3),
          y.slice(0, 2) + x,
          y.slice(0, 3) + x.slice(1),
          x + y,
          x.toUpperCase(),
          y.slice(0, 1) + "'" + x,
          x + '’' + y,
          x + '\u200C' + y,
          'qx' + x,
        ].forEach(look);
      }
      if (big)
        for (let i = 0; i < 12; i++) {
          const x = pick(keys);
          for (const l of lits) {
            look(x + l);
            look(l + x);
            look(x.slice(0, -2) + l);
            look(x.slice(0, -1) + l + pick(lits));
          }
        }
      for (const o of [
        "ng'ombe",
        'daß',
        'Bewußtsein',
        'きゃっと',
        'っ',
        'ッー',
        '漢っ',
        'af',
        'efter',
        'paa',
        'gaade',
        'constructor',
      ])
        look(o);
      for (const v of Object.values(entries).slice(0, 3000))
        w(ph.arpabetToFormat(v, 'ipa', { disableRColoring: true }));
      for (let i = 0; i < (big ? 500 : 100); i++) {
        const s = text(keys, 1 + Math.floor(rnd() * 8));
        const o = T(s, { lang });
        w(JSON.stringify([s, o, TM(s, { lang }), TM(s, { lang, format: 'ipa' })]));
        w(await core.reverseTranslate(o, { lang }));
        w(JSON.stringify(RM(o, { lang })));
      }
      const m = ipa.buildReverseMap(dict);
      let h = 0;
      for (const [k, v] of m) h = (h * 31 + k.length * 7 + v.join().length) | 0;
      w(`${m.size} ${h}`);
    });
    dl.setLangDict(lang, { entries: {}, lang });
    dl.setDictReverseMap(lang, new Map());
  }
}
void main();
