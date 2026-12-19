import { Chess } from 'chess.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
const name=v=>String(v||'').trim().slice(0,30)||'بازیکن';
const err=(message,status=400)=>json({error:message},status);
export class ChessRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(req){return this.ctx.blockConcurrencyWhile(async()=>{try{return await this.handle(req)}catch(e){return err('خطا در پردازش درخواست',500)}})}
 async handle(req){const u=new URL(req.url), action=u.pathname.split('/').pop();const d=req.method==='POST'?await req.json().catch(()=>({})):{};let room=await this.ctx.storage.get('room');
  if(action==='create') {if(room)return err('بازی موجود است',409);let cap=d.capacity===4?4:2,token=random(),white=random(),black=random();room={created:Date.now(),capacity:cap,players:[{name:name(d.name),side:'w',token}],invites:{w:white,b:black},uci:[],moves:[]};await this.ctx.storage.put('room',room);return json({token,white,black,capacity:cap})}
  if(!room||Date.now()-room.created>86400000)return err('بازی پیدا نشد یا منقضی شده است.',404);
  if(action==='join'){const side=Object.keys(room.invites).find(s=>room.invites[s]===d.invite);if(!side)return err('لینک دعوت نامعتبر است.',403);if(room.players.filter(p=>p.side===side).length>=room.capacity/2)return err('ظرفیت این تیم پر شده و لینک منقضی است.',409);let token=random();room.players.push({name:name(d.name),side,token});await this.ctx.storage.put('room',room);return json({token})}
  const me=room.players.find(p=>p.token===req.headers.get('X-Player-Token'));if(!me)return err('دسترسی نامعتبر است.',403);
  const game=new Chess();for(const move of room.uci)game.move(move);
  const snap=()=>({fen:game.fen(),ready:room.players.length===room.capacity,players:room.players.map(({name,side})=>({name,side})),side:me.side,turn:game.turn(),result:game.isGameOver()?(game.isCheckmate()?(game.turn()==='w'?'سیاه برنده شد':'سفید برنده شد'):'مساوی'):null,check:game.isCheck(),moves:room.moves,capacity:room.capacity});
  if(action==='state')return json(snap());
  if(action==='move'){if(room.players.length!==room.capacity)return err('منتظر ورود بازیکنان باشید.',409);if(game.isGameOver())return err('بازی تمام شده است.',409);if(game.turn()!==me.side)return err('نوبت تیم شما نیست.',403);let raw=String(d.move||'');if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(raw))return err('حرکت نامعتبر است.');let m;try{m=game.move({from:raw.slice(0,2),to:raw.slice(2,4),promotion:raw[4]})}catch(e){return err('این حرکت طبق قوانین مجاز نیست.')};room.uci.push({from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion}:{})});room.moves.push(me.name+' · '+m.san);await this.ctx.storage.put('room',room);return json(snap())}return err('مسیر نامعتبر',404)
 }
}
export default {async fetch(req,env,ctx){let u=new URL(req.url),p=u.pathname;
 if (p === '/setup') {
  if (req.method === 'GET') {
   return new Response(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>اتصال بات</title><body style="font-family:tahoma;padding:25px"><h2>اتصال بات شطرنج ♟️</h2><p>رمز WEBHOOK_SECRET را وارد کن:</p><form method="post"><input type="password" name="secret" required autocomplete="off" style="padding:10px;width:90%"><br><br><button type="submit" style="padding:10px">وصل کردن بات</button></form></body></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }
  if (req.method === 'POST') {
   const form=await req.formData();
   const secret=String(form.get('secret')||'');
   if (!env.WEBHOOK_SECRET || secret!==env.WEBHOOK_SECRET) return new Response('رمز اشتباه است.',{status:403,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
   if (!env.BALE_BOT_TOKEN) return new Response('توکن بات در Cloudflare تنظیم نشده است.',{status:500,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
   const response=await fetch(`https://tapi.bale.ai/bot${env.BALE_BOT_TOKEN}/setWebhook`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:u.origin+'/webhook/'+secret})});
   const result=await response.json();
   return new Response(result.ok?'✅ بات با موفقیت وصل شد! حالا در بله /start بزن.':'❌ اتصال ناموفق بود. تنظیمات بات را بررسی کن.',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  }
  return new Response('روش نامعتبر است.',{status:405});
 }
 if(p.startsWith('/webhook/')){if(req.method!=='POST'||!env.WEBHOOK_SECRET||p!=='/webhook/'+env.WEBHOOK_SECRET)return new Response('Not found',{status:404});if(!env.BALE_BOT_TOKEN)return new Response('Not configured',{status:503});let update=await req.json().catch(()=>({}));let msg=update.message;if(msg?.chat?.id&&/^\/start(?:@\w+)?(?:\s|$)/.test(msg.text||'')){let body={chat_id:msg.chat.id,text:'سلام! 👋\nبه پیکسل چِس خوش اومدی ♟️✨\n\nآماده‌ای مهره‌هاتو بچینی و حریفت رو کیش‌ومات کنی؟ با ربات تمرین کن یا دوستاتو به یک مسابقه آنلاین دعوت کن!\n\nبرای شروع روی دکمه زیر بزن 👇',reply_markup:{inline_keyboard:[[{text:'🎮 ورود به مینی‌اپ شطرنج',web_app:{url:u.origin+'/'} }]]}};let response=await fetch(`https://tapi.bale.ai/bot${env.BALE_BOT_TOKEN}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!response.ok)return new Response('Delivery failed',{status:502});let data=await response.json();if(!data.ok)return new Response('Delivery failed',{status:502})}return new Response('ok')}
 if(p.startsWith('/api/')){let a=p.split('/').filter(Boolean);let action=a[1],rid;if(action==='create'){if(req.method!=='POST')return err('روش نامعتبر',405);rid=random();}else if(action==='join'){let data=await req.clone().json().catch(()=>({}));rid=data.room;}else rid=a[2];if(!/^[a-f0-9]{48}$/.test(rid||''))return err('بازی نامعتبر است.',400);if(!['create','join','state','move'].includes(action))return err('مسیر نامعتبر',404);let stub=env.ROOMS.get(env.ROOMS.idFromName(rid));let response=await stub.fetch(new Request('https://room/'+action,req));if((action==='create'||action==='join')&&response.ok){let body=await response.json();return json({room:rid,...body})}return response}
 return env.ASSETS.fetch(req)
}};
