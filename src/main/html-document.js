let shared = null;

// Parses HTML into a document that runs nothing and loads nothing. Every
// document shares one jsdom window: creating a window for each article costs more
// than parsing it, and leaves megabytes behind for the garbage collector.
// jsdom takes 35 MB, so it is loaded only once something needs it.
// The document resolves relative links against `url`.
function parseHtmlDocument(html = '', url = 'about:blank') {
  if (!shared) {
    const { JSDOM } = require('jsdom');
    const dom = new JSDOM('');
    shared = { dom, parser: new dom.window.DOMParser() };
  }
  shared.dom.reconfigure({ url });
  return shared.parser.parseFromString(String(html), 'text/html');
}

module.exports = { parseHtmlDocument };
