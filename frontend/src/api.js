// API client: session token hanya berada dalam memory.
const base = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
let session = null, generation = 0, refreshJob = null;
const listeners = new Set();
export const getSession = () => session;
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function publish(value) { session = value; listeners.forEach(fn => fn()); }
function clear() { generation++; publish(null); }
async function raw(path, method = "GET", data, token) {
    if (!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(path.split("?")[0])) throw new Error("Invalid API path");
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (data !== undefined && !(data instanceof FormData)) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, { method, headers, credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000), body: data === undefined ? undefined : data instanceof FormData ? data : JSON.stringify(data) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const err = new Error(result.message || "Request failed"); err.status = response.status; throw err; }
    return result;
}
export async function login(data) {
    if (session) throw new Error("Sign out first.");
    const id = ++generation;
    const result = await raw("/auth/login", "POST", data);
    if (generation !== id) { await raw("/auth/logout","POST",{refresh_token:result.refresh_token}).catch(()=>{}); throw new Error("Login cancelled"); }
    publish({ ...result, expiresAt: Date.now()+result.expires_in*1000 });
    return result.user;
}
async function rotate(id) {
    if (!session || generation !== id) throw new Error("Session expired.");
    if (refreshJob?.id === id) return refreshJob.promise;
    const job = {id};
    job.promise = raw("/auth/refresh","POST",{refresh_token:session.refresh_token}).then(result=>{
        if (generation===id && session) publish({...session,...result,expiresAt:Date.now()+result.expires_in*1000});
        return result;
    }).catch(err=>{if(generation===id) clear(); throw err;}).finally(()=>{if(refreshJob===job) refreshJob=null;});
    refreshJob=job;
    return job.promise;
}
export async function request(path, method="GET", data, authenticated=true) {
    if(!authenticated) return raw(path,method,data);
    const id=generation;
    if(!session) throw new Error("Sign in first.");
    if(session.expiresAt<Date.now()+30000) await rotate(id);
    if(id!==generation || !session) throw new Error("Session changed.");
    const token=session.access_token;
    try {
        const result=await raw(path,method,data,token);
        if(id!==generation) throw new Error("Session changed.");
        return result;
    } catch(err) {
        if(err.status!==401 || id!==generation || !session) throw err;
        if(session.access_token===token) await rotate(id);
        if(id!==generation || !session) throw new Error("Session changed.");
        if(method==="GET") { const response=await raw(path,method,data,session.access_token); if(id!==generation) throw new Error("Session changed."); return response; }
        throw new Error("Session refreshed. Check status before trying this action again.");
    }
}
export async function logout() {
    const old=session;
    const pending=refreshJob?.id===generation?refreshJob.promise:null;
    clear();
    if(!old) return;
    let token=old.refresh_token;
    if(pending) {try {token=(await pending).refresh_token;}catch{}}
    await raw("/auth/logout","POST",{refresh_token:token});
}
window.addEventListener("pagehide",clear);
export function imageForm(file, fields={}) {
    if(!file || !/\.(png|jpe?g)$/i.test(file.name) || !["image/png","image/jpeg"].includes(file.type) || file.size>5*1024*1024 || !file.size) throw new Error("Select a PNG/JPG/JPEG image up to 5 MiB.");
    const form=new FormData();
    Object.entries(fields).forEach(([key,value])=>form.append(key,value));
    form.append("file",file);
    return form;
}
