const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{JSDOM,VirtualConsole}=require('jsdom');
const assets=process.cwd()+'/dist/assets', bundle=fs.readFileSync(path.join(assets,fs.readdirSync(assets).find(x=>x.endsWith('.js'))),'utf8');
const product={id:'11111111-1111-4111-8111-111111111111',name:'Test Calculus Book',description:'Sample item',category:'academic_necessities',listing_type:'secondhand',price:45000,available_stock:4,reserved_stock:1,merchant_id:'22222222-2222-4222-8222-222222222222',university:'UGM',active:true,image_url:null,merchant_rating:4.5};
const order={id:'55555555-5555-4555-8555-555555555555',buyer_id:'33333333-3333-4333-8333-333333333333',merchant_id:product.merchant_id,listing_type:'secondhand',status:'pending',total_amount:45000,allowed_actions:['cancel'],created_at:'2026-11-29T11:00:00Z',items:[{id:'66666666-6666-4666-8666-666666666666',product_id:product.id,product_name:product.name,quantity:1,unit_price:45000}]};
const calls=[];
function user(role){return {id:role==='merchant'?product.merchant_id:'33333333-3333-4333-8333-333333333333',identity_id:'44444444-4444-4444-8444-444444444444',email:'demo@example.invalid',full_name:'Test Student',student_email:'student@mail.ugm.ac.id',university:'UGM',city:'Yogyakarta',role,status:'active'}}
async function api(url,options){const p=new URL(url).pathname,method=options.method,body=typeof options.body==='string'?JSON.parse(options.body):{};calls.push([p,method,body]);let r={message:'OK'};
 if(p==='/auth/login')r={user:user(body.role),access_token:'mock',refresh_token:'mock',expires_in:900}
 else if(p==='/auth/otp/request')r={challenge_id:'mock-challenge'}
 else if(p==='/marketplace/products'||p==='/marketplace/products/mine')r={products:[product]}
 else if(p==='/marketplace/products/'+product.id)r={product}
 else if(p==='/marketplace/cart')r={items:[{id:'77777777-7777-4777-8777-777777777777',product_id:product.id,quantity:1,product}]}
 else if(p==='/marketplace/wishlist')r={items:[]}
 else if(p.startsWith('/marketplace/payment-methods/merchant/'))r={payment_methods:[{id:'88888888-8888-4888-8888-888888888888',method_type:'cod'}]}
 else if(p==='/marketplace/orders/dashboard')r={dashboard:{total_orders:1,pending_orders:1,awaiting_payment:0,completed_orders:0}}
 else if(p==='/marketplace/orders')r=method==='POST'?{order}:{orders:[order]}
 else if(p==='/marketplace/orders/'+order.id)r={order}
 else if(p.endsWith('/evidence'))r={evidence:[]}
 else if(p==='/notifications/unread-count')r={unread_count:0}
 else if(p==='/notifications')r={notifications:[]}
 else if(p==='/moderation/moderator/dashboard')r={dashboard:{buyer_count:1,merchant_count:1,banned_identities:0,open_reports:0}}
 else if(p==='/moderation/moderator/reports')r={reports:[]}
 else if(p==='/moderation/moderator/accounts')r={accounts:[{...user('buyer'),average_rating:4.5,review_count:1}]}
 return {ok:true,json:async()=>r}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(cb){for(let i=0;i<50;i++){try{let v=cb();if(v)return v}catch{}await sleep(50)}throw Error('Condition did not resolve')}
async function run(role,wid=1366){
 const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<!doctype html><div id="root"></div>',{url:'http://127.0.0.1:5173',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window,d=w.document;Object.defineProperty(w,'innerWidth',{value:wid,writable:true});w.fetch=api;w.AbortSignal=AbortSignal;w.scrollTo=()=>{};w.confirm=()=>true;w.alert=()=>{};w.addEventListener('error',e=>errors.push(e.message));
 const txt=()=>d.body.textContent;
 const button=s=>[...d.querySelectorAll('button')].find(b=>b.textContent.trim()===s);
 const click=async s=>{const b=await eventually(()=>button(s));b.click();await sleep(50)};
 const fill=(selector,value)=>{const e=d.querySelector(selector);assert(e,selector);const proto=e instanceof w.HTMLSelectElement?w.HTMLSelectElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,value);e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));}
 try{
  w.eval(bundle);await eventually(()=>txt().includes('Good things are better'));
  if(role==='guest'){await click('EXPLORE');await eventually(()=>txt().includes(product.name));const p=[...d.querySelectorAll('p')].find(x=>x.textContent===product.name);p.click();await click('Add to Cart');await eventually(()=>txt().includes('Sign in to your account'));}
  else{
   if(role==='moderator')d.querySelector('[title="Staff Access"]').click();else await click('LOG IN');
   await eventually(()=>d.querySelector('input[type=email]'));
   fill('input[type=email]','demo@example.invalid');fill('input[type=password]','mockPasswordOnly');fill('select',role);
   await click('Log In');
   if(role==='buyer'){
     await eventually(()=>txt().includes(product.name));[...d.querySelectorAll('p')].find(x=>x.textContent===product.name).click();
     await click('Checkout');await eventually(()=>txt().includes('Final total is calculated'));
     await click('Request order (retry uses same payload)');await eventually(()=>txt().includes('Order 55555555'));
     assert(calls.some(([p,m])=>p==='/marketplace/orders'&&m==='POST'));
   }
   if(role==='merchant'){await eventually(()=>txt().includes('Order Overview'));await click('Add New Product');await eventually(()=>txt().includes('Verified campus'));}
   if(role==='moderator'){await eventually(()=>txt().includes('Community Overview'));d.querySelector('[title="Accounts"]').click();await eventually(()=>txt().includes('Test Student'));}
  }
  assert.deepEqual(errors,[]);console.log('PASS',role,wid);
 }catch(e){console.error('TEXT:',txt().slice(0,1500),'ERRORS',errors);throw e}finally{dom.window.close()}
}
(async()=>{for(const [role,w] of [['guest',1366],['guest',390],['buyer',1366],['merchant',1366],['moderator',1366]])await run(role,w)})().catch(e=>{console.error(e);process.exit(1)});
