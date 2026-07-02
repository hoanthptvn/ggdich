export class TextNormalizer {
  /**
   * Cleans and normalizes the input text by removing zero-width characters,
   * excessive duplicate spaces, and other hidden artifacts that could confuse translation APIs.
   */
  public static cleanText(input: string): string {
    if (!input) return '';

    // 1. Remove Zero-width characters (e.g., zero-width space, non-joiner, etc.)
    let cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, '');

    // 2. Remove common UI copy artifacts like "This chat is just for you..." or "Trò chuyện này chỉ dành cho bạn..."
    const uiArtifacts = [
      /This chat is just for you(\.\.\.|…)?\s*(with you)?\.?/gi,
      /Trò chuyện này chỉ dành cho bạn(\.\.\.|…)?\s*(cùng với bạn)?\.?/gi
    ];
    
    for (const artifact of uiArtifacts) {
      cleaned = cleaned.replace(artifact, '');
    }

    // 3. Normalize multiple spaces to a single space, but preserve newlines
    cleaned = cleaned.replace(/[^\S\r\n]{2,}/g, ' ');

    // 4. Remove excessive blank lines (more than 2 consecutive blank lines)
    cleaned = cleaned.replace(/(\r\n|\n|\r){3,}/g, '\n\n');

    return cleaned.trim();
  }
}
