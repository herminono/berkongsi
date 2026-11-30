import React,{useState} from "react";
import {request,imageForm} from "./api";
import {Action,Form,Status,StarRating,useQuery,date,rupiah} from "./ui";
const statusLabel=v=>String(v||"").replaceAll("_"," ");
const statNames={total_orders:"Total orders",pending_orders:"Requests",awaiting_payment:"Awaiting payment",completed_orders:"Completed",buyer_count:"Buyers",merchant_count:"Merchants",banned_identities:"Banned identities",open_reports:"Open reports"};
function Stats({path,go,moderator=false}) {
  const q=useQuery(path);
  return <section className="space-y-3"><div className="flex items-center justify-between"><h2>{moderator?"Community Overview":"Order Overview"}</h2><button onClick={q.reload}>Refresh</button></div><Status query={q}/><div className="stats">{Object.entries(statNames).filter(([k])=>Object.hasOwn(q.result?.dashboard||{},k)).map(([k,v])=><article key={k}><small>{v}</small><strong>{q.result.dashboard[k]??"—"}</strong></article>)}</div><div className="actions">{(moderator?[["users","Accounts"],["reports","Reports"],["audit","Audit Log"],["disputes","Disputes"]]:[["orders","Orders & Rents"],["payments","Payment Methods"]]).map(([k,v])=><button key={k} onClick={()=>go(k)}>{v}</button>)}</div></section>
}
export const MerchantStats=props=><Stats {...props} path="/marketplace/orders/dashboard"/>;
export const ModeratorStats=props=><Stats {...props} moderator path="/moderation/moderator/dashboard"/>;
export function AccountSettings({user,onLogout}) {
  const [mode,setMode]=useState("");
  return <section className="space-y-2 pb-4 border-b border-ink/15">
    <h2 className="text-sm font-bold">Account & Security</h2>
    <button className="original-control w-full py-2.5 flex justify-between text-sm font-medium" onClick={()=>setMode(mode==="password"?"":"password")}>Change Password <span>›</span></button>
    {mode==="password"&&<div className="form-card"><Form run={d=>{if(d.new_password!==d.confirm)throw Error("Passwords do not match.");return request("/auth/change-password","POST",{current_password:d.current_password,new_password:d.new_password})}} onSuccess={onLogout} label="Update Password"><label>Current Password<input type="password" name="current_password" autoComplete="current-password" required/></label><label>New Password<input type="password" name="new_password" minLength={10} autoComplete="new-password" required/></label><label>Confirm Password<input type="password" name="confirm" minLength={10} required/></label></Form></div>}
    {user.role!=="moderator"&&<><button className="original-control w-full py-2.5 flex justify-between text-sm font-medium" onClick={()=>setMode(mode==="role"?"":"role")}>Create {user.role==="buyer"?"Merchant":"Buyer"} Account <span>›</span></button>{mode==="role"&&<div className="form-card"><p>Your verified campus email is reused. The new role has its own password.</p><Form run={d=>{if(d.password!==d.confirm)throw Error("Passwords do not match.");return request("/auth/roles","POST",{role:user.role==="buyer"?"merchant":"buyer",current_password:d.current_password,password:d.password})}} label="Create role"><label>Current Password<input type="password" name="current_password" required/></label><label>New Role Password<input type="password" name="password" minLength={10} required/></label><label>Confirm Password<input type="password" name="confirm" minLength={10} required/></label></Form></div>}</>}
  </section>
}
function Paging({page,setPage,more}){return <div className="paging"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page}</span><button disabled={!more} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
export function OrderList({go}){
  const [page,setPage]=useState(1),[status,setStatus]=useState("");
  const q=useQuery("/marketplace/orders?limit=25&page="+page+(status?"&status="+status:""));
  return <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h1>Orders & Rents</h1><button onClick={q.reload}>Refresh</button></div><select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">All statuses</option>{["pending","awaiting_payment","payment_submitted","awaiting_handover","handover_submitted","rental_active","return_submitted","completed","rejected","cancelled","expired","disputed"].map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select><Status query={q}/>{q.result?.orders.length===0&&<p className="p-5 text-center text-inkMuted">No orders yet.</p>}{q.result?.orders.map(o=><article key={o.id} className="bg-creamSoft border border-ink/15 outer-card p-4 flex items-center justify-between gap-3"><div className="min-w-0 space-y-1"><span className="badge capitalize">{statusLabel(o.status)}</span><h3>{o.items.map(i=>i.product_name+" × "+i.quantity).join(", ")}</h3><p>{rupiah(o.total_amount)} · {o.listing_type}</p><small>{date(o.created_at)}</small></div><button onClick={()=>go("order",o.id)}>Details ›</button></article>)}<Paging page={page} setPage={setPage} more={q.result?.orders.length===25}/></section>
}
export function ModeratorAccounts({go}){
  const [page,setPage]=useState(1),[search,setSearch]=useState(""),[role,setRole]=useState(""),[status,setStatus]=useState("");
  const q=useQuery("/moderation/moderator/accounts?page="+page+"&limit=25");
  const accounts=(q.result?.accounts||[]).filter(a=>(!role||a.role===role)&&(!status||a.status===status)&&a.full_name.toLowerCase().includes(search.toLowerCase()));
  return <section className="space-y-4"><div className="flex justify-between items-center"><h1>Accounts</h1><button onClick={q.reload}>Refresh</button></div><div className="filters"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search current page"/><select value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option><option value="buyer">Buyer</option><option value="merchant">Merchant</option></select><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{["active","suspended","banned"].map(v=><option key={v}>{v}</option>)}</select></div><Status query={q}/>{accounts.map(a=><article key={a.id} className="bg-creamSoft border border-ink/15 outer-card p-4 flex flex-wrap gap-3 items-start"><div className="w-11 h-11 bg-avocado text-white rounded-full flex items-center justify-center font-bold">{a.full_name[0]}</div><div className="flex-1 min-w-[140px]"><h3>{a.full_name}</h3><p className="capitalize">{a.role} · {a.university||"—"}</p><span className="badge">{a.status}</span> <StarRating value={a.average_rating}/><small> ({a.review_count??0})</small></div><div className="actions"><button onClick={()=>go("reports",a.id)}>Reports / Suspend / Ban</button><button onClick={()=>go("accountReviews",a.id)}>Reviews</button><button onClick={()=>go("identityOrders",a.identity_id)}>Orders</button></div></article>)}<Paging page={page} setPage={setPage} more={q.result?.accounts.length===25}/><p className="muted">Account sanctions must be decided through an investigation report. A ban applies to every role for the same identity.</p></section>
}
export function ModeratorReports({go,accountId}){
  const [page,setPage]=useState(1);
  const q=useQuery("/moderation/moderator/reports?page="+page+"&limit=25"+(accountId?"&account_id="+accountId:""));
  return <section className="space-y-4"><div className="flex justify-between items-center"><h1>Reports</h1><button onClick={q.reload}>Refresh</button></div>{accountId&&<button onClick={()=>go("reports")}>Show all reports</button>}<Status query={q}/>{q.result?.reports.length===0&&<p>No reports found.</p>}{q.result?.reports.map(r=><article key={r.id} className="bg-creamSoft border border-ink/15 outer-card p-4 space-y-2"><div className="flex justify-between"><span className="badge capitalize">{statusLabel(r.status)}</span><small>{date(r.created_at)}</small></div><p data-user-content>{r.chronology}</p><small>Account {r.reported_account_id.slice(0,8)} · {r.evidence.length} evidence file(s)</small><div><button onClick={()=>go("inspectReport",r.id)}>Inspect Report ›</button></div></article>)}<Paging page={page} setPage={setPage} more={q.result?.reports.length===25}/></section>
}
export function LiveNotifications({onChange}){
 const q=useQuery("/notifications?limit=50");const [show,setShow]=useState(null);
 const refresh=()=>{q.reload();onChange?.()};
 return <div className="space-y-3"><div className="actions"><Action run={()=>request("/notifications/read-all","POST",{})} onSuccess={refresh}>Read all</Action><button onClick={refresh}>Refresh</button></div><Status query={q}/>{q.result?.notifications.length===0&&<p className="text-center py-4">No notifications yet.</p>}{q.result?.notifications.map(n=><article className="border-b border-ink/15 pb-3 space-y-2" key={n.id}><button className="original-control text-left w-full" onClick={()=>setShow(show===n.id?null:n.id)}><span className={"block text-sm "+(!n.is_read?"font-bold":"font-medium")}>{n.title}</span><small>{date(n.created_at)}</small></button>{show===n.id&&<p data-user-content>{n.message}</p>}<div className="actions">{!n.is_read&&<Action run={()=>request("/notifications/"+n.id+"/read","PATCH",{})} onSuccess={refresh}>Mark Read</Action>}<Action run={()=>request("/notifications/"+n.id+"/hide","PATCH",{})} onSuccess={refresh}>Hide</Action></div></article>)}</div>
}
// Same eight categories as the catalogue, including Hobby.
const EDIT_CATEGORIES = {
  "Books": "books",
  "Lab Equipment": "lab_equipment",
  "Stationery": "stationery",
  "Apps & Software": "apps_software",
  "Electronics": "electronics",
  "Sports": "sports",
  "Dorm Needs": "dorm_needs",
  "Hobby": "hobby"
};

export function ProductManagement({product,onChange}) {
  const path = "/marketplace/products/" + product.id;
  const [editing,setEditing] = useState(false);
  const initialCategory = EDIT_CATEGORIES[product.category] ||
    (Object.values(EDIT_CATEGORIES).includes(product.category) ? product.category : "");
  const availableStock = product.stock ?? product.available_stock;

  async function save(data) {
    // Send only changed fields, so editing an image does not overwrite stock.
    const changes = {};
    if (data.name.trim() !== product.name) changes.name = data.name.trim();
    if (data.description.trim() !== product.description) changes.description = data.description.trim();
    if (data.category && data.category !== initialCategory) changes.category = data.category;
    if (Number(data.stock) !== Number(availableStock)) changes.stock = Number(data.stock);
    if (Number(data.price) !== Number(product.price)) changes.price = Number(data.price);

    // A file input with no selection produces an empty File; keep the old photo.
    if (data.file?.name) {
      if (data.file.size > 4 * 1024 * 1024) {
        throw new Error("Select a PNG/JPG/JPEG image up to 4 MiB.");
      }
      return request(path,"PATCH",imageForm(data.file,changes));
    }
    if (Object.keys(changes).length === 0) throw new Error("No changes to save.");
    return request(path,"PATCH",changes);
  }

  return (
    <section className="form-card">
      <h2>Manage listing</h2>
      <p>{availableStock} available · {product.reserved_stock} reserved</p>
      {!editing ? (
        <div className="actions">
          <button type="button" onClick={()=>setEditing(true)}>Edit Product</button>
          <Action
            confirm={product.active ? "Hide this listing?" : "Activate this listing?"}
            run={()=>request(path,product.active ? "DELETE" : "PATCH",product.active ? undefined : {active:true})}
            onSuccess={onChange}
          >
            {product.active ? "Hide Product" : "Activate Product"}
          </Action>
        </div>
      ) : (
        <Form run={save} onSuccess={()=>{setEditing(false);onChange?.()}} label="Save Changes">
          <label>Product Name
            <input name="name" defaultValue={product.name} maxLength={150} required />
          </label>
          <label>Description
            <textarea name="description" defaultValue={product.description} maxLength={2000} rows={4} required />
          </label>
          <label>Category
            <select name="category" defaultValue={initialCategory}>
              {!initialCategory && <option value="">Keep current category ({product.category})</option>}
              {Object.entries(EDIT_CATEGORIES).map(([label,code])=>
                <option key={code} value={code}>{label}</option>
              )}
            </select>
          </label>
          <div className="filters">
            <label>Available Stock
              <input name="stock" type="number" min="0" max="100000" step="1" defaultValue={availableStock} required />
            </label>
            <label>Price (IDR)
              <input name="price" type="number" min="1" max="1000000000" step="1" defaultValue={product.price} required />
            </label>
          </div>
          <label>Replace Product Photo
            <input name="file" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" />
            <small className="block muted">PNG, JPG or JPEG · up to 4 MiB. Leave empty to keep the current photo.</small>
          </label>
          <button type="button" onClick={()=>setEditing(false)}>Cancel</button>
        </Form>
      )}
    </section>
  );
}
