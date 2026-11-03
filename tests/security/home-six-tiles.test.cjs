const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const gridMatch = html.match(/<div class="categories photo-categories elegant-tiles">([\s\S]*?)<\/div>/);
assert.ok(gridMatch, 'the homepage category grid exists');
const grid = gridMatch[1];
const buttons = [...grid.matchAll(/<button\b[^>]*>/g)].map(match => match[0]);
const names = buttons.map(button => button.match(/data-cat="([^"]+)"/)?.[1] || button.match(/id="(homeWantedBoard)"/)?.[1]);

test('six clear destinations appear in the intended collector-first order', () => {
  assert.deepEqual(names, ['Trading Cards', 'Collectibles', 'Video Games', 'Consoles & Controllers', 'homeWantedBoard', 'All']);
  assert.equal((grid.match(/<svg class="tile-line-art"/g) || []).length, 6);
  assert.match(grid, /Wanted Board/);
  assert.match(grid, /All marketplace/);
});

test('Wanted Board is a separate accessible action, not a fake marketplace category', () => {
  const wanted = buttons[4];
  assert.match(wanted, /type="button"/);
  assert.match(wanted, /aria-label="Open community wanted board"/);
  assert.match(wanted, /aria-controls="wantedSection"/);
  assert.match(wanted, /aria-expanded="false"/);
  assert.doesNotMatch(wanted, /data-cat=/);
  assert.match(html, /id="wantedSection"[^>]*aria-label="Community wanted board"/);
});

test('mobile tiles are two columns and the marketplace tile is not full width', () => {
  assert.match(html, /\.photo-categories\.elegant-tiles\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important\}/);
  assert.match(html, /@media\(max-width:650px\)\{\s*\.photo-categories\.elegant-tiles\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important\}/);
  assert.match(html, /\.elegant-tile-5\{grid-column:auto!important/);
  assert.doesNotMatch(html, /grid-column:1\/-1!important/);
});

test('five existing marketplace filter buttons and categories remain intact', () => {
  assert.equal(buttons.filter(button => /data-cat=/.test(button)).length, 5);
  assert.match(html, /document\.querySelectorAll\("\[data-cat\]"\)\.forEach\(button=>button\.addEventListener\("click"/);
});

test('the new home tile opens and closes the existing wanted drawer', () => {
  const handler = html.match(/^function toggleWanted\(open\)\{.*\}$/m)?.[0];
  const hookup = html.match(/^document\.getElementById\("homeWantedBoard"\)\.addEventListener\("click",.*\);$/m)?.[0];
  assert.ok(handler && hookup, 'wanted drawer controller and home hookup exist');
  const attributes = {};
  const classes = {};
  const events = {};
  let loads = 0;
  const element = id => ({
    hidden: true,
    setAttribute(name, value) { attributes[id + ':' + name] = value; },
    classList: { toggle(name, value) { classes[id + ':' + name] = value; } },
    addEventListener(name, callback) { events[id + ':' + name] = callback; }
  });
  const ids = ['wantedSection', 'wantedNav', 'wantedBackdrop', 'homeWantedBoard'];
  const elements = Object.fromEntries(ids.map(id => [id, element(id)]));
  const context = {
    document: {
      getElementById: id => elements[id],
      body: { classList: { toggle(name, value) { classes['body:' + name] = value; } } }
    },
    loadWanted() { loads++; }
  };
  vm.createContext(context);
  vm.runInContext(handler + '\n' + hookup + '\nthis.closeWantedForTest = () => toggleWanted(false);', context);
  events['homeWantedBoard:click']();
  assert.equal(classes['wantedSection:is-open'], true);
  assert.equal(classes['body:wanted-open'], true);
  assert.equal(attributes['homeWantedBoard:aria-expanded'], 'true');
  assert.equal(attributes['wantedNav:aria-expanded'], 'true');
  assert.equal(elements.wantedBackdrop.hidden, false);
  assert.equal(loads, 1);
  context.closeWantedForTest();
  assert.equal(classes['wantedSection:is-open'], false);
  assert.equal(attributes['homeWantedBoard:aria-expanded'], 'false');
  assert.equal(elements.wantedBackdrop.hidden, true);
});
