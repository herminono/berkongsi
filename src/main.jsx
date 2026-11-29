import React,{useState,useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {getSession,subscribe,logout} from './api.js';
import Auth,{Account} from './Auth.jsx';
import {Explore,Cart,Checkout,Merchant,Products,Payments,Orders,Order} from './Marketplace.jsx';
import {Reviews,Report,MyReports,Moderator,InspectReport,Audit,Disputes,AccountReviews,IdentityOrders,Notifications} from './Moderation.jsx';
import './styles.css';

function App(){
    const session=useSyncExternalStore(subscribe,getSession),user=session?.user;
    const [page,setPage]=useState({name:"explore"}),[error,setError]=useState("");
    function go(name,data){setPage({name,data});window.scrollTo(0,0)}
    async function signOut(){go("explore");try{await logout()}catch{setError("Signed out locally; server revocation could not be confirmed.")}}
    const publicPages=["explore","login","register","forgot","merchantReviews"];
    const buyerPages=["cart","wishlist","checkout"];
    const merchantPages=["merchant","products","payments"];
    const modPages=["moderator","inspectReport","audit","disputes","accountReviews","identityOrders"];
    const commonPages=["account","notifications","orders","order","reviews","report","reports"];
    const allowed=publicPages.includes(page.name)||!!user&&(commonPages.includes(page.name)||user.role==="buyer"&&buyerPages.includes(page.name)||user.role==="merchant"&&merchantPages.includes(page.name)||user.role==="moderator"&&modPages.includes(page.name));
    let content;
    if(!allowed) content=<Auth mode="login" go={go}/>;
    else switch(page.name){
        case "login":case "register":case "forgot":content=user?<Account user={user} onSignOut={signOut}/>:<Auth key={page.name} mode={page.name} go={go}/>;break;
        case "cart":content=<Cart go={go}/>;break;
        case "wishlist":content=<Cart go={go} wishlist/>;break;
        case "checkout":content=<Checkout items={page.data} go={go}/>;break;
        case "merchant":content=<Merchant go={go}/>;break;
        case "products":content=<Products/>;break;
        case "payments":content=<Payments/>;break;
        case "orders":content=user.role==="moderator"?<Disputes go={go}/>:<Orders go={go}/>;break;
        case "order":content=<Order id={page.data} user={user} go={go}/>;break;
        case "reviews":content=user.role==="moderator"?<Moderator go={go}/>:<Reviews go={go}/>;break;
        case "merchantReviews":content=<Reviews merchantId={page.data} go={go}/>;break;
        case "report":content=<Report target={page.data} go={go}/>;break;
        case "reports":content=<MyReports/>;break;
        case "moderator":content=<Moderator go={go}/>;break;
        case "inspectReport":content=<InspectReport id={page.data}/>;break;
        case "accountReviews":content=<AccountReviews id={page.data}/>;break;
        case "identityOrders":content=<IdentityOrders id={page.data} go={go}/>;break;
        case "audit":content=<Audit/>;break;
        case "disputes":content=<Disputes go={go}/>;break;
        case "notifications":content=<Notifications/>;break;
        case "account":content=<Account user={user} onSignOut={signOut}/>;break;
        default:content=<Explore user={user} go={go}/>;
    }
    const nav=(label,name)=><button key={name} className={page.name===name?"nav active":"nav"} onClick={()=>go(name)}>{label}</button>;
    return <><header><button className="brand" onClick={()=>go("explore")}>berkongsi<span>.</span></button><nav>{nav("Explore","explore")}{!user&&<>{nav("Sign in","login")}{nav("Join","register")}</>}{user?.role==="buyer"&&<>{nav("Cart","cart")}{nav("Wishlist","wishlist")}</>}{user?.role==="merchant"&&<>{nav("Dashboard","merchant")}{nav("Products","products")}{nav("Payments","payments")}</>}{user&&user.role!=="moderator"&&<>{nav("Orders","orders")}{nav("Reputation","reviews")}{nav("Reports","reports")}</>}{user?.role==="moderator"&&<>{nav("Moderator","moderator")}{nav("Disputes","disputes")}{nav("Audit","audit")}</>}{user&&<>{nav("Notifications","notifications")}{nav("Account","account")}<button className="nav" onClick={signOut}>Sign out</button></>}</nav></header><main key={user?.id||"guest"}>{error&&<div role="alert" className="notice">{error}<button onClick={()=>setError("")}>Dismiss</button></div>}{content}</main><footer>Berkongsi · Campus community marketplace · 2026</footer></>
}
createRoot(document.getElementById("root")).render(<App/>);
