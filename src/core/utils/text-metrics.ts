/**
 * Computes character counts used by the editor.
 *
 * - `charCountWithSpaces`: counts all characters (including whitespace)
 * - `charCount`: counts characters excluding whitespace (`\\s`)
 */
export function computeEditorCharCounts(contentText: string): {
  charCount: number;
  charCountWithSpaces: number;
} {
  const charCountWithSpaces = contentText.length;
  const charCount = contentText.replaceAll(/\s/g, "").length;

  return {
    charCount,
    charCountWithSpaces,
  };
}

