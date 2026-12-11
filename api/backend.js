import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import seed from '../worker/default-catalogue.js';

const maxImage = 4_000_000;
const age = 3600;
const cookieName = 'gupta_login';
const table = '/rest/v1/gupta_jewellery';
const bucket = 'gupta-jewellery';
const noCache = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const json = (data,status=200) => Response.json(data,{status,headers:noCache});

function settings() {
  const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:publicKey,SUPABASE_SERVER_KEY:key,ADMIN_EMAIL:email} = process.env;
  return {url:url?.replace(/\/$/,''),publicKey,key,email:email?.trim().toLowerCase()};
}

async function supabase(config, path, {auth, publicAccess, headers, ...options} = {}) {
  const key = publicAccess ? config.publicKey : config.key;
  const requestHeaders = new Headers(headers);
  requestHeaders.set('apikey',key);
  if (auth || key.startsWith('eyJ')) requestHeaders.set('authorization','Bearer ' + (auth || key));
  return fetch(config.url + path,{...options,headers:requestHeaders,cache:'no-store',redirect:'error'});
}

function token(request) {
  return new RegExp('(?:^|;\\s*)'+cookieName+'=([A-Za-z0-9_.-]+)(?:;|$)').exec(request.headers.get('cookie') || '')?.[1];
}

async function owner(request, config) {
  const access = token(request);
  if (!access || !config.email || !config.publicKey) return false;
  const res = await supabase(config,'/auth/v1/user',{auth:access,publicAccess:true});
  if (!res.ok) return false;
  return (await res.json()).email?.toLowerCase() === config.email;
}

function redirect(path, cookie) {
  const headers = {...noCache,location:path};
  if (cookie) headers['set-cookie']=cookie;
  return new Response(null,{status:303,headers});
}

function loginPage(message='',status=200) {
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin sign-in | Gupta’s</title><link rel="stylesheet" href="/style.css"><main class="login-panel"><a href="/">Gupta’s Rental Jewellery</a><h1>Admin sign-in</h1>' +
    (message ? '<p role="alert">'+message+'</p>' : '') +
    '<form action="/admin/login" method="post"><label>Username<input name="username" autocomplete="username" required maxlength="48"></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label><button class="cta">Sign in</button></form></main></html>',
  {status,headers:{...noCache,'content-type':'text/html; charset=utf-8','x-frame-options':'DENY'}});
}

function sameOrigin(request) {
  return request.headers.get('origin') === new URL(request.url).origin;
}

async function login(request, config) {
  if (!config.url || !config.publicKey || !config.email) return loginPage('Admin setup is required.',503);
  if (request.method === 'GET') return loginPage();
  if (request.method !== 'POST' || !sameOrigin(request)) return json({error:'Invalid sign-in request.'},403);
  const form = new URLSearchParams(await request.text());
  const password = form.get('password') || '';
  if (form.get('username') !== 'admin' || !password || password.length > 128) return loginPage('Username or password is incorrect.',401);
  const res = await supabase(config,'/auth/v1/token?grant_type=password',{
    method:'POST',publicAccess:true,headers:{'content-type':'application/json'},
    body:JSON.stringify({email:config.email,password}),
  });
  if (res.status === 429) return loginPage('Too many attempts. Try again shortly.',429);
  if (!res.ok) return loginPage('Username or password is incorrect.',401);
  const {access_token,expires_in} = await res.json();
  return redirect('/admin',cookieName+'='+access_token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+Math.min(expires_in||age,age));
}

async function logout(request, config) {
  if (request.method !== 'POST' || !sameOrigin(request)) return json({error:'Invalid sign-out request.'},403);
  const access = token(request);
  if (access) await supabase(config,'/auth/v1/logout?scope=local',{method:'POST',auth:access,publicAccess:true}).catch(()=>{});
  return redirect('/admin/login',cookieName+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
}

function present({display_image,...piece}) {
  return display_image ? {...piece,displayImage:display_image} : piece;
}

async function catalogue(config) {
  if (!config.url || !config.key) return seed.map(p=>({...p,image:'/assets/set-'+p.id+'.webp',displayImage:'/assets/display-'+p.id+'.webp',revision:1}));
  const res = await supabase(config,table+'?select=id,name,category,description,image,display_image,revision&order=id.asc');
  if (!res.ok) throw Error('Supabase catalogue lookup failed: '+res.status);
  return (await res.json()).map(present);
}

function field(value,limit) {
  return typeof value === 'string' && value.trim() && value.trim().length <= limit ? value.trim() : null;
}

function imageUrl(value) {
  if (!value) return null;
  if (/^\/assets\/set-[1-5]\.webp$/.test(value)) return value;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch {return null;}
}

async function edit(request,config,id) {
  if (!id && request.method === 'GET') return json(await catalogue(config));
  if (!sameOrigin(request)) return json({error:'Invalid request origin.'},403);
  const body=await request.json().catch(()=>null);
  if (!body) return json({error:'Expected jewellery details.'},400);
  const method = request.method;
  const item = /^\d+$/.test(id || '');
  if (!(method==='POST'&&!id) && !(item&&['PUT','DELETE'].includes(method))) return json({error:'Not found.'},404);
  const revision = body.revision;
  if(item&&(!Number.isSafeInteger(revision)||revision<1)) return json({error:'Invalid item revision.'},400);
  let data;
  if(method!=='DELETE'){
    data={name:field(body.name,100),category:field(body.category,65),description:field(body.description,1000),image:imageUrl(field(body.image,1500))};
    if(Object.values(data).some(x=>x===null))return json({error:'Enter the name, collection, description and a valid photo.'},400);
    const existing = seed.find(p=>data.image==='/assets/set-'+p.id+'.webp');
    data.display_image = existing ? '/assets/display-'+existing.id+'.webp' : null;
    if(item)data.revision=revision+1;
  }
  const filter=item?'?id=eq.'+id+'&revision=eq.'+revision:'';
  const res=await supabase(config,table+filter,{
    method:method==='PUT'?'PATCH':method,
    headers:{'content-type':'application/json',prefer:'return=representation'},
    body:data?JSON.stringify(data):undefined,
  });
  if(!res.ok)throw Error('Supabase catalogue write failed: '+res.status);
  const rows=await res.json();
  if(!rows.length)return json({error:'This set changed. Reload the dashboard and try again.'},409);
  return json(present(rows[0]),method==='POST'?201:200);
}

function imageType(bytes){
  if(bytes.length<24)return null;
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217)return ['jpg','image/jpeg'];
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR')return ['png','image/png'];
  if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&bytes.readUInt32LE(4)+8===bytes.length)return ['webp','image/webp'];
  return null;
}

async function upload(request,config){
  if(request.method!=='POST'||!sameOrigin(request))return json({error:'Invalid upload request.'},403);
  const bytes=Buffer.from(await request.arrayBuffer());
  if(bytes.length>maxImage)return json({error:'Choose an image 4 MB or smaller.'},413);
  const file=imageType(bytes);
  if(!file)return json({error:'Choose a JPEG, PNG or WebP photo.'},415);
  const [extension,type]=file;
  const key=createHash('sha256').update(bytes).digest('hex')+'.'+extension;
  const path='/storage/v1/object/'+bucket+'/'+key;
  const res=await supabase(config,path,{method:'POST',headers:{'content-type':type,'x-upsert':'true'},body:bytes});
  if(!res.ok)throw Error('Supabase upload failed: '+res.status);
  return json({image:config.url+'/storage/v1/object/public/'+bucket+'/'+key},201);
}

export default {
  async fetch(request){
    const query=new URL(request.url).searchParams;
    const route=query.get('route');
    const config=settings();
    try{
      if(route==='catalogue'){
        const pieces=await catalogue(config);
        return new Response('window.guptaCatalogue = '+JSON.stringify(pieces).replaceAll('<','\\u003c')+';',{
          headers:{...noCache,'content-type':'text/javascript; charset=utf-8'},
        });
      }
      if(route==='login')return await login(request,config);
      if(route==='logout')return await logout(request,config);
      if(!['admin','jewellery','image'].includes(route))return json({error:'Not found.'},404);
      if(!config.url||!config.key)return route==='admin'?loginPage('Admin setup is required.',503):json({error:'Set up Supabase first.'},503);
      if(!await owner(request,config))return route==='admin'?redirect('/admin/login'):json({error:'Admin sign-in is required.'},403);
      if(route==='admin')return new Response(await readFile(new URL('./admin-page.html',import.meta.url),'utf8'),{
        headers:{...noCache,'content-type':'text/html; charset=utf-8','x-frame-options':'DENY'},
      });
      if(route==='image')return await upload(request,config);
      return await edit(request,config,query.get('id'));
    }catch(error){
      console.error(error.message);
      if(route==='catalogue')return new Response('window.guptaCatalogue = [];',{status:200,headers:{...noCache,'content-type':'text/javascript; charset=utf-8'}});
      return json({error:'The request could not be completed. Check deployment logs.'},500);
    }
  }
};
