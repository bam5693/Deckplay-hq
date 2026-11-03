const base=require('./playwright.local.config.js');
const expected='http://127.0.0.1:8765/';
if(process.env.DECKPLAY_QA_BASE_URL!==expected)throw Error('Guest QA only permits explicit '+expected+'; never target real or deployed accounts');
module.exports={...base,testMatch:['v1-public-customer-audit.spec.js'],workers:1,reporter:'list',use:{...base.use,screenshot:'off',trace:'off',video:'off'}};
