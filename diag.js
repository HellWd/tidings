const fs=require('fs'),http=require('http'),os=require('os'),path=require('path');
const {TidingsService}=require('./src/main/app-service');
const say=(...a)=>console.log((performance.now()|0)+'ms',...a);
(async()=>{
 for (const host of [undefined,'127.0.0.1']) {
  let started; const gate=new Promise(r=>started=r);
  const server=http.createServer((q,r)=>{say('request arrived',q.url);started();r.setHeader('content-type','application/rss+xml');r.end('<?xml version="1.0"?><rss version="2.0"><channel><title>T</title><item><title>L</title><link>https://example.com/late</link><guid>late</guid></item></channel></rss>');});
  await new Promise(r=>host?server.listen(0,host,r):server.listen(0,r));
  const url=`http://127.0.0.1:${server.address().port}/feed.xml`; say('listening',server.address());
  say('plain fetch',await fetch(url).then(r=>r.status,e=>String(e.cause||e)));
  const service=new TidingsService(fs.mkdtempSync(path.join(os.tmpdir(),'tidings-diag-')));service.init();
  const feed=service.store.upsertFeed({category:'x',title:'T',xmlUrl:url});
  const p=service.refreshFeed(feed.id,{fetchIcon:false,source:'test'}).then(r=>say('refresh result',JSON.stringify(r).slice(0,600)),e=>say('refresh error',e));
  await Promise.race([p,new Promise(r=>setTimeout(r,20000))]); say('refresh settled or 20s');
  const c=new Promise(r=>server.close(()=>{say('server closed');r()})); await Promise.race([c,new Promise(r=>setTimeout(r,8000))]); say('---');
 }
 process.exit(0);
})();
