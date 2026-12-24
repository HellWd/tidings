const { Parser } = require('htmlparser2');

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

// Lists the attributes of every <link rel href>. Icons are looked up in the main
// process on a timer, so this must not bring in jsdom or build whole home pages.
function htmlLinks(html = '') {
  const links = [];
  const parser = new Parser({
    onopentag: (name, attributes) => {
      if (name === 'link' && 'rel' in attributes && 'href' in attributes) links.push(attributes);
    }
  });
  parser.end(String(html));
  return links;
}

module.exports = { parseHtmlDocument, htmlLinks };
