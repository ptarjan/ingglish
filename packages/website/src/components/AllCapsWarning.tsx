/** Shown under text typed ALL IN CAPS, which is left as it is: Ingglish is case-sensitive. */
export function AllCapsWarning({ text }: { text: string }) {
  const letters = text.replaceAll(/[^a-z]/gi, '');
  if (letters.length < 2 || letters !== letters.toUpperCase()) {
    return null;
  }
  return (
    <div className="warning-message">
      Ingglish is case-sensitive. Type in normal case, not all caps, for accurate translations.
    </div>
  );
}
