import { XMLParser, XMLValidator } from 'fast-xml-parser'

/** Parses an XML document, failing if it is not well-formed. */
export function parseXml(xml: string) {
  const valid = XMLValidator.validate(xml)
  if (valid !== true) {
    throw new Error(
      `Not well-formed XML: ${valid.err.msg} (line ${valid.err.line})`,
    )
  }
  return new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    // Always lists, so one entry reads the same as many.
    isArray: name => name === 'item' || name === 'url',
    parseTagValue: false,
  }).parse(xml)
}
