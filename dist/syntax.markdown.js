
/**
 * @file syntax.markdown.js
 * markdown syntax definition file for Highlighter module.
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 */
export default {
  // Link labels, image alt text, and reference labels: [label](url), ![alt](url), [ref]: url
  argument: /(?<=\[)[^\]\n]+(?=\](?:\(|\[|:))/g,

  // HTML comments
  comment: /<!--[\s\S]*?-->/g,

  // Link/image URLs and standalone URLs
  function: /(?<=\]\()[^()\s]+(?:\([^()]*\)[^()\s]*)*(?=\))|https?:\/\/[^\s)>\]]+/g,

  // ATX headings (# through ######)
  keyword: /^ {0,3}#{1,6}(?:[ \t].*|$)/gm,

  // Ordered list markers (1., 2., etc.)
  number: /(?<=^[ \t]*)\d+\.(?=[ \t])/gm,

  // Blockquotes (>), unordered list bullets (-, *, +), checkboxes ([ ]/[x]), horizontal rules, and table pipes (|)
  operator: /^ {0,3}(?:>[ \t]?)+|^ {0,3}[-*+](?=[ \t])|(?<=^[ \t]*(?:[-*+]|\d+\.)[ \t]+)\[[ xX]?\]|^ {0,3}(?:[-*_][ \t]*){3,}$|\|/gm,

  // Bold and bold-italic text (**bold**, __bold__, ***both***)
  property: /\*{2,3}(?!\s)[^*\n]+?(?<!\s)\*{2,3}|__(?!\s)[^_\n]+?(?<!\s)__/g,

  // Fenced code blocks (``` / ~~~) and inline code (`...`)
  string: /^ {0,3}(`{3,}|~{3,})[^\n]*$(?:\n[\s\S]*?)?\n {0,3}\1[ \t]*$|(?<!`)(`+)[^\n]*?\1(?!`)/gm,

  // Inline HTML / custom element tags
  tag: /<\/?[\w-]+|\/>|(?<=[\w"'])>/g,

  // Italic text (*italic*, _italic_) and strikethrough (~~strike~~)
  variable: /(?<!\*)\*(?!\*|\s)[^*\n]+?(?<!\s)\*(?!\*)|(?<![\w_])_(?!_|\s)[^_\n]+?(?<!\s)_(?![\w_])|~~(?!\s)[^~\n]+?(?<!\s)~~/g,
};
