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


function makeWantedViewHarness(ownerId = 'me') {
  const begin = html.indexOf('let wantedView="community"');
  const end = html.indexOf('function toggleWanted(open)', begin);
  assert.ok(begin >= 0 && end > begin, 'Wanted view logic is available');
  const source = html.slice(begin, end);
  const rows = [
    {id:'p1',user_id:'me',title:'My Luffy',details:'ST01',game:'one_piece',offer_type:'buy',budget:100},
    {id:'p2',user_id:'someone',title:'Other Charizard',details:'Pokémon',game:'pokemon',offer_type:'either',budget:60}
  ];
  const grid = {innerHTML:'',textContent:'',attrs:{},setAttribute(k,v){this.attrs[k]=v}};
  const calls = [];
  const tabs = ['community','mine'].map(view => ({
    dataset:{wantedView:view},attrs:{},
    addEventListener() {},
    setAttribute(k,v){this.attrs[k]=v}
  }));
  function query(table) {
    const filters = [];
    return {
      select(){return this},
      order(){return this},
      limit(){return this},
      eq(k,v){filters.push({k,v,op:'eq'});return this},
      neq(k,v){filters.push({k,v,op:'neq'});return this},
      in(k,v){filters.push({k,v,op:'in'});return this},
      then(resolve,reject) {
        calls.push({table,filters:[...filters]});
        let data = table==='wanted_posts'?rows:[{id:'me',username:'Me'},{id:'someone',username:'Someone'}];
        for(const f of filters)
          data=data.filter(row => f.op==='eq'?row[f.k]===f.v:f.op==='neq'?row[f.k]!==f.v:f.v.includes(row[f.k]));
        return Promise.resolve({data,error:null}).then(resolve,reject);
      }
    };
  }
  const context = {
    currentUser:ownerId?{id:ownerId}:null,
    document:{
      getElementById:id=>id==='wantedGrid'?grid:id==='wantedGame'?{options:[]}:null,
      querySelectorAll:selector=>selector==='[data-wanted-view]'?tabs:[]
    },
    supabaseClient:{from:query},
    blockedCollectorIds:new Set(),
    tcgNames:{one_piece:'One Piece',pokemon:'Pokémon'},
    escapeHtml:x=>String(x),
    exactWantedMatches:()=>[]
  };
  vm.createContext(context);
  vm.runInContext(source + '\nthis.loadWantedForTest=loadWanted;this.setWantedViewForTest=setWantedView;', context);
  return {context,grid,tabs,calls};
}

test('community wanted view shows other collectors and excludes own posts', async () => {
  const h = makeWantedViewHarness();
  await h.context.loadWantedForTest();
  assert.match(h.grid.innerHTML,/Other Charizard/);
  assert.doesNotMatch(h.grid.innerHTML,/My Luffy|data-delete-wanted/);
  assert.equal(h.grid.attrs['aria-label'],'Community wanted posts');
  assert.equal(h.tabs[0].attrs['aria-pressed'],'true');
  assert.ok(h.calls.some(c=>c.table==='wanted_posts'&&c.filters.some(f=>f.op==='neq'&&f.k==='user_id'&&f.v==='me')));
});

test('my wanted view shows only own posts with a Delete button', async () => {
  const h = makeWantedViewHarness();
  h.context.setWantedViewForTest('mine');
  await h.context.loadWantedForTest();
  assert.match(h.grid.innerHTML,/My Luffy/);
  assert.match(h.grid.innerHTML,/data-delete-wanted="p1"/);
  assert.doesNotMatch(h.grid.innerHTML,/Other Charizard/);
  assert.equal(h.grid.attrs['aria-label'],'My wanted posts');
  assert.equal(h.tabs[1].attrs['aria-pressed'],'true');
  assert.ok(h.calls.some(c=>c.table==='wanted_posts'&&c.filters.some(f=>f.op==='eq'&&f.k==='user_id'&&f.v==='me')));
});

test('signed-out My Wanted view prompts sign-in without showing account posts', async () => {
  const h = makeWantedViewHarness(null);
  h.context.setWantedViewForTest('mine');
  await h.context.loadWantedForTest();
  assert.match(h.grid.innerHTML,/Sign in to view and manage/);
  assert.match(h.grid.innerHTML,/data-wanted-signin/);
  assert.doesNotMatch(h.grid.innerHTML,/My Luffy|Other Charizard/);
});

test('wanted board tab controls are accessible and community is the default on open', () => {
  assert.match(html,/id="wantedCommunityTab"[^>]*data-wanted-view="community"[^>]*aria-pressed="true"/);
  assert.match(html,/id="wantedMineTab"[^>]*data-wanted-view="mine"[^>]*aria-pressed="false"/);
  assert.match(html,/if\(open\)\{wantedView="community";loadWanted\(\)\}/);
  assert.match(html,/\.wanted-view-tabs button\{[^}]*min-height:48px/);
});

test('posting a wanted item opens My Wanted and account switches reset to Community', () => {
  assert.match(html,/toast\("Wanted post published!"\);setWantedView\("mine"\)/);
  assert.match(html,/previousViewerId!==\(currentUser\?\.id\|\|null\)/);
  // Privacy and Wanted invalidation share one account boundary on merged staging.
  assert.match(html,/\+\+publicProfileVersion;[\s\S]{0,400}\+\+wantedLoadVersion;\s*wantedView="community"/);
  assert.match(html,/\+\+wantedLoadVersion;\s*wantedView="community"/);
});
