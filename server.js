// Run: npm install && node server.js  (Node 18+). Set env vars from .env.example.
const fs0=require('fs');if(fs0.existsSync('.env'))fs0.readFileSync('.env','utf8').split(/\r?\n/).forEach(l=>{const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^["']|["']$/g,'')});
const express=require('express'),fs=require('fs'),crypto=require('crypto'),nodemailer=require('nodemailer');
const app=express(),F='data.json',E=process.env,tokens=new Set();
app.use(express.json({limit:'25mb'}));app.use(express.static(__dirname));
const rd=()=>fs.existsSync(F)?JSON.parse(fs.readFileSync(F)):{pub:null,bookings:[],subs:[],wallet:{bal:0,tx:[]}};
const wr=d=>fs.writeFileSync(F,JSON.stringify(d));
const auth=(q,s,n)=>tokens.has((q.headers.authorization||'').slice(7))?n():s.status(401).json({error:'Unauthorized'});
const ps=(p,o={})=>fetch('https://api.paystack.co'+p,{...o,headers:{Authorization:'Bearer '+E.PAYSTACK_SECRET,'Content-Type':'application/json'}}).then(r=>r.json());
const tx=nodemailer.createTransport({host:E.SMTP_HOST,port:+E.SMTP_PORT||465,secure:true,auth:{user:E.SMTP_USER,pass:E.SMTP_PASS}});
app.get('/api/data',(q,s)=>s.json(rd().pub||{}));
app.put('/api/data',auth,(q,s)=>{const d=rd();d.pub=q.body;wr(d);s.json({ok:1})});
app.post('/api/login',(q,s)=>{if(!E.ADMIN_PASSWORD)return s.status(401).json({error:'ADMIN_PASSWORD is not set on the server. Create a .env file and restart.'});if(q.body.password!==E.ADMIN_PASSWORD)return s.status(401).json({error:'Wrong password'});const t=crypto.randomBytes(24).toString('hex');tokens.add(t);s.json({token:t})});
app.get('/api/admin',auth,(q,s)=>{const d=rd();s.json({bookings:d.bookings,subs:d.subs,wallet:d.wallet})});
app.get('/api/slots',(q,s)=>s.json(rd().bookings.map(b=>b.date+' '+b.time)));
app.post('/api/subscribe',(q,s)=>{const d=rd();if(!d.subs.some(x=>x.email==q.body.email))d.subs.push({email:q.body.email,at:new Date()});wr(d);s.json({ok:1})});
app.post('/api/booking',async(q,s)=>{const d=rd(),b=q.body,fee=(d.pub&&d.pub.settings&&d.pub.settings.fee)||50000;
if(d.bookings.some(x=>x.date==b.date&&x.time==b.time))return s.status(409).json({error:'That slot was just taken.'});
if(b.type=='p2p'){const v=await ps('/transaction/verify/'+encodeURIComponent(b.ref));if(!v.status||v.data.status!='success'||v.data.amount<fee*100)return s.status(402).json({error:'Payment not verified.'});
if(d.bookings.some(x=>x.ref==b.ref))return s.status(409).json({error:'Reference already used.'});d.wallet.bal+=fee;d.wallet.tx.unshift({t:'Booking '+b.name,amt:fee,at:new Date()})}
d.bookings.push(b);wr(d);const txt=`Appointment: ${b.date} at ${b.time}\nType: ${b.type=='p2p'?'Person to person (paid)':'Online (Zoom/email)'}\nClient: ${b.name}, ${b.phone}`;
try{await tx.sendMail({from:E.SMTP_USER,to:[b.email,E.ADMIN_EMAIL],subject:'Appointment confirmed: '+b.date+' '+b.time,text:txt})}catch(e){console.error('mail',e.message)}s.json({ok:1})});
app.get('/api/banks',auth,async(q,s)=>s.json((await ps('/bank?currency=NGN&perPage=200')).data||[]));
app.post('/api/withdraw',auth,async(q,s)=>{const d=rd(),{bank_code,account_number,amount}=q.body;if(!(amount>0)||amount>d.wallet.bal)return s.status(400).json({error:'Amount exceeds wallet balance.'});
const r=await ps(`/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`);if(!r.status)return s.status(400).json({error:'Could not verify account.'});
const rc=await ps('/transferrecipient',{method:'POST',body:JSON.stringify({type:'nuban',name:r.data.account_name,account_number,bank_code,currency:'NGN'})});if(!rc.status)return s.status(400).json({error:rc.message});
const t=await ps('/transfer',{method:'POST',body:JSON.stringify({source:'balance',amount:amount*100,recipient:rc.data.recipient_code,reason:'Wallet withdrawal'})});if(!t.status)return s.status(400).json({error:t.message});
d.wallet.bal-=amount;d.wallet.tx.unshift({t:'Withdrawal to '+r.data.account_name,amt:-amount,at:new Date()});wr(d);s.json({wallet:d.wallet,name:r.data.account_name})});
app.listen(E.PORT||3000,()=>console.log('http://localhost:'+(E.PORT||3000)+(E.ADMIN_PASSWORD?'':'  WARNING: ADMIN_PASSWORD not set, admin login will fail')));
