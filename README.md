# a-markdown

A custom HTML element that fetches, converts, and displays Markdown content as HTML.

Demo: [https://holmesbryant.github.io/a-markdown/](https://holmesbryant.github.io/a-markdown/)

## Features

* No dependencies.

* **Flexible Content Sources**: Renders Markdown from inline content within the `<a-markdown>` tags or from a `.md` file specified in the `file` attribute.

* **Code Highlighting:** Can highlight the code in code blocks by using the `highlight` attribute. See the section on Code Highlighting.

* **Supports:** headers, bold, italic, lists (ul, ol), inline code, code blocks, links, images, blockquotes, horizontal rules, tables and checkboxes.

## Installation

Include the script in your HTML file. Make sure to include `type="module"`.

```html
<script type="module" src="a-markdown.min.js"></script>
```
## Basic Usage

### Inline Markdown

To render inline Markdown, place it directly inside the `<a-markdown>` tags.

```html
<a-markdown>
  # Hello, World!
</a-markdown>
```

If your Markdown contains HTML you don't want the browser to process/execute, wrap it inside a `<textarea>`.

```html
<a-markdown>
  <textarea>
    <custom-element>...</custom-element>
    <script>alert("I'm Evil!")</script>
  </textarea>
</a-markdown>
```

### From a File

To render a Markdown file, use the file attribute.

```html
<a-markdown file="path/to/document.md"></a-markdown>
```

## Attributes and Properties

All attributes can also be set as properties in JavaScript. For boolean attributes, the presence of the attribute sets it to true.

- **file** ( *string* )
  - Default: `undefined`
  - The path to the Markdown (.md) file you want to render.

- **highlight** ( *boolean* )
  - Default: `false`
  - When this attribute is present, the component performs syntax highlighting on all code blocks. See the section on Syntax Highlighting.

- **override** ( *boolean* )
  - Default: `false`
  - When present alongside `highlight`, forces `Highlighter` to load external `syntax.[language_name].js` files instead of using the bundled syntax definitions (`html`, `css`, `javascript`/`js`, `php`, `python`).

- **palette** ( *string|map* )
  - Default: "default"
  - Used for customizing the colors used for highlighting code blocks.
  - See the section on **Custom Color Palettes**

## Supported Markdown Features

### Headers (h1 - h6)

**Markdown:**
```
# Title
## Subtitle
```

**HTML Result:**

```html
<h1>Title</h1>
<h2>Subtitle</h2>
```

---

### Bold Text

**Markdown:** `` **Strong Text** or __Strong Text__ ``

**HTML Result:**

```html
<strong>Strong Text</strong>
```

---

### Italic Text

**Markdown:** `` *Emphasized Text* or _Emphasized Text_ ``

**HTML Result:**

```html
<em>Emphasized Text</em>
```

---

### Blockquotes

**Markdown:**

```
> I'm a blockquote

> I am a
> multiline blockquote
```

**HTML Result:**

```html
<blockquote part="blockquote">I'm a blockquote</blockquote>

<blockquote part="blockquote">I am a
multiline blockquote</blockquote>
```

---

### Inline Code

**Markdown:** `` `code snippet` ``

**HTML Result:**

```html
<code>code snippet</code>
```

---

### Code Blocks

Supports three or more backticks (`` ``` ``) or tildes (`~~~`), with an optional language keyword or custom syntax file path.

**Markdown:**

> &grave;&grave;&grave;js
> A block of code
> &grave;&grave;&grave;

**HTML Result:**

```html
<pre part="pre"><code class="lang-js" part="pre code lang-js">
A block of code
</code></pre>
```

---

### Unordered Lists

**Markdown:**
`- List Item`
`* List Item`
`+ List Item`

**HTML Result:**

```html
<ul>
  <li>List Item</li>
</ul>
```

---

### Ordered Lists

**Markdown:** `1. Ordered List Item`

**HTML Result:**

```html
<ol>
  <li>Ordered List Item</li>
</ol>
```

---

### Links

**Markdown:** `[A Link](http://foo.com)`

**HTML Result:**
```html
<a href="http://foo.com" target="_blank">A Link</a>
```

---

### Images

**Markdown:** `![Alt Text](extra/pic.png)`

**HTML Result**:

```html
<img src="extra/pic.png" alt="Alt Text">
```

---

### Checkboxes

Checkboxes are rendered as disabled HTML inputs for visual representation only.

**Markdown:**

```
- [ ] Pending Task
- [x] Completed Task
```

**HTML Result:**

```html
<input disabled type="checkbox">
<input disabled checked type="checkbox">
```

---

## Tables

`<a-markdown>` supports GitHub Flavored Markdown (GFM) tables, including optional outer pipes, column alignment (`:---`, `:---:`, `---:`), escaped pipes (`\|`), and inline formatting or inline code containing pipes (`a | b`):

```markdown
| Feature  | Alignment | Example      |
| :------- | :-------: | -----------: |
| Code     | Center    | `a | b`      |
| Escaped  | Right     | x \| y       |
```

---

## Styling with CSS

A-Markdown instances can be styled using CSS stylesheets. There is a sample (`a-markdown.css`) stylesheet in the `dist` folder to get you started. Even if you don't want to customize the styling, simply including `a-markdown.css` in your project will make the result look better.

You can also customize colors, indentation, and tab sizing via CSS custom properties on `a-markdown` (e.g., `--code-background`, `--text-color`, `--table-border`, `--blockquote-indent`, `--blockquote-pad`, `--code-pad`, `--list-indent`, and `--tab-size`).

### Styling Tables

Tables expose CSS Shadow Parts for external styling:

- `a-markdown::part(table)`
- `a-markdown::part(thead)`
- `a-markdown::part(tbody)`
- `a-markdown::part(tr)`
- `a-markdown::part(th)`
- `a-markdown::part(td)`

### Hiding parts

You can prevent `a-markdown` from rendering parts of the Markdown by enclosing the block in a `<nav>` element with a `part` attribute. Then in CSS, target the `part`.

**Note:** Theoretically you could use any HTML element. Popular Markdown sanitizers, like GitHub's README sanitizer, strip `<nav>` elements and `part` attributes when they render the markdown. This means the content inside your block will render normally when not being processed by `<a-markdown>`.

For example, if you have a README.md file with a table of contents in a GitHub repo and you also want to display the README (using `<a-markdown>`) in a demo page and do not want to include the table of contents for whatever reason:

The Markdown:

```html
# My Awesome App

<nav part="toc">

  ## Table of Contents

  ....

</nav>
```

The CSS:
```css
a-markdown::part(toc) { display: none }
```

## HTML & Custom Element Escaping

HTML and custom element tags inside code contexts are automatically escaped so they render literally instead of being parsed as live DOM elements:

- **Fenced code blocks** (` ``` ` or `~~~`, including nested fences of different lengths and code blocks inside blockquotes)
- **Inline code** (single backticks, multi-backtick spans like `` ``<my-element>`` ``, and multi-line inline code within a paragraph)
- **Table cells** containing inline code
- **Backslash-escaped tags** in prose (`\<my-element\>`)
- **Link & image URLs** containing balanced parentheses (e.g., Wikipedia links)

> **Note:** When embedding Markdown directly inside `<a-markdown>` in an HTML document, the browser's HTML parser processes raw tags in the light DOM before `<a-markdown>` initializes. For Markdown containing raw HTML or custom element examples (such as `<script>` or `<custom-element>`), wrap the content in a `<textarea>` child element or load it via the `file` attribute.

```html
<a-markdown>
  <textarea>
    <script>alert('foo!')</script>
  </textarea>
</a-markdown>

<a-markdown file="my-file.md"></a-markdown>
```

## Syntax Highlighting

If you have code blocks in your Markdown and you want syntax highlighting, add the `highlight` attribute. `<a-markdown highlight>...</a-markdown>`

**Note:** A-Markdown looks for code blocks defined with three or more backticks (`` ``` ``) or tildes (`~~~`) followed by a language keyword or a path to a custom syntax definition file.

The module bundles a default color palette and built-in syntax definitions for `html`, `css`, `javascript` (`js`), `php`, and `python` (`py`) (case-insensitive). Other plain keywords fall back to the default highlighter unless you provide a custom syntax file path (see **Custom Syntax Definitions**).

### Using the default color palette

```html
<a-markdown highlight>
  &grave;``html
    <div>some html</div>
  &grave;``
</a-markdown>
```

### Highlighting JavaScript

```html
<a-markdown highlight>
  &grave;&grave;&grave;js
    function foo() { return 'foo'; }
  &grave;&grave;&grave;
</a-markdown>
```

### Custom Color Palettes

You can customize the colors used for highlighting by passing a palette. This can be done via the `palette` attribute or property.

Default Token Types: argument, comment, function, keyword, number, operator, property, string, variable, tag.

Unless your syntax definition file adds new key words, you can just use the default keys. You do not have to include every key, the properties/values are merged into the default scheme, so any keys you omit will take the default color.

Examples:

```javascript
customElements.whenDefined( 'a-markdown' )
.then (() => {
  const instance = document.querySelector( 'a-markdown' );
  const colors = new Map();
  colors.set( "argument", "orange" );
  colors.set( "comment", "gray" );
  colors.set( "function", "dodgerblue" );
  colors.set( "keyword", "purple" );
  colors.set( "number", "darksalmon" );
  colors.set( "operator", "darkred" );
  colors.set( "property", "orchid" );
  colors.set( "string", "darkgreen" );
  colors.set( "tag", "olive" );
  colors.set( "variable", "darkkhaki" );
  // assign Map to palette
  instance.palette = colors;
});
```

Using a JSON file

```html
  <!-- custom-palette.json -->
  [
    ["argument", "lime"],
    ["comment", "gray"],
    ["function", "tan"],
    ["keyword", "darksalmon"],
    ["number", "tomato"],
    ["operator", "firebrick"],
    ["property", "gold"],
    ["string", "darkkhaki"],
    ["tag", "slategray"],
    ["variable", "orange"]
  ]

  <!-- index.html -->
  <a-markdown highlight palette="custom-palette.json">
  </a-markdown>
```

Defining colors directly in the palette attribute

```html
<a-markdown highlight palette="keyword:pink, tag:lime">
</a-markdown>
```

### Custom Syntax Definitions

To support a new language, create a syntax definition file (e.g., syntax.custom.js). A syntax definition file is a file which contains regular expressions, functions and/or arrays of keywords which tell the highlighter what to highlight.

The naming scheme for this file is "syntax.[language_name].js", so if you want to create a syntax file for Groovy, the file name would be "syntax.groovy.js".

This file must reside in the same directory as the a-markdown script.

By default, bundled languages (`html`, `css`, `javascript`/`js`, `php`, and `python`) use their built-in definitions without fetching external files. To override one or more bundled definitions with your own `syntax.[language_name].js` file(s), add the `override` attribute:

```html
<a-markdown highlight override>
  &grave;&grave;&grave;html
    <div>Uses ./syntax.html.js instead of the bundled HTML definition</div>
  &grave;&grave;&grave;
</a-markdown>
```

A syntax file must use `export default {...}` to export an object where keys are token names and values are Regular Expressions (with global flag), Arrays of keywords, or Functions.

Refer to `syntax.custom.js` in the `dist` folder to help you get started writing your own syntax definition file.

> &lt;a-markdown highlight>
>  &grave;``custom
>    println "Hello, World!"
>  &grave;``
> &lt;/a-markdown>

A syntax definition file consists of a single exported object containing several properties. You must define this object as the default export.

```javascript
// syntax.example.js
  export default {
    argument: ... ,
    comment: ... ,
    function ... ,
    keyword: ... ,
    number: ... ,
    operator: ...,
    string: ...,
    tag: ...,
    variable: ...
  };
```

Each property corresponds to a CSS Custom Highlight API css rule.

The property names are the same as those described in **Custom Color Palettes**.

If you add a new property name, you must add a new color palette entry which includes the new property name and a color.

```javascript
//syntax.example.js
export default {
  ...
  newProperty: ...
}
```

```html
<a-markdown highlight palette="newProperty:lemonChiffon">
</a-markdown>
```

#### Definition Types

The value for each property can be an Array, Function, RegExp or null.

**Arrays** are useful for defining things like keywords.

```javascript
export default {
  keyword: ['some', 'key', 'words'],
  ...
}
```

**Regular Expressions** are useful for simple matches that do not require extra processing or capture groups.

The RegExp **must** include the "g" flag. Do not put quotes around the expression.

```javascript
  export default {
    number: /\b\d+\b/g,
    ...
  }
```

**Functions** are useful for more complex processing.
Each function takes two arguments (string, node) and must return a flat array of Range objects.

- `string` is the actual content of the code block. It includes spaces, tabs, line breaks etc.

- `node` is the `Text` node inside the code block.
  - Use `node` when invoking `range.setStart(node, index)` and `range.setEnd(node, index)` (since `node` is a `Text` node, `index` is a character offset within `string`).

```javascript
export default {
  tag: function ( string, node ) {
    let match, range;
    const ranges = [];
    const regex = /<\/?[^>]+>/g;
    while( match = regex.exec( string ) ) {
      range = new Range();
      range.setStart( node, match.index );
      range.setEnd( node, match.index + match[0].length );
      ranges.push( range );
    }

    // return flat array of Range objects
    return ranges;
  },
  ...
}
```

**Null** is used when you want to include a property, but don't really have a use for it at the moment.

```javascript
export default {
  keyword: null,
  ...
}
```

**It is important to note that the effect of each following item supercedes the effect of the previous one.**

In the following example, the "tag" definition will match everything between and including angle brackets (including strings), but since the "string" definition follows it, any strings within the angle brackets will be colored according to the string color, not the tag color.

```javascript
// example
export default {
  tag: /<[^>]+>/g,
  string: /['"].*['"]/g,
  ...
}
```

Under the hood, the component takes the ranges from a supplied Function, or creates ranges from a supplied RegExp or Array, and passes those ranges to [an instance of Highlight](https://developer.mozilla.org/en-US/docs/Web/API/Highlight).

The Highlight instance is then passed to the global [CSS:highlights static property](https://developer.mozilla.org/en-US/docs/Web/API/CSS/highlights_static).


# Change Log

- v2.1
  - Standardized indentation/tab variables (`--tab-size`, `--blockquote-indent`, `--blockquote-pad`, `--code-pad`, `--list-indent`, `--table-border`), and fixed mixed nested list indentation (`ol ul` / `ul ol`).
  - Added GFM Markdown table support with column alignment, escaped pipes (`\|`), pipes inside inline code, and `::part(table|thead|tbody|tr|th|td)` selectors.
  - Prevented unintended HTML/custom-element tag parsing in line-0 code blocks, tilde/extended/nested code fences, multi-backtick and multi-line inline code, blockquotes, and `\<tag\>` prose escapes.
  - Added support for balanced parentheses in link and image URLs.
  - Fixed `#noescape` persistence after `<textarea>` initialization, added `textarea.value` fallback, and fixed `#abortController` cleanup in `disconnectedCallback()`.
  - Updated `Highlighter` to match bundled languages case-insensitively without network lookups, preserved hyphenated custom language names, and added the `override` attribute/property to override bundled syntax definitions with external `syntax.[language_name].js` files.

- v2
  - Complete rewrite
  - Removed dependence on Showdown and DOMPurify.
  - It now works offline.
  - Added optional syntax highlighting for code blocks.
  - removed 'src' attribute.

- v1.1:

  - added 'src' attribute as an alias of 'file';
  - improved asset loading (dynamic Showdown/DOMPurify imports with CDN fallback).
  - imporved sanitizer handling.
  - centralized options management.
  - improved file/src attribute handling.
  - improved dedent logic.
  - added debounced rendering and a readiness flag.

- v1.0 wooHoo!
