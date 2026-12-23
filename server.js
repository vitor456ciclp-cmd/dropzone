const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const srv=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'dropzone.html')).pipe(r)});
const wss=new WebSocketServer({server:srv,maxPayload:16384}),rooms=new Map();
const tx=(c,m)=>c.readyState===1&&c.send(JSON.stringify(m));
const list=R=>R.slots.forEach((c,i)=>c&&tx(c,{t:'room',id:R.id,my:i,host:c===R.host,slots:R.slots.map(x=>!!x)}));
wss.on('connection',ws=>{ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(!m)return;let R=ws.R;
 if(m.t==='create'&&!R){let id;do id=String(1000000+Math.floor(Math.random()*9000000));while(rooms.has(id));R={id,slots:Array(8).fill(null),host:ws,on:0};rooms.set(id,R);R.slots[0]=ws;ws.R=R;return list(R)}
 if(m.t==='join'&&!R){R=rooms.get(String(m.id));const i=R?R.slots.indexOf(null):-1;if(!R||R.on||i<0)return tx(ws,{t:'err',e:'Sala inexistente, cheia ou já iniciada'});R.slots[i]=ws;ws.R=R;return list(R)}
 if(!R)return;const i=R.slots.indexOf(ws);
 if(m.t==='team'&&!R.on){const a=i<4?4:0,j=[a,a+1,a+2,a+3].find(k=>!R.slots[k]);if(j!==undefined){R.slots[j]=ws;R.slots[i]=null;list(R)}}
 else if(m.t==='start'&&ws===R.host&&!R.on){R.on=1;R.slots.forEach((c,k)=>c&&tx(c,{t:'start',my:k,host:c===ws,slots:R.slots.map(x=>!!x)}))}
 else if(m.t==='s'&&ws===R.host)R.slots.forEach(c=>c&&c!==ws&&tx(c,m));
 else if(['p','hit','buy'].includes(m.t)&&ws!==R.host){m.from=i;tx(R.host,m)}});
 ws.on('close',()=>{const R=ws.R;if(!R)return;const i=R.slots.indexOf(ws);R.slots[i]=null;
  if(ws===R.host){R.slots.forEach(c=>{if(c){tx(c,{t:'err',e:'O criador saiu da sala'});c.R=null}});rooms.delete(R.id)}else if(R.on)tx(R.host,{t:'left',from:i});else list(R)})});
srv.listen(process.env.PORT||3000,()=>console.log('Dropzone em http://localhost:'+(process.env.PORT||3000)));

/* contas: chaves públicas vindas do ambiente */
const handler=srv.listeners('request')[0];srv.removeAllListeners('request');
srv.on('request',(q,r)=>{if(q.url.startsWith('/config.json')){r.writeHead(200,{'Content-Type':'application/json'});return r.end(JSON.stringify({url:process.env.SUPABASE_URL||'',key:process.env.SUPABASE_ANON_KEY||''}))}handler(q,r)});
/* lobby do avião: contagem única no servidor */
let L=null,uid=0;const each=(l,m)=>l.p.forEach(c=>tx(c,m));
const who=l=>each(l,{t:'lp',p:[...l.p].map(c=>({id:c.id,nm:c.nm,L:c.look}))});
wss.on('connection',ws=>{ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(!m)return;
 if(m.t==='lj'&&!ws.l){if(!L||L.p.size>=15){const l=L={p:new Set(),end:Date.now()+10000};l.i=setInterval(()=>{const left=l.end-Date.now();each(l,{t:'ls',left,p:[...l.p].map(c=>[c.id,c.x,c.z,c.yaw])});if(left<=0||!l.p.size){clearInterval(l.i);if(L===l)L=null;each(l,{t:'go'});l.p.forEach(c=>c.l=null)}},100)}
  Object.assign(ws,{l:L,id:++uid,nm:String(m.nm||'Jogador').slice(0,16),look:m.L,x:0,z:0,yaw:0});L.p.add(ws);tx(ws,{t:'me',id:ws.id});who(L)}
 else if(m.t==='lm'&&ws.l){ws.x=+m.x||0;ws.z=+m.z||0;ws.yaw=+m.yaw||0}});
 ws.on('close',()=>{const l=ws.l;if(l){l.p.delete(ws);who(l)}})});
