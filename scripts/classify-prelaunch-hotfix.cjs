// Conservative exception for tiny pre-launch homepage onboarding copy fixes.
// Everything outside the onboarding section must be byte-for-byte unchanged,
// except normalization of the already-existing Favorites script URL.
function sectionParts(html) {
 const start=html.indexOf('<section id="gettingStarted"');
 if(start<0 || html.indexOf('<section id="gettingStarted"',start+1)>=0)throw Error('Guide not uniquely found');
 const end=html.indexOf('</section>',start);
 if(end<0)throw Error('Guide section not closed');
 return {outside:html.slice(0,start)+'[[GETTING_STARTED]]'+html.slice(end+10),inside:html.slice(start,end+10)};
}
function isSimpleHomepageGuideFix(before,after,baseGates,nextGates) {
 try {
  const old=sectionParts(before),now=sectionParts(after);
  if(old.outside.replace('src="favorite-actions.js"','src="./favorite-actions.js"') !== now.outside.replace('src="favorite-actions.js"','src="./favorite-actions.js"'))return false;
  if(!/data-guide-action="browse"/.test(now.inside)||!/data-guide-action="sell"/.test(now.inside))return false;
  if(!/Checkout, payment, payouts, purchased shipping and shipping labels are disabled/.test(now.inside))return false;
  if(/<script\b|<iframe\b|\bon[a-z]+\s*=|javascript:/i.test(now.inside))return false;
  if(Math.abs(now.inside.length-old.inside.length)>6000)return false;
  const safe=g=>{const x=JSON.parse(g);delete x.approvedApplicationTree;delete x.hotfixApproval;return JSON.stringify(x)};
  if(safe(baseGates)!==safe(nextGates))return false;
  return true;
 }catch{return false;}
}
module.exports={isSimpleHomepageGuideFix};
