/** Words whose rhyme page is already public: it stays even when a merged rhyme group pushes them past the cap. */
export const KEPT_RHYME_PAGES: ReadonlySet<string> = new Set(
  'aspire choir dire expire inquire inspire pores shire squire tyre'.split(' ')
);
