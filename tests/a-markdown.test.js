import ATestRunner from './ATestRunner.min.js';
import '../src/a-markdown.js';

const runner = new ATestRunner(import.meta.url);
runner.output = '#results';
const { test, group, when, run } = runner;

// Helper function to create and append the element to the DOM
function createMarkdownElement(markdown, file) {
  const el = document.createElement('a-markdown');
  if (markdown) el.innerHTML = markdown;
  if (file) el.setAttribute('file', file);
  document.body.append(el);
  return el;
}

// Helper function to get the shadow DOM container
function getContainer(el) {
  return el.shadowRoot.getElementById('container');
}

group('Initialization & Shadow DOM', () => {
  test(
    'Element should be defined',
    () => customElements.get('a-markdown') !== undefined,
    true
  );

  test(
    'Should attach open shadow DOM with container and hidden slot',
    () => {
      const el = createMarkdownElement();
      const container = getContainer(el);
      const slot = el.shadowRoot.getElementById('slot');
      const result =
        el.shadowRoot !== null &&
        container?.getAttribute('part') === 'html' &&
        slot?.hidden === true;
      el.remove();
      return result;
    },
    true
  );
});

group('Content Sources & Dynamic Updates', () => {
  test(
    'Should render inline markdown content by default',
    async () => {
      const el = createMarkdownElement('**Hello World**');
      const container = getContainer(el);
      await when(() => container.innerHTML.includes('<strong'));
      const result = container.innerHTML;
      el.remove();
      return result;
    },
    '<p><strong part="strong">Hello World</strong></p>'
  );

  test(
    'Should fetch and render a markdown file from the "file" attribute',
    async () => {
      const el = createMarkdownElement(null, 'test.md');
      await when(() => el.shadowRoot.querySelector('h1'));
      const h1Content = el.shadowRoot.querySelector('h1').textContent;
      el.remove();
      return h1Content;
    },
    'Test Header'
  );

  test(
    'Should fall back to inline markdown when "file" attribute is removed',
    async () => {
      const el = createMarkdownElement('**Fallback**', 'test.md');
      const container = getContainer(el);
      await when(() => el.shadowRoot.querySelector('h1'));
      el.removeAttribute('file');
      await when(() => container.innerHTML.includes('<strong'));
      const result = container.innerHTML;
      el.remove();
      return result;
    },
    '<p><strong part="strong">Fallback</strong></p>'
  );

  test(
    'Should render markdown from a child textarea element',
    async () => {
      const el = createMarkdownElement('<textarea># From Textarea\n**Bold**</textarea>');
      const container = getContainer(el);
      await when(() => el.shadowRoot.querySelector('h1'));
      const result = container.innerHTML;
      el.remove();
      return result;
    },
    '<h1 part="h1">From Textarea</h1>\n<p><strong part="strong">Bold</strong></p>'
  );

  test(
    'Should escape tags on subsequent render() calls after textarea initialization',
    async () => {
      const el = createMarkdownElement('<textarea>**Initial**</textarea>');
      await when(() => getContainer(el).innerHTML.includes('<strong'));
      el.render('`<my-element></my-element>`');
      const noLiveTag = el.shadowRoot.querySelector('my-element') === null;
      const codeText = el.shadowRoot.querySelector('code')?.textContent;
      el.remove();
      return noLiveTag && codeText === '<my-element></my-element>';
    },
    true
  );

  test(
    'Should update content dynamically when render() is called',
    async () => {
      const el = createMarkdownElement('`initial`');
      const container = getContainer(el);
      await when(() => container.innerHTML.includes('<code'));
      el.render('`updated`');
      const result = container.innerHTML;
      el.remove();
      return result;
    },
    '<p><code part="code">updated</code></p>'
  );

  test(
    'parse() should return an empty string for empty or null input',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('') === '' && el.parse(null) === '';
    },
    true
  );
});

group('Block Elements', () => {
  test(
    'Should parse headers h1 through h6 with part attributes',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('# H1\n## H2\n### H3\n#### H4\n##### H5\n###### H6');
    },
    '<h1 part="h1">H1</h1>\n<h2 part="h2">H2</h2>\n<h3 part="h3">H3</h3>\n<h4 part="h4">H4</h4>\n<h5 part="h5">H5</h5>\n<h6 part="h6">H6</h6>'
  );

  test(
    'Should parse horizontal rules',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('---\n***\n___');
    },
    '<hr>\n<hr>\n<hr>'
  );

  test(
    'Should parse multi-line blockquotes from innerHTML',
    async () => {
      const el = createMarkdownElement('> Line 1\n> Line 2');
      await when(() => el.shadowRoot.querySelector('blockquote'));
      const bq = el.shadowRoot.querySelector('blockquote');
      const result = bq.getAttribute('part') === 'blockquote' && bq.textContent === 'Line 1\nLine 2';
      el.remove();
      return result;
    },
    true
  );

  test(
    'Should parse unordered, ordered, and nested lists (including line 0)',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('- Item 1\n  - Nested 1\n- Item 2\n1. Ordered 1');
    },
    '<ul part="ul">\n<li part="li ul-li">Item 1</li>\n<ul part="ul">\n<li part="li ul-li">Nested 1</li>\n</ul>\n<li part="li ul-li">Item 2</li>\n</ul>\n<ol part="ol">\n<li part="li ol-li">Ordered 1</li>\n</ol>'
  );

  test(
    'Should parse fenced code blocks starting on line 0 and escape HTML/custom elements',
    () => {
      const el = document.createElement('a-markdown');
      el.render('```html\n<my-element></my-element>\n```');
      const noLiveTag = el.shadowRoot.querySelector('my-element') === null;
      const pre = el.shadowRoot.querySelector('pre');
      const result = noLiveTag && pre?.classList.contains('lang-html') && pre?.textContent.trim() === '<my-element></my-element>';
      el.remove();
      return result;
    },
    true
  );

  test(
    'Should support tilde, extended, and nested code fences without leaking HTML tags',
    () => {
      const el = document.createElement('a-markdown');
      const nested = el.parse('````markdown\n```html\n<my-element></my-element>\n```\n````');
      const tilde = el.parse('~~~html\n<my-element></my-element>\n~~~');
      const meta = el.parse('```html title="demo"\n<my-element></my-element>\n```');
      return (
        nested.includes('&lt;my-element&gt;&lt;/my-element&gt;') &&
        !nested.includes('<my-element>') &&
        tilde.includes('&lt;my-element&gt;&lt;/my-element&gt;') &&
        meta.includes('&lt;my-element&gt;&lt;/my-element&gt;')
      );
    },
    true
  );

  test(
    'Should escape HTML and custom elements inside blockquote inline code and code blocks',
    () => {
      const el = document.createElement('a-markdown');
      const inlineBq = el.parse('> `<my-element></my-element>`');
      const blockBq = el.parse('> ```html\n> <my-element></my-element>\n> ```');
      return (
        inlineBq === '<blockquote part="blockquote"><code part="code">&lt;my-element&gt;&lt;/my-element&gt;</code></blockquote>' &&
        blockBq === '<blockquote part="blockquote"><pre class="lang-html" part="pre lang-html">\n&lt;my-element&gt;&lt;/my-element&gt;\n</pre></blockquote>'
      );
    },
    true
  );
});

group('Inline Elements, Escaping & Sanitization', () => {
  test(
    'Should parse bold (** and __)',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('**bold1** __bold2__');
    },
    '<p><strong part="strong">bold1</strong> <strong part="strong">bold2</strong></p>'
  );

  test(
    'Should parse italic (* and _)',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('*italic1* and _italic2_');
    },
    '<p><em part="em">italic1</em> and <em part="em">italic2</em></p>'
  );

  test(
    'Should parse inline code (single, multi-backtick, and multi-line) and escape HTML/custom elements',
    () => {
      const el = document.createElement('a-markdown');
      const single = el.parse('Use `<my-element>` here');
      const multiTick = el.parse('Use ``<my-element>`` here');
      const multiLine = el.parse('Here is `multi\n<my-element></my-element>\nline`');
      return (
        single === '<p>Use <code part="code">&lt;my-element&gt;</code> here</p>' &&
        multiTick === '<p>Use <code part="code">&lt;my-element&gt;</code> here</p>' &&
        multiLine === '<p>Here is <code part="code">multi\n&lt;my-element&gt;&lt;/my-element&gt;\nline</code></p>'
      );
    },
    true
  );

  test(
    'Should escape backslash-escaped HTML tags in prose',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('Literal \\<my-element\\> tag');
    },
    '<p>Literal &lt;my-element&gt; tag</p>'
  );

  test(
    'Should parse links (including URLs with balanced parentheses) and images, and ignore them inside inline code',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('[Wiki](https://en.wikipedia.org/wiki/Markdown_(markup)) ![Alt](pic.png)\n`[NotALink](https://example.com)`');
    },
    '<p><a href="https://en.wikipedia.org/wiki/Markdown_(markup)" part="link" target="_blank">Wiki</a> <img src="pic.png" alt="Alt" part="img"></p>\n<p><code part="code">[NotALink](https://example.com)</code></p>'
  );

  test(
    'Should sanitize unsafe URLs in links and images',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('[XSS](javascript:alert(1)) ![Bad](data:text/html,<script>)');
    },
    '<p><a href="#" part="link" target="_blank">XSS</a> <img src="#" alt="Bad" part="img"></p>'
  );

  test(
    'Should parse unchecked and checked checkboxes',
    async () => {
      const el = createMarkdownElement('\n- [ ] Todo\n- [x] Done');
      await when(() => el.shadowRoot.querySelectorAll('input[type="checkbox"]').length === 2);
      const boxes = el.shadowRoot.querySelectorAll('input[type="checkbox"]');
      const result =
        boxes[0].disabled === true &&
        boxes[0].checked === false &&
        boxes[1].disabled === true &&
        boxes[1].checked === true &&
        boxes[1].getAttribute('part').includes('checked');
      el.remove();
      return result;
    },
    true
  );
});

group('Tables', () => {
  test(
    'Should parse a basic Markdown table with part attributes',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('| A | B |\n|---|---|\n| 1 | 2 |');
    },
    '<table part="table">\n<thead part="thead">\n<tr part="tr">\n<th part="th">A</th>\n<th part="th">B</th>\n</tr>\n</thead>\n<tbody part="tbody">\n<tr part="tr">\n<td part="td">1</td>\n<td part="td">2</td>\n</tr>\n</tbody>\n</table>'
  );

  test(
    'Should parse tables without outer pipes and apply column alignment',
    () => {
      const el = document.createElement('a-markdown');
      el.render('Left | Center | Right\n:--- | :---: | ---:\n1 | 2 | 3');
      const ths = el.shadowRoot.querySelectorAll('th');
      const tds = el.shadowRoot.querySelectorAll('td');
      const result =
        ths.length === 3 &&
        ths[0].style.textAlign === 'left' &&
        ths[1].style.textAlign === 'center' &&
        ths[2].style.textAlign === 'right' &&
        tds[0].style.textAlign === 'left' &&
        tds[1].style.textAlign === 'center' &&
        tds[2].style.textAlign === 'right';
      el.remove();
      return result;
    },
    true
  );

  test(
    'Should handle escaped pipes, pipes inside inline code, and escaped tags in table cells',
    () => {
      const el = document.createElement('a-markdown');
      el.render('| Expr | Tag |\n| --- | --- |\n| `a | b` | `<my-element>` |\n| x \\| y | **bold** |');
      const rows = el.shadowRoot.querySelectorAll('tbody tr');
      const noLiveTag = el.shadowRoot.querySelector('my-element') === null;
      const result =
        noLiveTag &&
        rows.length === 2 &&
        rows[0].children[0].innerHTML === '<code part="code">a | b</code>' &&
        rows[0].children[1].innerHTML === '<code part="code">&lt;my-element&gt;</code>' &&
        rows[1].children[0].textContent === 'x | y' &&
        rows[1].children[1].innerHTML === '<strong part="strong">bold</strong>';
      el.remove();
      return result;
    },
    true
  );

  test(
    'Should not parse lines with pipes as a table when no valid separator row follows',
    () => {
      const el = document.createElement('a-markdown');
      return el.parse('foo | bar\nbaz | qux');
    },
    '<p>foo | bar</p>\n<p>baz | qux</p>'
  );
});

group('Syntax Highlighting & Palettes', () => {
  test(
    'Should toggle highlight property and attribute',
    () => {
      const el = createMarkdownElement('\n```js\nconst a = 1;\n```');
      const defaultState = el.highlight === false;
      el.highlight = true;
      const enabledState = el.hasAttribute('highlight') && el.highlight === true;
      el.highlight = false;
      const disabledState = !el.hasAttribute('highlight') && el.highlight === false;
      el.remove();
      return defaultState && enabledState && disabledState;
    },
    true
  );

  test(
    'Should apply and remove CSS highlights when highlight attribute is toggled',
    async () => {
      const beforeSize = CSS.highlights.size;
      const el = createMarkdownElement('\n```js\nconst a = "hello";\n```');
      await when(() => el.shadowRoot.querySelector('pre'));

      el.setAttribute('highlight', '');
      await when(() => el.shadowRoot.adoptedStyleSheets.length > 1 && CSS.highlights.size > beforeSize);
      const applied = el.shadowRoot.adoptedStyleSheets.length > 1 && CSS.highlights.size > beforeSize;

      el.removeAttribute('highlight');
      await when(() => el.shadowRoot.adoptedStyleSheets.length === 1 && CSS.highlights.size === beforeSize);
      const removed = el.shadowRoot.adoptedStyleSheets.length === 1 && CSS.highlights.size === beforeSize;

      el.remove();
      return applied && removed;
    },
    true
  );

  test(
    'Should apply custom palette from attribute string and Map property',
    async () => {
      const el = document.createElement('a-markdown');
      el.setAttribute('highlight', '');
      el.setAttribute('palette', 'keyword: red, string: green');
      el.innerHTML = '\n```js\nconst a = "hello";\n```';
      document.body.append(el);

      const hasColor = (color) =>
        [...el.shadowRoot.adoptedStyleSheets].some(sheet =>
          [...sheet.cssRules].some(rule => rule.cssText.includes(color))
        );

      await when(() => hasColor('red'));
      const stringPaletteApplied = hasColor('red');

      el.palette = new Map([['keyword', 'blue']]);
      await when(() => hasColor('blue'));
      const mapPaletteApplied = hasColor('blue');

      el.remove();
      return stringPaletteApplied && mapPaletteApplied;
    },
    true
  );
});

run();
