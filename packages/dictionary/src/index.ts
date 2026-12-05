export {
  CUSTOM_PRONUNCIATIONS,
  getCustomPronunciation,
  hasCustomPronunciation,
} from './custom-words';
export { getCorpusTotal, getWordFrequency, loadFrequencies, sortByFrequency } from './frequency';
export { HETERONYMS, isPastRead, pronounceInContext } from './heteronyms';
export { getDictionary, isDictionaryLoaded, loadDictionary, setDictionaryLoader } from './loader';
export { lookupPronunciation } from './lookup';
export { loadReverseDictionary, lookupPhonemeKey } from './reverse';
