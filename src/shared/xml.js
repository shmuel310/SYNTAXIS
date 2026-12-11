/**
 * Cross-environment XML parser (Browser DOMParser / Node @xmldom/xmldom).
 * Pure utility — never touches document or window directly when DOMParser is global.
 */

let nodeDOMParser = null;

export async function initNodeXml() {
  if (typeof globalThis.DOMParser === 'undefined' && !nodeDOMParser) {
    const mod = await import('@xmldom/xmldom');
    nodeDOMParser = mod.DOMParser;
  }
}

export function setDOMParser(ParserCtor) {
  nodeDOMParser = ParserCtor;
}

export function parseXml(xmlText) {
  const Parser = typeof globalThis.DOMParser !== 'undefined' ? globalThis.DOMParser : nodeDOMParser;
  if (!Parser) {
    throw new Error('DOMParser is not available. Call await initNodeXml() in Node tests.');
  }
  return new Parser().parseFromString(xmlText, 'text/xml');
}
