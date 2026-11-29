"""Gateway allowlist: menyaring method, path, header, body, dan origin."""
import os  # Environment.
import re  # Validasi URL.
import json  # Membaca manifest.
import time  # Durasi.
from uuid import uuid4  # Request ID.
from urllib.parse import urlsplit  # Validasi base URL.
import requests  # HTTP upstream.
from flask import Flask,request,jsonify,Response,g,send_file  # Flask dan respons file.
from flask_limiter import Limiter  # Rate limiter.
from flask_limiter.util import get_remote_address  # IP koneksi.
from werkzeug.routing import Map,Rule,RequestRedirect  # Router.
from werkzeug.exceptions import HTTPException  # HTTP error.
from common.core import ROOT,PORTS,APIError,require  # Konfigurasi bersama.

from common.storage import authorized_local_path, authorize_media, storage_mode  # Verifikasi tautan gambar lokal.

def create_app(test_config=None):  # Factory gateway.
    app=Flask("gateway",static_folder=None)  # Aplikasi.
    app.config.update(MAX_CONTENT_LENGTH=6*1024*1024,RATELIMIT_STORAGE_URI=os.getenv("RATELIMIT_STORAGE_URI","memory://"))  # Batas body.
    if test_config:  # Konfigurasi testing.
        app.config.update(test_config)  # Override.
    origins=set(os.getenv("FRONTEND_ORIGINS","http://localhost:5173,http://127.0.0.1:5173").split(","))  # Origin exact.
    endpoints=json.loads((ROOT/"api_gateway"/"routes.json").read_text())  # Allowlist reviewed.
    rules=[]  # Router.
    for i,entry in enumerate(endpoints):  # Memeriksa manifest.
        require(entry["service"] in PORTS and entry["rule"].split("/")[1]==entry["service"] and "internal" not in entry["rule"].lower().split("/") and "<path:" not in entry["rule"],"Invalid manifest",500)  # Menolak route privat.
        rules.append(Rule(entry["rule"],methods=entry["methods"],endpoint=str(i)))  # Rule.
    router=Map(rules,strict_slashes=True,merge_slashes=False)  # Matching route.
    keys={s:os.getenv(f"{s.upper()}_GATEWAY_KEY","") for s in PORTS}  # Key.
    require(all(len(k)>=32 for k in keys.values()) and len(set(keys.values()))==len(keys) and os.getenv("INTERNAL_API_KEY") not in keys.values(),"Configure gateway keys.",500)  # Validasi.
    urls={s:os.getenv(f"{s.upper()}_SERVICE_URL",f"http://127.0.0.1:{port}") for s,port in PORTS.items()}  # URL tetap.
    for url in urls.values():  # Memeriksa URL.
        u=urlsplit(url)  # Parse.
        require(u.scheme in {"http","https"} and u.hostname and not u.username and not u.password and not u.query and not u.fragment and u.path in {"","/"},"Invalid service URL.",500)  # Validasi.
    @app.before_request  # Persiapan.
    def prepare():  # Memeriksa source.
        g.request_id=str(uuid4())  # ID.
        g.started=time.monotonic()  # Timestamp.
        require(not request.headers.get("Origin") or request.headers["Origin"] in origins,"Origin not allowed.",403)  # CORS.
        require(not any(x in request.headers for x in ("X-Internal-Key","X-Gateway-Key")),"Forbidden header.",403)  # Mencegah spoof.
    Limiter(key_func=get_remote_address,app=app,default_limits=["120 per minute"])  # Limit.
    @app.after_request  # Header response.
    def headers(response):  # Mengatur CORS.
        origin=request.headers.get("Origin")  # Origin.
        if origin in origins:  # Origin terdaftar.
            response.headers["Access-Control-Allow-Origin"]=origin  # CORS exact.
            response.headers["Access-Control-Expose-Headers"]="X-Request-ID, Retry-After"  # Expose.
        response.vary.add("Origin")  # Cache.
        response.headers["Cache-Control"]="no-store"  # Hindari cache.
        response.headers["X-Content-Type-Options"]="nosniff"  # MIME sniffing.
        response.headers["Referrer-Policy"]="no-referrer"  # Referrer.
        response.headers["X-Request-ID"]=getattr(g,"request_id",str(uuid4()))  # ID.
        return response  # Response.
    @app.errorhandler(APIError)  # Error gateway.
    def error(e):  # JSON.
        return jsonify(message=str(e)),e.status  # Respons.
    @app.errorhandler(HTTPException)  # HTTP error.
    def http_error(e):  # Respons JSON.
        r=e.get_response()  # Header asli.
        r.set_data(app.json.dumps({"message":e.name}))  # Body.
        r.content_type="application/json"  # MIME.
        return r  # Respons.
    @app.errorhandler(Exception)  # Error tak terduga.
    def unexpected(e):  # Menolak detail internal.
        app.logger.error("Gateway error: %s",type(e).__name__)  # Log.
        return jsonify(message="Gateway error."),500  # Respons.
    @app.get("/health")  # Health.
    def health():  # Liveness.
        return jsonify(service="api_gateway",status="ok")  # Respons.
    @app.get("/media/<prefix>/<filename>")  # Tautan gambar lokal yang ditandatangani.
    def media(prefix, filename):  # Membaca gambar tanpa membuka folder privat.
        require(len(request.query_string) <= 256 and set(request.args) == {"expires", "signature"} and all(len(request.args.getlist(k)) == 1 for k in request.args), "Invalid image link.", 403)  # Tolak query tidak dikenal atau duplikat.
        key = f"{prefix}/{filename}"  # Object key.
        if storage_mode() == "postgres":  # Mode serverless.
            from common.media_db import load  # Baca database media.
            authorize_media(key, request.args.get("expires"), request.args.get("signature"))  # Validasi sebelum query.
            return Response(load(key), mimetype="image/jpeg")  # JPEG privat; after_request menonaktifkan cache.
        path = authorized_local_path(key, request.args.get("expires"), request.args.get("signature"))  # Verifikasi batas waktu dan HMAC.
        return send_file(path, mimetype="image/jpeg", conditional=False, etag=False, max_age=0)  # Hanya gambar JPEG, tanpa cache.
    @app.route("/<path:resource>",methods=["GET","POST","PATCH","PUT","DELETE","OPTIONS"],provide_automatic_options=False)  # Pintu masuk publik.
    def proxy(resource):  # Proxy allowlisted.
        path=request.path  # Path decoded.
        require(re.fullmatch(r"/[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/?",path) is not None,"Invalid path.")  # Validasi.
        require("internal" not in path.lower().split("/"),"Not found.",404)  # Blok internal.
        method=request.headers.get("Access-Control-Request-Method","").upper() if request.method=="OPTIONS" else request.method  # Method.
        require(method in {"GET","POST","PATCH","PUT","DELETE"},"Method not allowed.",405)  # Allowlist.
        try:  # Mencocokkan route.
            endpoint,_=router.bind("gateway.local").match(path_info=path,method=method)  # Routing.
        except RequestRedirect:  # Tidak mengikuti redirect.
            raise APIError("Not found.",404) from None  # Menolak.
        if request.method=="OPTIONS":  # Preflight.
            require(request.headers.get("Origin") in origins,"Origin not allowed.",403)  # Origin.
            requested={x.strip().lower() for x in request.headers.get("Access-Control-Request-Headers","").split(",") if x.strip()}  # Header.
            require(requested<={"authorization","content-type","accept"},"Forbidden header.",403)  # Header allowlist.
            return Response(status=204,headers={"Access-Control-Allow-Methods":method,"Access-Control-Allow-Headers":"Authorization, Content-Type, Accept","Access-Control-Max-Age":"600"})  # Preflight.
        service=endpoints[int(endpoint)]["service"]  # Service.
        require(len(request.query_string)<=4096 and len(list(request.args.items(multi=True)))<=50,"Query too large.")  # Batas query.
        require(request.headers.get("Content-Encoding","identity").lower()=="identity","Unsupported encoding.",415)  # Tolak kompresi.
        if request.mimetype!="multipart/form-data":  # Batas JSON.
            request.max_content_length=65536  # 64 KiB.
        payload=request.get_data(cache=False)  # Body mentah.
        require(not payload or (method!="GET" and (request.is_json or request.mimetype=="multipart/form-data")),"Unsupported media.",415)  # MIME.
        forwarded={"Accept":"application/json","Accept-Encoding":"identity","X-Gateway-Key":keys[service],"X-Gateway-Client-IP":request.remote_addr or "0.0.0.0","X-Request-ID":g.request_id}  # Header terpercaya.
        for name in ("Authorization","Content-Type"):  # Header yang boleh diteruskan.
            value=request.headers.get(name)  # Nilai.
            if value:  # Jika tersedia.
                require(len(value)<=8192,"Header too large.")  # Batas.
                forwarded[name]=value  # Forward.
        try:  # HTTP upstream.
            with requests.Session() as session:  # Session.
                session.trust_env=False  # Tidak memakai proxy env.
                with session.request(method,urls[service].rstrip("/")+path,params=list(request.args.items(multi=True)),data=payload or None,headers=forwarded,timeout=(3,90 if path in {"/auth/otp/request","/auth/forgot-password"} else 30),allow_redirects=False,stream=True) as r:  # Request.
                    if r.status_code >= 500:  # Catat upstream gagal.
                        app.logger.warning("Upstream failure: %s HTTP %d", service, r.status_code)  # Tidak mencetak body.
                    require(not 300<=r.status_code<400 and r.status_code<500,"Service unavailable.",502 if r.status_code!=503 else 503)  # Sanitasi.
                    if r.status_code==204:  # No content.
                        return Response(status=204)  # Respons kosong.
                    require(r.headers.get("Content-Type","").split(";")[0]=="application/json","Invalid service response.",502)  # JSON.
                    data=bytearray()  # Buffer.
                    for chunk in r.iter_content(16384):  # Streaming.
                        require(len(data)+len(chunk)<=4*1024*1024,"Response too large.",502)  # Batas.
                        data.extend(chunk)  # Menambahkan.
                    response=Response(bytes(data),status=r.status_code,mimetype="application/json")  # Respons.
                    if r.headers.get("Retry-After"):  # Rate limit.
                        response.headers["Retry-After"]=r.headers["Retry-After"]  # Forward.
                    return response  # Respons.
        except requests.Timeout:  # Timeout.
            raise APIError("Service timed out.",504) from None  # Error.
        except requests.RequestException:  # Kegagalan koneksi.
            raise APIError("Service unavailable.",502) from None  # Error.
    return app  # Factory.
