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
