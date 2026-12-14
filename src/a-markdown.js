/**
 * @file a-markdown.js
 * A custom element that renders Markdown syntax as HTML.
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 * @version 2.1
 */

import Highlighter from './Highlighter.js';
import sheet from './a-markdown-shadow.css' with {type: 'css'};

const abindUpdate = Symbol.for('abind.update');

/**
 * A custom element that converts Markdown syntax to HTML.
 * Supports headers, bold, italic, lists (ul, ol), inline code, code blocks, links, images, blockquotes, horizontal rules and checkboxes.
 * @class AMarkdown
 * @extends HTMLElement
 */
export default class AMarkdown extends HTMLElement {

  // --- Attributes ---

  /**
   * The URL of the Markdown file to fetch. If not set, uses innerHTML.
   * @type {string}
   * @private
   */
  #file;

  /**
   * Flag indicating whether code highlighting is enabled.
   * @type {boolean}
   * @private
   */
  #highlight = false;

  /**
   * Flag indicating whether custom syntax files should override bundled definitions.
   * @type {boolean}
   * @private
   */
  #override = false;

  #palette = 'default';

  // -- Properties ---

  /**
   * AbortController for managing event listeners.
   * @type {AbortController|null}
   * @private
   */
  #abortController;

  /**
   * Flag indicating if the element is currently connected to the DOM.
   * @type {boolean}
   * @private
   */
  #connected = false;

  /**
   * The container div where parsed HTML is rendered.
   * @type {HTMLElement|null}
   * @private
   */
  #container;

  /**
   * Array of active Highlighter instances for syntax highlighting.
   * @type {Array<Highlighter>}
   * @private
   */
  #highlighters = [];

  /**
   * The most current markdown content
   * @type {string}
   * @private
   */
  #markdown;

  #noescape = false;

  /**
   * Reference to the slot element within shadow DOM.
   * @type {HTMLSlotElement|null}
   * @private
   */
  #slot;

  /**
   * Threshold for indentation spaces before closing lists (default 100).
   * @type {number}
   * @private
   */
  #spaces = 100;

  #trim = 0;

  static observedAttributes = [
    'debug',
    'file',
    'highlight',
    'override',
    'palette'
  ]

  /**
   * Regular expressions for parsing Markdown syntax.
   * @typedef {Object<string, RegExp>} rex
   */
  static rex = {
    blockquote: /^((?:>|&gt;)+)\s+(.*)/,
    boldAsterisk: /\*{2}([^*]+)\*{2}/g,
    boldUnderscore: /__([^*]+)__/g,
    checkbox: /\[([ xX]?)\]\s+(.*)$/,
    codeBlock: /^(`{3,}|~{3,})\s*([^\s`"']*)([^`]*)$/i,
    header: /^(#{1,6})\s+(.*)$/,
    horizontalRule: /^(\r?\n|^)([*_-]{3,})(\r?\n|$)/,
    image: /!\[([^\]]*)\]\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g,
    inlineCode: /(?<!`)(`+)([\s\S]+?)\1(?!`)/g,
    italicAsterisk: /(^|\s+)\*([^*]+)\*/g,
    italicUnderscore: /(^|\s+)_([^_]+)_/g,
    link: /\[([^\]]*)\]\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g,
    list: /^(\s*)([-*+]|\d+\.)\s+(.*)/,
    tableSeparator: /^:?-{1,}:?$/,
    trim: /^\s+/,
  }

  static template = document.createElement('template');

  /**
   * Static initializer for the shadow DOM template.
   */
  static {
    this.template.innerHTML = `
      <div id="container" part="html"></div>
      <slot hidden id="slot"></slot>
    `;
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sheet];
    this.shadowRoot.append(AMarkdown.template.content.cloneNode(true));
    this.#container = this.shadowRoot.getElementById('container');
    this.#slot = this.shadowRoot.getElementById('slot');
  }

  // -- Lifecycle Methods --

  attributeChangedCallback(attr, oldval, newval) {
    if (newval === oldval) return;
    switch (attr) {
    case 'debug':
      this.debug = this.hasAttribute('debug');
      break;

    case 'file':
      this.#file = (newval) ? newval : null;
      if (this.#connected) {
        if (this.#file) {
          this.#noescape = false;
          this.#fetchFile(newval);
        } else if (this.#markdown) {
          // no file, check default (inline) markdown
          let markdown;
          if (this.#markdown.trim().startsWith('<textarea>')) {
            const frag = document.createRange().createContextualFragment(this.#markdown);
            markdown = frag.children[0].innerHTML;
            this.#noescape = true;
          } else {
            markdown = this.#markdown;
            this.#noescape = false;
          }
          this.render(markdown);
        }
      }
      break;

    case 'highlight':
      this.#highlight = this.hasAttribute('highlight');
      if (this.#connected) {
        if (this.#highlight) this.#highlightCode();
        else this.#destroyHighlights();
      }
      break;

    case 'override':
      this.#override = this.hasAttribute('override');
      if (this.#connected && this.#highlight) {
        this.#destroyHighlights();
        this.#highlightCode();
      }
      break;

    case 'palette':
      this.#palette = newval;
      if (this.#connected) this.#highlightCode();
      break;
    }

    /**
     * Triggers global update listener for reactive bindings.
     */
    globalThis[abindUpdate]?.(this, attr, this[attr]);
  }

  connectedCallback() {
    this.#abortController = new AbortController();

    this.#slot.addEventListener('slotchange', event => {
      let markdown;
      if (this.children[0]?.localName === 'textarea') {
        if (this.children[0].innerHTML) {
          markdown = this.children[0].innerHTML;
          if (!this.#file) this.#noescape = true;
        } else {
          markdown = this.children[0].value;
        }
      } else {
        markdown = this.innerHTML;
      }

      this.#markdown = this.innerHTML;
      if (this.#file) return;
      this.render(markdown);
    }, { signal: this.#abortController.signal });

    if (this.#file) this.#fetchFile(this.#file);
    this.#connected = true;
  }

  disconnectedCallback() {
    this.#destroyHighlights();

    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }
  }

  // --- Public Methods ---

  /**
   * Orchestrates the parsing of the full Markdown document into HTML.
   * @param {string} markdown - The raw Markdown string to parse.
   * @returns {string} The resulting HTML string.
   */
  parse(markdown) {
    if (!markdown) return '';
    const leadingSpaces = markdown.match(AMarkdown.rex.trim);
    markdown = markdown.trim();

    const lines = markdown.split('\n');
    const state = {
      inBlockquote: false,
      inBlockquoteCode: false,
      inCodeBlock: false,
      codeFence: '',
      blockquoteCodeFence: '',
      listStack: [],
      buffer: []
    };

    if (
      leadingSpaces &&
      (lines[0].match(AMarkdown.rex.list) ||
      lines[0].match(AMarkdown.rex.codeBlock))
    ) {
      lines[0] = (leadingSpaces[0] + lines[0]).replace(/\n/g, '');
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!state.inCodeBlock && !(state.inBlockquote && AMarkdown.rex.blockquote.test(trimmed))) {
        const isBlockStart =
          trimmed === '' ||
          AMarkdown.rex.codeBlock.test(trimmed) ||
          AMarkdown.rex.blockquote.test(trimmed) ||
          AMarkdown.rex.list.test(line) ||
          AMarkdown.rex.header.test(trimmed) ||
          AMarkdown.rex.horizontalRule.test(trimmed);

        if (!isBlockStart) {
          this.#closeOpenBlockquote(state);
          this.#closeOpenLists(state);

          const tableEnd = this.#handleTables(lines, i, state);
          if (tableEnd !== -1) {
            i = tableEnd;
            continue;
          }

          if (this.#hasUnclosedBacktick(line)) {
            const inlineEnd = this.#handleMultiLineInlineCode(lines, i, state);
            if (inlineEnd !== -1) {
              i = inlineEnd;
              continue;
            }
          }
        }
      }

      this.#routeLine(line, state);
    }

    this.#closeOpenLists(state);
    if (state.inCodeBlock) {
      state.buffer.push('</pre>');
      state.inCodeBlock = false;
      state.codeFence = '';
    }
    this.#closeOpenBlockquote(state);
    return state.buffer.join('\n');
  }

  /**
   * Renders the parsed markdown into this.#container
   *
   * @param {string} markdown - The Markdown to render.
   */
  render(markdown) {
    const html = this.parse(markdown);
    this.#container.innerHTML = html;
    if (this.#highlight) this.#highlightCode();
    this.#trim = 0;
    this.#noescape = false;
  }

  // --- Private Methods ---

  /**
   * Adds an escaped line of text inside a code block.
   * @param {string} line - The raw line from the markdown source.
   * @param {Object} state - The current parsing state object.
   */
  #addCodeLine(line, state) {
    line = line.slice(this.#trim);
    state.buffer.push(this.#escapeHTML(line));
  }

  /**
   * Closes an open blockquote (and any nested blockquote code block).
   * @param {Object} state - The current parsing state object.
   */
  #closeOpenBlockquote(state) {
    if (!state.inBlockquote) return;
    if (state.inBlockquoteCode) {
      state.buffer.push('</pre>');
      state.inBlockquoteCode = false;
      state.blockquoteCodeFence = '';
    }
    if (state.buffer.length > 0) {
      state.buffer[state.buffer.length - 1] += '</blockquote>';
    } else {
      state.buffer.push('</blockquote>');
    }
    state.inBlockquote = false;
  }

  /**
   * Empties the list stack when lists end.
   * @param {Object} state - The current parsing state object.
   */
  #closeOpenLists(state) {
    while (state.listStack.length > 0) {
      state.buffer.push(`</${state.listStack.pop().type}>`);
    }
  }

  /**
   * Destroys the active highlighter instances and cleans up artifacts.
   */
  #destroyHighlights() {
    if (this.#highlighters.length === 0) return;

    try {
      this.#highlighters.forEach( item => {
        item.destroy();
      });
    } catch (error) {
      console.error("a-markdown.destroyHighlights(): Error destroying Highlighter:", error);
    }

    this.#highlighters = [];
  }

  /**
   * Escapes dangerous characters in text.
   * @param {string} text - The raw text to escape.
   * @returns {string} The escaped HTML string.
   */
  #escapeHTML(text) {
    if (this.#noescape) return text;
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return text.replace(/[&<>"']/g, match => map[match]);
  }

  /**
   * fetches a markdown file, parses it and (optionally) performs syntax highlighting.
   *
   * @param {string} url - The url or path to the file
   */
  async #fetchFile(url) {
    if (!url) {
      console.error('a-markdown.fetchFile(url): no URL was provided.', this);
      return;
    }
    const response = await fetch(url);
    if (response.ok) {
      const contentType = response.headers.get('Content-Type');

      if (contentType && !contentType.startsWith('text/markdown')) {
        throw new Error(`a-markdown: Server responded, but not with a Markdown file. Make sure ${url} exists and is a Markdown file.`);
      }

    this.#destroyHighlights();
    this.render(await response.text());
    } else {
      throw new Error(`a-markdown: Unable to fetch markdown file: ${this.#file}`);
    }
  }

  async #getPalette(value) {
    if (value instanceof Map) return value;

    if (typeof value !== 'string') {
      console.warn('a-markdown.getPalette: param must be a string.', value);
      return;
    }

    let palette;

    if (value.endsWith('.json')) {
      try {
        const response = await fetch (value);
        const json = await response.json();
        palette = new Map(json);
      } catch (error) {
        console.warn(`Cannot fetch ${value}. Using default palette.`, error, this);
      }
    } else if (value.trim().toLowerCase() === 'default') {
      palette = null;
    } else {
      // "property:value, property:value" etc
      try {
        const props = value.split(',')
        .map( member => member.trim() )
        .map(
          prop => prop.split(':')
          .map( item => item.trim())
        );

        palette = JSON.stringify(props);
      } catch (error) {
        console.error(error);
      }
    }

    return palette;
  }

  #getSyntax(codeBlock) {
    const cssClass = [...codeBlock.classList].find(item => item.startsWith('lang-'));
    return cssClass ? cssClass.slice(5) : null;
  }

  /**
   * Parses and wraps blockquote elements.
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {boolean} True if a blockquote was started or continued, false otherwise.
   */
  #handleBlockquotes(line, state) {
    const working = line.trim();
    const match = working.match(AMarkdown.rex.blockquote);

    if (match) {
      const prefix = !state.inBlockquote ? '<blockquote part="blockquote">' : '';
      state.inBlockquote = true;
      const content = match[2];
      const codeMatch = content.trim().match(AMarkdown.rex.codeBlock);

      if (codeMatch && !(codeMatch[1][0] === '`' && codeMatch[3].includes('`'))) {
        if (state.inBlockquoteCode) {
          const isClosing =
            codeMatch[1][0] === state.blockquoteCodeFence[0] &&
            codeMatch[1].length >= state.blockquoteCodeFence.length &&
            codeMatch[2] === '' &&
            codeMatch[3].trim() === '';
          if (isClosing) {
            state.buffer.push('</pre>');
            state.inBlockquoteCode = false;
            state.blockquoteCodeFence = '';
            return true;
          }
        } else {
          const lang = codeMatch[2] ? `lang-${codeMatch[2]}` : '';
          const cls = lang ? ` class="${lang}"` : '';
          const part = lang ? `pre ${lang}` : 'pre';
          state.buffer.push(`${prefix}<pre${cls} part="${part}">`);
          state.inBlockquoteCode = true;
          state.blockquoteCodeFence = codeMatch[1];
          return true;
        }
      }

      if (state.inBlockquoteCode) {
        state.buffer.push(prefix + this.#escapeHTML(content));
      } else {
        state.buffer.push(prefix + this.#routeInlineElements(content, state));
      }
      return true;
    } else if (state.inBlockquote) {
      this.#closeOpenBlockquote(state);
      return false;
    }
  }

  /**
   * Toggles block state and writes <pre><code> wrapper for code blocks.
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {boolean} True if a code block was started or ended, false otherwise.
   */
  #handleCodeBlocks(line, state) {
    const working = line.trim();
    const match = working.match(AMarkdown.rex.codeBlock);
    if (!match) return false;
    if (match[1][0] === '`' && match[3].includes('`')) return false;

    if (state.inCodeBlock) {
      const isClosing =
        match[1][0] === state.codeFence[0] &&
        match[1].length >= state.codeFence.length &&
        match[2] === '' &&
        match[3].trim() === '';
      if (!isClosing) return false;

      state.buffer.push('</pre>');
      state.inCodeBlock = false;
      state.codeFence = '';
    } else {
      this.#closeOpenBlockquote(state);
      this.#closeOpenLists(state);
      const spaces = line.match(AMarkdown.rex.trim);
      if (spaces) this.#trim = spaces[0].length;
      const lang = match[2] ? `lang-${match[2]}` : '';
      const cls = lang ? ` class="${lang}"` : '';
      const part = lang ? `pre ${lang}` : 'pre';
      state.buffer.push(`<pre${cls} part="${part}">`);
      state.inCodeBlock = true;
      state.codeFence = match[1];
    }
    return true;
  }

  /**
   * Identifies list items and triggers stack synchronization.
   *
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {boolean} True if a list was started or ended, false otherwise.
   */
  #handleList(line, state) {
    const match = line.match(AMarkdown.rex.list);
    if (!match) return false;

    // Normalize tabs to 4 spaces
    const indent = match[1].replace(/\t/g, '    ').length;
    const marker = match[2];
    const content = match[3];
    const listType = /^\d/.test(marker) ? 'ol' : 'ul';

    this.#syncListStack(state, indent, listType);

    const parsedContent = this.#routeInlineElements(content, state);
    state.buffer.push(`<li part="li ${listType}-li">${parsedContent}</li>`);
    return true;
  }

  /**
   * Merges consecutive paragraph lines when an inline code span crosses line breaks.
   * @param {Array<string>} lines - All lines of the markdown document.
   * @param {number} startIndex - The index of the line with an unclosed backtick.
   * @param {Object} state - The current parsing state object.
   * @returns {number} The index of the last consumed line, or -1 if unclosed before a block break.
   */
  #handleMultiLineInlineCode(lines, startIndex, state) {
    let combined = lines[startIndex];
    for (let j = startIndex + 1; j < lines.length; j++) {
      const nextTrimmed = lines[j].trim();
      if (nextTrimmed === '' || AMarkdown.rex.codeBlock.test(nextTrimmed)) {
        break;
      }
      combined += '\n' + lines[j];
      if (!this.#hasUnclosedBacktick(combined)) {
        this.#handleParagraphs(combined, state);
        return j;
      }
    }
    return -1;
  }

  /**
   * Wraps lines of standard text.
   *
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {void}
   */
  #handleParagraphs(line, state) {
    const content = this.#routeInlineElements(line, state);
    state.buffer.push(`<p>${content}</p>`);
  }

  /**
   * Parses Markdown tables (GFM style) with optional column alignment.
   * @param {Array<string>} lines - All lines of the markdown document.
   * @param {number} startIndex - The index of the potential header row.
   * @param {Object} state - The current parsing state object.
   * @returns {number} The index of the last consumed line, or -1 if no table was found.
   */
  #handleTables(lines, startIndex, state) {
    if (startIndex + 1 >= lines.length) return -1;

    const headerLine = lines[startIndex];
    const separatorLine = lines[startIndex + 1];

    if (!headerLine.includes('|') || !separatorLine.includes('|')) return -1;

    const headerCells = this.#splitTableRow(headerLine);
    const separatorCells = this.#splitTableRow(separatorLine);

    if (
      headerCells.length === 0 ||
      headerCells.length !== separatorCells.length ||
      !separatorCells.every(cell => AMarkdown.rex.tableSeparator.test(cell))
    ) {
      return -1;
    }

    const alignments = separatorCells.map(cell => {
      const left = cell.startsWith(':');
      const right = cell.endsWith(':');
      if (left && right) return 'center';
      if (left) return 'left';
      if (right) return 'right';
      return null;
    });

    const colCount = headerCells.length;
    state.buffer.push('<table part="table">');
    state.buffer.push('<thead part="thead">');
    state.buffer.push('<tr part="tr">');
    headerCells.forEach((cell, idx) => {
      const align = alignments[idx] ? ` style="text-align: ${alignments[idx]}"` : '';
      state.buffer.push(`<th part="th"${align}>${this.#routeInlineElements(cell, state)}</th>`);
    });
    state.buffer.push('</tr>');
    state.buffer.push('</thead>');

    let lastIndex = startIndex + 1;
    const bodyRows = [];

    for (let j = startIndex + 2; j < lines.length; j++) {
      const rowLine = lines[j];
      const trimmed = rowLine.trim();
      if (
        trimmed === '' ||
        !rowLine.includes('|') ||
        AMarkdown.rex.codeBlock.test(trimmed) ||
        AMarkdown.rex.header.test(trimmed) ||
        AMarkdown.rex.blockquote.test(trimmed) ||
        AMarkdown.rex.horizontalRule.test(trimmed) ||
        AMarkdown.rex.list.test(rowLine)
      ) {
        break;
      }
      bodyRows.push(this.#splitTableRow(rowLine));
      lastIndex = j;
    }

    if (bodyRows.length > 0) {
      state.buffer.push('<tbody part="tbody">');
      for (const cells of bodyRows) {
        state.buffer.push('<tr part="tr">');
        for (let c = 0; c < colCount; c++) {
          const align = alignments[c] ? ` style="text-align: ${alignments[c]}"` : '';
          const cellContent = this.#routeInlineElements(cells[c] ?? '', state);
          state.buffer.push(`<td part="td"${align}>${cellContent}</td>`);
        }
        state.buffer.push('</tr>');
      }
      state.buffer.push('</tbody>');
    }

    state.buffer.push('</table>');
    return lastIndex;
  }

  /**
   * Checks whether text contains an unclosed backtick outside matched inline code spans.
   * @param {string} text - The text to inspect.
   * @returns {boolean} True if an unclosed backtick remains.
   */
  #hasUnclosedBacktick(text) {
    return text.replace(AMarkdown.rex.inlineCode, '').includes('`');
  }

  /**
   * Finds all code blocks in the container and applies highlighting.
   * @returns {void}
   */
  async #highlightCode() {
    // const codeBlocks = this.#container.querySelectorAll('pre[part="pre"] code');
    const codeBlocks = this.#container.querySelectorAll('pre[part~="pre"]');
    if (!codeBlocks.length) return;

    const palette = await this.#getPalette(this.#palette);

    for (const block of codeBlocks) {
      const syntax = this.#getSyntax(block);
      // const highlighter = new Highlighter(this, syntax, palette);
      const highlighter = new Highlighter(this, syntax, palette, undefined, this.#override);
      this.#highlighters.push(highlighter);

      try {
        const textNode = Array
        .from(block.childNodes)
        .find(n => n.nodeType === Node.TEXT_NODE);

        if (textNode) highlighter.highlight(textNode);
      } catch (error) {
        console.error('a-markdown.highlight(): Highlighting failed', error);
      }
    }
  }

  /**
   * Process bold markup
   * @param {string} text - The current line being processed.
   * @returns {string} - The processed text
   */
  #processBold(text) {
    return text
      .replace(AMarkdown.rex.boldAsterisk, '<strong part="strong">$1</strong>')
      .replace(AMarkdown.rex.boldUnderscore, '<strong part="strong">$1</strong>');
  }

  /**
   * Process checkboxes
   * @param {string} text - The current line being processed.
   * @returns {string} - The processed text
   */
  #processCheckboxes(text) {
    const working = text.trim();
    return working.replace(AMarkdown.rex.checkbox, (match, state, rest) => {
      const checked = state.toLowerCase() === 'x' ? 'checked ' : '';
      return `<input type="checkbox" ${checked} disabled part="checkbox ${checked}"> ${rest}`;
    });
  }

  /**
   * Escapes backslash-escaped angle brackets (`\<` and `\>`) in prose.
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #processEscapedTags(line) {
    if (this.#noescape) return line;
    return line.replace(/\\([<>])/g, (_, ch) => (ch === '<' ? '&lt;' : '&gt;'));
  }

  /**
   * Parses and wraps header elements (H1 - H6).
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {boolean} - true if header present, false otherwise
   */
  #processHeaders(line, state) {
    const working = line.trim();
    const match = working.match(AMarkdown.rex.header);
    if (match) {
      const level = match[1].length;
      const content = this.#routeInlineElements(match[2], state);
      state.buffer.push(`<h${level} part="h${level}">${content}</h${level}>`);
      return true;
    }
    return false;
  }

  #processHorizontalRule(line, state) {
    line = line.trim();
    const match = line.match(AMarkdown.rex.horizontalRule);
    if (match) {
      state.buffer.push(line.replace(AMarkdown.rex.horizontalRule, '<hr>'));
      return true;
    }

    return false;
  }

  /**
   * Process images.
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #processImages(line) {
    if (line.includes('<code')) return line;
    return line.replace(AMarkdown.rex.image, (match, alt, url) => {
      return `<img src="${this.#sanitizeURL(url)}" alt="${this.#escapeHTML(alt)}" part="img">`;
    });
  }

  /**
   * Process inline code
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #processInlineCode(line) {
    const match = line.match(AMarkdown.rex.inlineCode);
    if (!match) return line;
    line = this.#escapeHTML(line);
    return line.replace(AMarkdown.rex.inlineCode, '<code part="code">$2</code>');
  }

  /**
   * Process italic
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #processItalic(line) {
    return line
      .replace(AMarkdown.rex.italicAsterisk, '<em part="em">$2</em>')
      .replace(AMarkdown.rex.italicUnderscore, ' <em part="em">$2</em>');
  }

  /**
   * Process links.
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #processLinks(line) {
    if (line.includes('<code')) return line;
    return line.replace(AMarkdown.rex.link, (match, line, url) => {
      return `<a href="${this.#sanitizeURL(url)}" part="link" target="_blank">${this.#escapeHTML(line)}</a>`;
    });
  }

  /**
   * Orchestrates the processing of inline items.
   * Note: Sequence order matters.
   *
   * @param {string} line - The current line being processed.
   * @returns {string} - The processed text
   */
  #routeInlineElements(line, state) {
    if (state.inCodeBlock) return this.#escapeHTML(line);
    let html = line;
    html = this.#processInlineCode(html);
    html = this.#processEscapedTags(html);
    html = this.#processCheckboxes(html, state);
    html = this.#processImages(html, state);
    html = this.#processLinks(html, state);
    html = this.#processBold(html);
    html = this.#processItalic(html);
    return html;
  }

  /**
   * Routes a single line to the appropriate structural handler.
   * @param {string} line - The current line being processed.
   * @param {Object} state - The current parsing state object.
   * @returns {void}
   */
  #routeLine(line, state) {
    if (this.#handleCodeBlocks(line, state)) return;
    if (state.inCodeBlock) {
      this.#addCodeLine(line, state);
      return;
    }

    if (this.#handleBlockquotes(line, state)) return;

    if (line.trim() === '') {
      this.#closeOpenLists(state);
      return;
    }

    if (this.#handleList(line, state)) return;

    //Close lists if a non-list item appears
    this.#closeOpenLists(state);

    if (this.#processHeaders(line, state)) return;
    if (this.#processHorizontalRule(line, state)) return;
    this.#handleParagraphs(line, state);
  }

  /**
   * Prevents javascript: and data: URI XSS attacks in links and images.
   *
   * @param {string} url - A path or url
   * @returns {string} The sanitized string
   */
  #sanitizeURL(url) {
    const sanitized = url.replace(/[\x00-\x1F\x7F]/g, '').trim();
    // Block unsafe protocols
    if (/^(javascript|vbscript|data):/i.test(sanitized)) {
      return '#';
    }

    // Ensure attributes remain safe
    return this.#escapeHTML(sanitized);
  }

  /**
   * Splits a Markdown table row into trimmed cell strings while respecting
   * escaped pipes (`\|`) and pipes inside inline code spans.
   * @param {string} line - The raw table row line.
   * @returns {Array<string>} Array of cell strings.
   */
  #splitTableRow(line) {
    let row = line.trim();
    if (row.startsWith('|')) row = row.slice(1);
    if (row.endsWith('|') && !row.endsWith('\\|')) row = row.slice(0, -1);

    const cells = [];
    let current = '';
    let backtickRun = 0;

    for (let i = 0; i < row.length; i++) {
      const char = row[i];

      if (char === '`') {
        let run = 1;
        while (row[i + run] === '`') run++;
        current += row.slice(i, i + run);
        i += run - 1;
        if (backtickRun === 0) {
          backtickRun = run;
        } else if (backtickRun === run) {
          backtickRun = 0;
        }
        continue;
      }

      if (backtickRun === 0 && char === '\\' && row[i + 1] === '|') {
        current += '|';
        i++;
        continue;
      }

      if (backtickRun === 0 && char === '|') {
        cells.push(current.trim());
        current = '';
        continue;
      }

      current += char;
    }

    cells.push(current.trim());
    return cells;
  }

  /**
   * Opens and closes <ul> / <ol> elements to match indentation depth.
   * @param {Object} state - The current parsing state object.
   * @param {number} indent - The amount of indenting to perform.
   * @param {string} listType - ol or ul
   * @returns {void}
   */
  #syncListStack(state, indent, listType) {
    const stack = state.listStack;

    while (stack.length > 0 && indent < stack[stack.length - 1].indent) {
      state.buffer.push(`</${stack.pop().type}>`);
    }

    if (stack.length > 0 && indent === stack[stack.length - 1].indent && stack[stack.length - 1].type !== listType) {
      state.buffer.push(`</${stack.pop().type}>`);
    }

    if (stack.length === 0 || indent > stack[stack.length - 1].indent) {
      stack.push({ type: listType, indent: indent });
      state.buffer.push(`<${listType} part="${listType}">`);
    }
  }

  // --- Getters / Setters ---

  get file() { return this.#file }
  set file(value) { this.setAttribute('file', value); }

  get highlight() { return this.#highlight }
  set highlight(value) { this.toggleAttribute('highlight', value != null && value !== false); }

  get override() { return this.#override }
  set override(value) { this.toggleAttribute('override', value != null && value !== false); }

  get palette() { return this.#palette }
  set palette(value) {
    if (typeof value === 'string') {
      this.setAttribute('palette', value);
    } else if (value instanceof Map) {
      this.#palette = value;
      this.#highlightCode();
    }
  }
}

if (!customElements.get('a-markdown')) customElements.define('a-markdown', AMarkdown);
