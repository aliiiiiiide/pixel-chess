const { BALE_BOT_TOKEN, WEBHOOK_SECRET, APP_URL } = process.env;
if(!BALE_BOT_TOKEN || !WEBHOOK_SECRET || !APP_URL){console.error('Set BALE_BOT_TOKEN, WEBHOOK_SECRET and APP_URL environment variables first.');process.exit(1)}
const base=new URL(APP_URL);if(base.protocol!=='https:')throw Error('APP_URL must use HTTPS');
const url=new URL('/webhook/'+WEBHOOK_SECRET,base).href;
const result=await fetch(`https://tapi.bale.ai/bot${BALE_BOT_TOKEN}/setWebhook`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url})});
const data=await result.json();if(!result.ok||!data.ok){console.error('Webhook setup failed:',data.description||result.status);process.exit(1)}console.log('Webhook configured successfully.');
