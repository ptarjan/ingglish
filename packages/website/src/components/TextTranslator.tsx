import { useRef, useState } from 'react';
import { getFormatLabel } from '@ingglish/phonemes';
import { trackShare, trackSpeak, trackTextTranslate } from '../analytics';
import { useFormat } from '../contexts/FormatContext';
import { ALL_SAMPLES, pickSample } from '../data/language-samples';
import { useClipboard } from '../hooks/useClipboard';
import { useShare } from '../hooks/useShare';
import { useSpeech } from '../hooks/useSpeech';
import { useTextTranslation } from '../hooks/useTextTranslation';
import { LANGUAGES } from '../pronounce/dict-loader';
import { AllCapsWarning } from './AllCapsWarning';
import { CopyButton, IconButton } from './IconButton';
import {
  CloseIcon,
  CopyIcon,
  DiceIcon,
  ExternalLinkIcon,
  ShareIcon,
  SpeakerIcon,
  StopIcon,
} from './Icons';
import { OverlayTextarea } from './OverlayTextarea';
import { SampleSelect } from './SampleSelect';

/** Placeholder text for the output pane, shown in the output format's own script. */
export const OUTPUT_PLACEHOLDERS: Record<string, string> = {
  deseret:
    '\u{10437}\u{10434}\u{10439} \u{1043C}\u{1042F}\u{10445}\u{10428}\u{10449}\u{1042F}\u{10437} \u{10438}\u{1042E}\u{10449}\u2026',
  ingglish: 'Taip Ingglish tekst heer\u2026',
  ipa: '/ta\u026Ap a\u026A pi\u02D0 e\u026A h\u026A\u0279\u2026/',
  pronunciation: 'TAIP gaid TEKST HEER\u2026',
  shavian:
    '\u{10451}\u{10472}\u{10450} \u{10456}\u{10471}\u{1045D}\u{1045E}\u{1046F} \u{10463}\u{10477}\u2026',
};

interface TextTranslatorProps {
  initialLang?: string;
  initialText?: string;
  onShare?: (text: string, lang?: string) => string;
}

function TextTranslator({ initialLang, initialText = '', onShare }: TextTranslatorProps) {
  const { format, toggleFormat } = useFormat();
  const [lang, setLang] = useState(
    () => initialLang ?? localStorage.getItem('selectedLanguage') ?? 'en'
  );
  const translation = useTextTranslation(
    () => (initialText === '' ? (pickSample(lang, '') ?? '') : initialText),
    lang,
    format
  );
  const { english, ingglish, typedEnglish } = translation;
  const [copiedEnglish, copyEnglish] = useClipboard();
  const [copiedIngglish, copyIngglish] = useClipboard();
  const [copiedShare, shareUrl] = useShare();
  const [speaking, speak, stopSpeaking, speechSupported, spokenRange, hasVoice] = useSpeech();
  // The word under the mouse in either pane is highlighted in both
  const [hoveredWord, setHoveredWord] = useState<null | number>(null);
  const englishRef = useRef<HTMLTextAreaElement>(null);
  const ingglishRef = useRef<HTMLTextAreaElement>(null);

  /** The language, unless it is English. */
  const foreignLang = lang === 'en' ? undefined : lang;
  const languageLabel = LANGUAGES.find((l) => l.code === lang)?.label ?? 'English';
  const sampleSource = ALL_SAMPLES[lang]?.find((s) => s.text === typedEnglish)?.source;
  const hasContent = english.trim() !== '' || ingglish.trim() !== '';
  const canSpeak = speechSupported && hasVoice(lang);

  const handleLanguageChange = (newLang: string) => {
    stopSpeaking();
    setLang(newLang);
    localStorage.setItem('selectedLanguage', newLang);
    translation.clear();
    translation.typeEnglish(pickSample(newLang, '') ?? '');
  };

  const loadSample = (text: string) => {
    stopSpeaking();
    translation.typeEnglish(text);
    trackTextTranslate(text.length, format);
  };

  const handleSpeak = () => {
    if (speaking) {
      stopSpeaking();
    } else {
      trackSpeak();
      speak(english.replaceAll(/\n+/g, ' ').replaceAll('\u2014', ','), foreignLang);
    }
  };

  const handleShare = () => {
    if (onShare && english.trim()) {
      shareUrl(onShare(english, foreignLang), 'Ingglish Text Translation');
      trackShare('text', typeof navigator.share === 'function' ? 'webshare' : 'clipboard');
    }
  };

  return (
    <div className="text-translator">
      <div className="translator-grid">
        <div className="input-section">
          <div className="section-header">
            <select
              className="language-select"
              onChange={(e) => {
                handleLanguageChange(e.target.value);
              }}
              value={lang}
            >
              {LANGUAGES.map(({ code, label }) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
            <div className="button-group">
              {/* Always render to reserve space and avoid CLS; hide when speech unavailable */}
              <IconButton
                aria-hidden={!canSpeak || undefined}
                className={speaking ? 'btn-speaking' : ''}
                disabled={!english}
                label={speaking ? 'Stop speaking' : 'Listen'}
                onClick={handleSpeak}
                style={canSpeak ? undefined : { visibility: 'hidden' }}
                title={speaking ? 'Stop' : 'Listen'}
              >
                {speaking ? <StopIcon /> : <SpeakerIcon />}
              </IconButton>
              <IconButton
                label="Random sample"
                onClick={() => {
                  const text = pickSample(lang, typedEnglish);
                  if (text) {
                    loadSample(text);
                  }
                }}
              >
                <DiceIcon />
              </IconButton>
              <CopyButton
                copied={copiedEnglish}
                disabled={!english}
                icon={<CopyIcon />}
                label="Copy"
                onClick={() => {
                  copyEnglish(english);
                }}
              />
              <IconButton
                disabled={!hasContent}
                label="Clear"
                onClick={() => {
                  stopSpeaking();
                  translation.clear();
                }}
              >
                <CloseIcon />
              </IconButton>
            </div>
          </div>
          <OverlayTextarea
            highlightedWordIndex={hoveredWord}
            onChange={(text) => {
              stopSpeaking();
              translation.typeEnglish(text);
            }}
            onFocus={translation.takeOverEnglish}
            onHoverWord={setHoveredWord}
            onScroll={() => {
              ingglishRef.current!.scrollTop = englishRef.current!.scrollTop;
            }}
            placeholder={`Type ${languageLabel} text here...`}
            scrollRef={englishRef}
            spokenRange={speaking ? spokenRange : null}
            text={english}
          />
          <div className="section-footer">
            <SampleSelect
              lang={lang}
              onSelect={loadSample}
              placeholder="Sample..."
              text={typedEnglish}
            />
            {sampleSource && (
              <a
                aria-label="Translate the page this sample comes from"
                className="btn-secondary btn-icon"
                href={`/url?url=${encodeURIComponent(sampleSource)}${foreignLang ? `&lang=${encodeURIComponent(foreignLang)}` : ''}`}
                title="Translate the page this sample comes from"
              >
                <ExternalLinkIcon />
              </a>
            )}
            {onShare && (
              <CopyButton
                copied={copiedShare}
                copiedLabel="Link copied"
                disabled={!hasContent}
                icon={<ShareIcon />}
                label="Share"
                onClick={handleShare}
              />
            )}
          </div>
        </div>

        <div className="input-section ingglish-section">
          <div className="section-header">
            <button
              className="format-cycle-btn format-toggle"
              onClick={toggleFormat}
              title="Switch output format"
            >
              {getFormatLabel(format)}
              <span aria-hidden="true" className="format-cycle-icon">
                &#x21C5;
              </span>
            </button>
            <div className="button-group">
              <CopyButton
                copied={copiedIngglish}
                disabled={!ingglish}
                icon={<CopyIcon />}
                label="Copy"
                onClick={() => {
                  copyIngglish(ingglish);
                }}
              />
            </div>
          </div>
          <OverlayTextarea
            highlightedWordIndex={hoveredWord}
            onChange={(text) => {
              stopSpeaking();
              translation.typeIngglish(text);
            }}
            onFocus={translation.takeOverIngglish}
            onHoverWord={setHoveredWord}
            onScroll={() => {
              englishRef.current!.scrollTop = ingglishRef.current!.scrollTop;
            }}
            placeholder={OUTPUT_PLACEHOLDERS[format] ?? ''}
            scrollRef={ingglishRef}
            spokenRange={speaking ? spokenRange : null}
            text={ingglish}
            unmatchedWords={translation.unmatchedWords}
          />
        </div>
      </div>

      {translation.lastEdited === 'english' && <AllCapsWarning text={typedEnglish} />}
    </div>
  );
}

export default TextTranslator;
