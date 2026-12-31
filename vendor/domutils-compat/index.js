// cheerio 1.2.0 requires domutils 3, whose advisories are fixed only in 4.1.0.
// domutils 4 works for cheerio except that it no longer exports isTag, which
// cheerio-select 2.1.0 and css-select 5 call. Remove this module, the domutils
// devDependency and the domutils override once cheerio and cheerio-select
// require domutils 4.1 or later.
export * from 'domutils-v4';
export { isTag } from 'domhandler';
