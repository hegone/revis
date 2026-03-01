/**
 * Computes character and paragraph counts used by the editor.
 *
 * - `charCountWithSpaces`: counts all characters (including whitespace)
 * - `charCount`: counts characters excluding whitespace (`\\s`)
 * - `paragraphCount`: counts non-empty lines
 */
export function computeEditorCharCounts(contentText: string): {
  charCount: number;
  charCountWithSpaces: number;
  paragraphCount: number;
} {
  const charCountWithSpaces = contentText.length;
  const charCount = contentText.replaceAll(/\s/g, "").length;
  const paragraphCount = contentText
    .split("\n")
    .filter((line) => line.trim().length > 0).length;

  return {
    charCount,
    charCountWithSpaces,
    paragraphCount,
  };
}

