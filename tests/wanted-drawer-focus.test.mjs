import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('index.html','utf8');
const start=source.indexOf('// Treat the slide-out Wanted Board as a keyboard-modal drawer');
const end=source.indexOf('document.getElementById("postWanted").addEventListener',start);
assert.ok(start>0 && end>start,'Expected actual recovered Wanted Board code');
const realCode=source.slice(start,end);

function fixture(){
 const listeners={},attributes={};
 let loadCalls=0,modal=false,doc;
 const make=(id,focusable=true)=>{
  const classes=new Set();const el={
   id,isConnected:true,visible:true,hidden:false,disabled:false,
   focus(){doc.activeElement=this},
   getClientRects(){return this.visible?[{}]:[]},
   closest(selector){return selector==='[hidden]'&&this.hidden?this:null},
   classList:{contains(cls){return classes.has(cls)},toggle(cls,on){
    if(on)classes.add(cls);else classes.delete(cls)
   }},
   setAttribute(name,value){attributes[id+':'+name]=value},
   addEventListener(name,cb){listeners[id+':'+name]=cb}
  };
  return el;
 };
 const els=Object.fromEntries(['wantedSection','wantedNav','wantedBackdrop','homeWantedBoard','closeWanted','menuWanted','postWanted','lastWantedControl'].map(id=>[id,make(id)]));
 const panel=els.wantedSection;
 panel.querySelectorAll=()=>[els.closeWanted,els.postWanted,els.lastWantedControl].filter(el=>!el.disabled);
 panel.contains=el=>panel.querySelectorAll().includes(el);
 doc={
  activeElement:els.homeWantedBoard,
  body:{classList:{toggle(){}}},
  getElementById(id){return els[id]},
  addEventListener(name,cb){listeners['document:'+name]=cb},
  querySelector(selector){assert.equal(selector,'.modal.open');return modal?{}:null}
 };
 const context=vm.createContext({document:doc,wantedView:'mine',loadWanted(){loadCalls++}});
 vm.runInContext(realCode,context);
 function key(key,shiftKey=false){
  const e={key,shiftKey,prevented:false,preventDefault(){this.prevented=true}};
  listeners['document:keydown'](e);return e;
 }
 return {els,doc,context,listeners,attributes,key,loadCalls:()=>loadCalls,modal:v=>modal=v,
  open:()=>vm.runInContext('toggleWanted(true)',context),
  close:()=>vm.runInContext('toggleWanted(false)',context),
  isOpen:()=>panel.classList.contains('is-open')
 };
}

test('real page declares modal drawer semantics and retains one Wanted Board',()=>{
 assert.match(source,/<aside id="wantedSection"[^>]+role="dialog"[^>]+aria-modal="true"/);
 assert.equal((source.match(/id="wantedSection"/g)||[]).length,1);
});

test('opening from home places focus on Close and updates panel expanded state',()=>{
 const h=fixture();h.open();
 assert.equal(h.isOpen(),true);
 assert.equal(h.doc.activeElement,h.els.closeWanted);
 assert.equal(h.attributes['wantedSection:aria-hidden'],'false');
 assert.equal(h.attributes['homeWantedBoard:aria-expanded'],'true');
 assert.equal(h.loadCalls(),1);
});

test('Escape closes drawer, restores original visible button and marks hidden',()=>{
 const h=fixture();h.open();
 const event=h.key('Escape');
 assert.equal(event.prevented,true);
 assert.equal(h.isOpen(),false);
 assert.equal(h.doc.activeElement,h.els.homeWantedBoard);
 assert.equal(h.attributes['wantedSection:aria-hidden'],'true');
 assert.equal(h.attributes['wantedNav:aria-expanded'],'false');
});

test('Tab wraps from last to first; Shift+Tab wraps from first to last',()=>{
 const h=fixture();h.open();
 h.doc.activeElement=h.els.lastWantedControl;
 const forward=h.key('Tab');
 assert.equal(forward.prevented,true);
 assert.equal(h.doc.activeElement,h.els.closeWanted);
 const backward=h.key('Tab',true);
 assert.equal(backward.prevented,true);
 assert.equal(h.doc.activeElement,h.els.lastWantedControl);
});

test('Tab from outside the drawer returns to first available drawer control',()=>{
 const h=fixture();h.open();h.doc.activeElement=h.els.homeWantedBoard;
 const event=h.key('Tab');
 assert.equal(event.prevented,true);
 assert.equal(h.doc.activeElement,h.els.closeWanted);
});

test('higher-priority sign-in modal is allowed to manage focus and Escape',()=>{
 const h=fixture();h.open();h.modal(true);
 h.doc.activeElement=h.els.menuWanted;
 const tab=h.key('Tab'),escape=h.key('Escape');
 assert.equal(tab.prevented,false);
 assert.equal(escape.prevented,false);
 assert.equal(h.isOpen(),true);
 assert.equal(h.doc.activeElement,h.els.menuWanted);
});

test('closing from hidden menu trigger uses available home button fallback',()=>{
 const h=fixture();
 h.doc.activeElement=h.els.menuWanted;
 h.open();
 h.els.menuWanted.visible=false;
 h.close();
 assert.equal(h.doc.activeElement,h.els.homeWantedBoard);
});

test('closed drawer leaves unrelated Escape and Tab behavior untouched',()=>{
 const h=fixture();
 assert.equal(h.key('Escape').prevented,false);
 assert.equal(h.key('Tab').prevented,false);
 assert.equal(h.isOpen(),false);
});
