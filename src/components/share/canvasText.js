/** Memories are written in Markdown, with some HTML; a picture needs the bare words. */
export function toPlainText(markdown = '') {
    const text = markdown
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
        .replace(/^\s*(?:[-*_]\s*){3,}$/gm, '')
        .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
        .replace(/([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}])/gu, '$2')
        .replace(/<(?:br|\/p|\/div|\/li)\s*\/?>/gi, '\n');
    // Parsed into a document of its own, so nothing in it runs or loads
    const { body } = new DOMParser().parseFromString(text, 'text/html');
    return body.textContent.split('\n').map(line => line.trim()).filter(Boolean).join('\n');
}

// Punctuation stays with the word before it, so no line starts with a comma
const PIECES = /\s+|(?:[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[“‘（《「『【([]*[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？；：、”’）》」』】…“‘（《「『【]+|[“‘（《「『【]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]?|[，。！？；：、”’）》」』】…])[，。！？；：、”’）》」』】…]*/gu;

/** Shortens `text` with an ellipsis until it fits. */
export function fitText(context, text, maxWidth) {
    if (context.measureText(text).width <= maxWidth) return text;
    const letters = [...text];
    while (letters.length && context.measureText(`${letters.join('').trimEnd()}…`).width > maxWidth) letters.pop();
    return `${letters.join('').trimEnd()}…`;
}

/** Breaks text into at most `maxLines` lines in the context's current font. */
export function wrapText(context, text, maxWidth, maxLines) {
    const lines = [];
    text.split('\n').forEach(paragraph => {
        let line = '';
        (paragraph.match(PIECES) || []).forEach(piece => {
            if (line && context.measureText((line + piece).trimEnd()).width > maxWidth) {
                lines.push(line.trimEnd());
                line = '';
            }
            line = line ? line + piece : piece.trimStart();
            // A single word wider than the line, such as a web address
            while (context.measureText(line.trimEnd()).width > maxWidth) {
                const letters = [...line];
                let count = letters.length - 1;
                while (count > 1 && context.measureText(letters.slice(0, count).join('')).width > maxWidth) count--;
                lines.push(letters.slice(0, count).join(''));
                line = letters.slice(count).join('');
            }
        });
        if (line.trim()) lines.push(line.trimEnd());
    });
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    if (maxLines) kept[maxLines - 1] = fitText(context, `${kept[maxLines - 1].replace(/[，。、,.;；：:\s]+$/u, '')}…`, maxWidth);
    return kept;
}
