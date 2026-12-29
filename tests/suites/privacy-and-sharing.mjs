// The privacy claims, and sharing the link. Runs with the security rules on.

export const options = { securityRules: true };

export default async ({ base, cmd, ev, g, ok, sleep }) => {



 await ev(`document.querySelectorAll('#home details.how').forEach(d=>d.open=true)`);
 ok('both sections on the home page',await g(`['Your data belongs to you','Share Amanah'].every(t=>[...document.querySelectorAll('#home h2')].some(x=>x.textContent.includes(t)&&x.offsetParent))`));
 ok('no cookies, as claimed',await g(`document.cookie===''`)&&(await cmd('Network.getCookies')).cookies.length===0);
 ok('third-party claim: only own files load',await g(`performance.getEntriesByType('resource').every(r=>new URL(r.name).origin===location.origin)&&[...document.querySelectorAll('script[src],link[href]:not([href^="data:"]),img,iframe')].length===2`));
 ok('locked-down claim: browser blocks sending out',await ev(`try{await fetch('http://127.0.0.1:9/');return false}catch(e){return /content security policy/i.test(e.message)||e instanceof TypeError}`)&&await ev(`return new Promise(r=>{document.addEventListener('securitypolicyviolation',e=>r(e.effectiveDirective==='connect-src'),{once:true});fetch('http://127.0.0.1:9/').catch(()=>{});setTimeout(()=>r(false),2000)})`));
 await ev(`[...document.querySelectorAll('#home h2')].find(x=>x.textContent.includes('belongs')).scrollIntoView({block:'center'})`);
 await ev(`S('#share-link').scrollIntoView({block:'center'})`);
 await ev(`window.cp=null;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{cp=t}}});history.replaceState(null,'','/?x=1#secret');S('#btn-copy-link').click()`);await sleep(100);
 ok('copies address only, without anything after it',await g(`cp==='${base}'&&S('#share-link').value===cp&&S('.toast').textContent.includes('Link copied')`));
 await ev(`navigator.clipboard.writeText=async()=>{throw 1};S('#btn-copy-link').click()`);await sleep(100);ok('copy blocked: link selected instead',await g(`document.activeElement===S('#share-link')&&S('#share-link').selectionEnd===cp.length`));
 await ev(`window.sh=null;navigator.share=async d=>{sh=d};S('#btn-share').click()`);ok('share sends address and fixed text only',await g(`sh.url==='${base}'&&Object.keys(sh).length===3`));
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await sleep(200);ok('phone: no sideways overflow',await g(`document.documentElement.scrollWidth<=390`));
 ok('tab icon is part of the page and is a real picture',await g(`(async()=>{const l=document.querySelector('link[rel=icon]').href,i=new Image();i.src=l;await i.decode();return l.startsWith('data:')&&i.naturalWidth>0})()`));
};
