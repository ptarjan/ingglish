import { HETERONYMS } from './heteronyms';

/**
 * Pronunciations Ingglish uses instead of the dictionary's: heteronyms, its own
 * choices between readings and spellings, and words CMU lacks.
 *
 * Mistakes in CMU's entries are corrected in scripts/corrections.tsv instead,
 * which cmudict-corrected publishes too.
 */
export const CUSTOM_PRONUNCIATIONS: Record<string, string[]> = {
  // Heteronyms ("read", "close") on their own take their usual reading
  ...Object.fromEntries([...HETERONYMS].map(([word, { usual }]) => [word, usual])),

  // ---------------------------------------------------------------------------
  // Ingglish's choices
  // ---------------------------------------------------------------------------

  // Words CMU lists under two readings: the one Ingglish uses
  buffet: ['B', 'AH0', 'F', 'EY1'], // /bʌˈfeɪ/ — CMU has verb "to strike", should be noun (food)
  celtic: ['K', 'EH1', 'L', 'T', 'IH0', 'K'], // /ˈkɛltɪk/ — CMU default is the sports team
  conflicts: ['K', 'AA1', 'N', 'F', 'L', 'IH0', 'K', 'T', 'S'], // /ˈkɑnflɪkts/ — CMU default is the verb
  records: ['R', 'EH1', 'K', 'ER0', 'D', 'Z'], // /ˈrɛkɝdz/ — CMU default is the verb
  subject: ['S', 'AH1', 'B', 'JH', 'IH0', 'K', 'T'], // /ˈsʌbdʒɪkt/ — CMU default is the verb
  tears: ['T', 'IH1', 'R', 'Z'], // /tɪɹz/ — CMU default is the verb
  // One weak vowel for another, to steady the spelling
  dedicate: ['D', 'EH1', 'D', 'IH0', 'K', 'EY2', 'T'], // /ˈdɛdɪˌkeɪt/ — CMU has /ə/ for /ɪ/
  dedicated: ['D', 'EH1', 'D', 'IH0', 'K', 'EY0', 'T', 'IH0', 'D'], // /ˈdɛdɪkeɪtɪd/ — CMU has /ə/ for /ɪ/
  dedication: ['D', 'EH2', 'D', 'IH0', 'K', 'EY1', 'SH', 'AH0', 'N'], // /ˌdɛdɪˈkeɪʃən/ — CMU has /ə/ for /ɪ/
  rededicate: ['R', 'IY2', 'D', 'EH1', 'D', 'IH0', 'K', 'EY2', 'T'], // /ˌriˈdɛdɪˌkeɪt/ — CMU has /ə/ for /ɪ/
  rededication: ['R', 'IY0', 'D', 'EH2', 'D', 'IH0', 'K', 'EY1', 'SH', 'AH0', 'N'], // /riˌdɛdɪˈkeɪʃən/ — CMU has /ə/ for /ɪ/
  // Doubled consonants, a lost /t/ and stress marks that only matter in spelling
  github: ['G', 'IH1', 'T', 'HH', 'AH1', 'B'], // /ˈɡɪtˌhʌb/
  potshots: ['P', 'AA1', 'SH', 'AA2', 'T', 'S'], // /ˈpɑtˌʃɑts/ — CMU has /tʃ/, should match potshot's /ʃ/
  roommate: ['R', 'UW1', 'M', 'M', 'EY2', 'T'], // /ˈrumˌmeɪt/ — CMU missing geminate /mm/
  roommates: ['R', 'UW1', 'M', 'M', 'EY2', 'T', 'S'], // /ˈrumˌmeɪts/ — CMU missing geminate /mm/
  unknowns: ['AH2', 'N', 'N', 'OW1', 'N', 'Z'], // /ˌʌnˈnoʊnz/ — CMU missing second /n/
  // Abbreviations and contractions
  "this'": ['DH', 'IH1', 'S', 'AH0', 'Z'], // /ðɪsəz/ — CMU has /ðɪs/ (same as "this", missing "is")
  vs: ['V', 'ER1', 'S', 'AH0', 'S'], // /ˈvɝsəs/

  // ---------------------------------------------------------------------------
  // Additions: words not in CMU
  // ---------------------------------------------------------------------------

  async: ['EY1', 'S', 'IH0', 'NG', 'K'], // /ˈeɪsɪŋk/
  brulee: ['B', 'R', 'UW0', 'L', 'EY1'], // /bruˈleɪ/
  camelcase: ['K', 'AE1', 'M', 'AH0', 'L', 'K', 'EY2', 'S'], // /ˈkæməlˌkeɪs/ — G2P gives /eɪ/ for first vowel
  chamois: ['SH', 'AE1', 'M', 'IY0'], // /ˈʃæmi/
  chatgpt: ['CH', 'AE1', 'T', 'JH', 'IY1', 'P', 'IY1', 'T', 'IY1'], // /tʃæt dʒi pi ti/
  cholmondeley: ['CH', 'AH1', 'M', 'L', 'IY0'], // /ˈtʃʌmli/
  circumflex: ['S', 'ER1', 'K', 'AH0', 'M', 'F', 'L', 'EH2', 'K', 'S'], // /ˈsɜrkəmˌflɛks/ — G2P inserts vowel in fl cluster
  derivational: ['D', 'EH2', 'R', 'IH0', 'V', 'EY1', 'SH', 'AH0', 'N', 'AH0', 'L'], // /ˌdɛrɪˈveɪʃənəl/ — G2P gives /aɪ/ for first vowel
  digraph: ['D', 'AY1', 'G', 'R', 'AE2', 'F'], // /ˈdaɪˌɡræf/ — G2P gives short /ɪ/
  digraphs: ['D', 'AY1', 'G', 'R', 'AE2', 'F', 'S'], // /ˈdaɪˌɡræfs/
  doppelganger: ['D', 'AA1', 'P', 'AH0', 'L', 'G', 'AE2', 'NG', 'ER0'], // /ˈdɑpəlˌɡæŋɝ/
  drachm: ['D', 'R', 'AE1', 'M'], // /dræm/ — silent ch
  emoji: ['IH0', 'M', 'OW1', 'JH', 'IY0'], // /ɪˈmoʊdʒi/
  exposé: ['EH2', 'K', 'S', 'P', 'OW0', 'Z', 'EY1'], // /ˌɛkspoʊˈzeɪ/ — French noun (report), not verb "to expose"
  favicon: ['F', 'AE1', 'V', 'IH0', 'K', 'AA2', 'N'], // /ˈfævɪˌkɑn/ — "favorite icon"
  flambe: ['F', 'L', 'AA0', 'M', 'B', 'EY1'], // /flɑmˈbeɪ/
  gestalt: ['G', 'AH0', 'SH', 'T', 'AA1', 'L', 'T'], // /ɡəˈʃtɑlt/
  iframe: ['AY1', 'F', 'R', 'EY2', 'M'], // /ˈaɪˌfreɪm/ — G2P gives short /ɪ/ for "i"
  initialisms: ['IH0', 'N', 'IH1', 'SH', 'AH0', 'L', 'IH2', 'Z', 'AH0', 'M', 'Z'], // /ɪˈnɪʃəˌlɪzəmz/
  islington: ['IH1', 'Z', 'L', 'IH0', 'NG', 'T', 'AH0', 'N'], // /ˈɪzlɪŋtən/
  localhost: ['L', 'OW1', 'K', 'AH0', 'L', 'HH', 'OW2', 'S', 'T'], // /ˈloʊkəlˌhoʊst/
  manana: ['M', 'AE0', 'N', 'Y', 'AA1', 'N', 'AH0'], // /mænˈjɑnə/
  navbar: ['N', 'AE1', 'V', 'B', 'AA2', 'R'], // /ˈnævˌbɑr/ — "navigation bar"; G2P gives /ɚ/ for second vowel
  negligee: ['N', 'EH1', 'G', 'L', 'AH0', 'ZH', 'EY2'], // /ˈnɛɡləˌʒeɪ/
  npm: ['EH1', 'N', 'P', 'IY1', 'EH1', 'M'], // /ɛn pi ɛm/
  oauth: ['OW1', 'AO1', 'TH'], // /oʊɔθ/
  obsequies: ['AA1', 'B', 'S', 'IH0', 'K', 'W', 'IY0', 'Z'], // /ˈɑbsɪkwiz/
  oppugnant: ['AH0', 'P', 'AH1', 'G', 'N', 'AH0', 'N', 'T'], // /əˈpʌɡnənt/
  oppugners: ['AH0', 'P', 'Y', 'UW1', 'N', 'ER0', 'Z'], // /əˈpjunɝz/ — silent g
  orthographic: ['AO2', 'R', 'TH', 'AH0', 'G', 'R', 'AE1', 'F', 'IH0', 'K'], // /ˌɔrθəˈɡræfɪk/
  parameterized: ['P', 'ER0', 'AE1', 'M', 'IH0', 'T', 'ER0', 'AY2', 'Z', 'D'], // /pəˈræmɪtəˌraɪzd/ — G2P gives /eɪ/ for first syllable
  patisserie: ['P', 'AH0', 'T', 'IH1', 'S', 'ER0', 'IY0'], // /pəˈtɪsɝi/
  permalink: ['P', 'ER1', 'M', 'AH0', 'L', 'IH2', 'NG', 'K'], // /ˈpɝməˌlɪŋk/ — "permanent link"
  phaeton: ['F', 'EY1', 'IH0', 'T', 'AH0', 'N'], // /ˈfeɪɪtən/
  pinata: ['P', 'IH0', 'N', 'Y', 'AA1', 'T', 'AH0'], // /pɪnˈjɑtə/
  piquet: ['P', 'IH0', 'K', 'EY1'], // /pɪˈkeɪ/
  placeholder: ['P', 'L', 'EY1', 'S', 'HH', 'OW2', 'L', 'D', 'ER0'], // /ˈpleɪsˌhoʊldɝ/
  puisne: ['P', 'Y', 'UW1', 'N', 'IY0'], // /ˈpjuni/
  regex: ['R', 'EH1', 'JH', 'EH0', 'K', 'S'], // /ˈrɛdʒɛks/ — G2P gives /iː/ for first vowel
  résumé: ['R', 'EH1', 'Z', 'AH0', 'M', 'EY2'], // /ˈrɛzəˌmeɪ/ — French noun (CV), not verb "to resume"
  retroflex: ['R', 'EH1', 'T', 'R', 'OW0', 'F', 'L', 'EH2', 'K', 'S'], // /ˈrɛtroʊˌflɛks/ — G2P gives /iː/ + epenthetic vowel in fl
  soupcon: ['S', 'UW0', 'P', 'S', 'AA1', 'N'], // /supˈsɑn/
  streatham: ['S', 'T', 'R', 'EH1', 'T', 'AH0', 'M'], // /ˈstrɛtəm/
  syllabification: ['S', 'IH0', 'L', 'AE1', 'B', 'IH0', 'F', 'IH0', 'K', 'EY2', 'SH', 'AH0', 'N'], // /sɪˌlæbɪfɪˈkeɪʃən/ — G2P drops /b/
  terpsichore: ['T', 'ER0', 'P', 'S', 'IH1', 'K', 'ER0', 'IY0'], // /tɝpˈsɪkɝi/
  transliteration: ['T', 'R', 'AE2', 'N', 'Z', 'L', 'IH0', 'T', 'ER0', 'EY1', 'SH', 'AH0', 'N'], // /ˌtrænzlɪtəˈreɪʃən/
  velar: ['V', 'IY1', 'L', 'ER0'], // /ˈviːlɚ/ — G2P gives short /ɛ/ for first vowel
  victual: ['V', 'IH1', 'T', 'AH0', 'L'], // /ˈvɪtəl/ — silent c
  victuals: ['V', 'IH1', 'T', 'AH0', 'L', 'Z'], // /ˈvɪtəlz/ — silent c
  vlog: ['V', 'L', 'AO1', 'G'], // /vlɔɡ/
  webpack: ['W', 'EH1', 'B', 'P', 'AE1', 'K'], // /ˈwɛbˌpæk/
};

// Private Map for fast, prototype-safe lookup (avoids hasOwnProperty per call)
const CUSTOM_MAP = new Map<string, string[]>(Object.entries(CUSTOM_PRONUNCIATIONS));

/**
 * Gets custom pronunciation for a word.
 * @param word The word to look up (should be lowercase for best performance)
 */
export function getCustomPronunciation(word: string): string[] | undefined {
  return CUSTOM_MAP.get(word);
}

/**
 * Checks if a word has a custom pronunciation.
 * @param word The word to look up (should be lowercase for best performance)
 */
export function hasCustomPronunciation(word: string): boolean {
  return CUSTOM_MAP.has(word);
}
