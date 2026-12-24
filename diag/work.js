// parses and extracts the way the app's workers do, in whatever thread or process loads it
const R=require('path').join(__dirname,'..')+'/'; const f=require(R+'src/main/feed-service.js'); const {xml}=require('./feed'); const {JSDOM}=require(R+'node_modules/jsdom'); const {Readability}=require(R+'node_modules/@mozilla/readability');
module.exports=async(from,to)=>{let n=0;for(let i=from;i<to;i++){const x=xml(i); const p=f.parseFeedXml||f.parseFeed||null; if(p){try{await p(x,`https://e${i}.test/feed`);}catch{}}
 for(let k=0;k<2;k++){const d=new JSDOM(`<html><body><article>${x.slice(0,40000).replace(/<!\[CDATA\[|\]\]>/g,'')}</article></body></html>`,{url:'https://e.test/'});new Readability(d.window.document).parse();d.window.close();n++;}}return n;};
