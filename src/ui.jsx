import React,{useEffect,useState,useRef} from 'react';
import {request,imageForm} from './api';
export const rupiah=n=>n==null?"—":new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n);
export const date=v=>v?new Date(v).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"}):"—";
export function useQuery(path,publicRoute=false) {
    const [result,setResult]=useState(null),[error,setError]=useState(""),[version,setVersion]=useState(0);
    useEffect(()=>{let active=true;setResult(null);setError("");if(path)request(path,"GET",undefined,!publicRoute).then(v=>{if(active)setResult(v)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[path,version,publicRoute]);
    return {result,error,reload:()=>setVersion(v=>v+1)};
}
export function Status({query}) {return query.error?<p role="alert" className="error">{query.error}</p>:!query.result?<p className="muted">Loading…</p>:null}
export function Action({children,run,onSuccess,className="",confirm}) {
    const [busy,setBusy]=useState(false),[message,setMessage]=useState("");const lock=useRef(false);
    async function go(){if(lock.current||(confirm&&!window.confirm(confirm)))return;lock.current=true;setBusy(true);setMessage("");try{await run();onSuccess?.();}catch(e){setMessage(e.message)}finally{lock.current=false;setBusy(false)}}
    return <span className="action"><button type="button" className={className} onClick={go} disabled={busy}>{busy?"Working…":children}</button>{message&&<small role="alert" className="error">{message}</small>}</span>
}
export function Form({children,run,onSuccess,label="Save"}) {
    const [busy,setBusy]=useState(false),[message,setMessage]=useState("");const lock=useRef(false);
    async function submit(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage("");const form=e.currentTarget;try{const result=await run(Object.fromEntries(new FormData(form)),form);onSuccess?.(result);setMessage("Saved.");}catch(e){setMessage(e.message)}finally{lock.current=false;setBusy(false)}}
    return <form onSubmit={submit}><fieldset disabled={busy}>{children}<button type="submit">{busy?"Working…":label}</button></fieldset>{message&&<p role="status">{message}</p>}</form>
}
export function Upload({title,path,onSuccess}) {return <Form run={data=>request(path,"POST",imageForm(data.file))} onSuccess={onSuccess} label="Upload"><label>{title}<input type="file" name="file" accept=".png,.jpg,.jpeg" required/></label></Form>}
export function EvidenceLink({path}) {const [url,setUrl]=useState("");return <><Action run={async()=>{const data=await request(path);const u=new URL(data.signed_url);const api=new URL(import.meta.env.VITE_API_URL||"http://127.0.0.1:8000");const localMedia=u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname)&&u.origin===api.origin&&u.pathname.startsWith("/media/");if((u.protocol!=="https:"&&!localMedia)||u.username||u.password)throw new Error("Unsafe URL");setUrl(u.href)}}>Get secure link</Action>{url&&<a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">View evidence (5 min)</a>}</>}
export function Countdown({deadline}) {const [now,setNow]=useState(Date.now());useEffect(()=>{const i=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(i)},[]);const s=Math.max(0,Math.ceil((Date.parse(deadline)-now)/1000));return <strong className="badge">{Number.isFinite(s)?[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,"0")).join(":"):"—"}</strong>}
export function Select({name,options,required=true}) {return <select name={name} required={required}>{options.map(o=><option key={typeof o==="string"?o:o.value} value={typeof o==="string"?o:o.value}>{typeof o==="string"?o:o.label}</option>)}</select>}
export function StarRating({value}) {return <span className="stars" aria-label={value+" stars"}>{"★".repeat(Math.max(0,Math.min(5,Math.round(value||0))))}{"☆".repeat(5-Math.max(0,Math.min(5,Math.round(value||0))))} {value??"—"}</span>}
