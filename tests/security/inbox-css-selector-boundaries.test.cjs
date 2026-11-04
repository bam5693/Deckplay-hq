'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const index=fs.readFileSync('index.html','utf8');
test('Inbox composer length and send status CSS have actual selector boundaries',()=>{
 assert.ok(!index.includes('\\n#inboxPage'),'Escaped literal newline breaks subsequent CSS selectors');
 for(const selector of [
  '#inboxPage .chat-length-hint{',
  '#inboxPage .chat-length-hint[hidden]{',
  '#inboxPage .chat-send-status{',
  '#inboxPage .chat-send-status:empty{'
 ])assert.ok(index.includes(selector),'Missing selector '+selector);
 const details=index.slice(index.indexOf('#inboxPage .chat-length-hint{'),index.indexOf('#inboxPage .sr-only{'));
 assert.match(details,/\}\n#inboxPage \.chat-length-hint\[hidden\]/);
 assert.match(details,/\}\n#inboxPage \.chat-send-status\{/);
});
