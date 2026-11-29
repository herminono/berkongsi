"""Menghasilkan kandidat allowlist dari deklarasi Blueprint (tidak mengimpor aplikasi)."""
import ast  # Parse source tanpa mengeksekusi.
import json  # JSON manifest.
from pathlib import Path  # Path.

ROOT=Path(__file__).resolve().parents[1]  # Root.
SERVICES={"auth_service":"auth","marketplace_service":"marketplace","reputation_service":"reputation","moderation_service":"moderation","notification_service":"notifications"}  # Service mapping.
result=[]  # Route publik.
all_routes=[]  # Inventaris dokumentasi.
for directory,service in SERVICES.items():  # Per service.
    all_routes.append({"service":service,"method":"GET","rule":"/health","visibility":"local"})  # Health lokal.
    for path in sorted((ROOT/directory).glob("*.py")):  # Source service.
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):  # Parse AST.
            if not isinstance(node,ast.FunctionDef):  # Hanya fungsi.
                continue  # Lewati.
            for decorator in node.decorator_list:  # Decorator fungsi.
                if not isinstance(decorator,ast.Call) or not isinstance(decorator.func,ast.Attribute) or decorator.func.attr not in {"get","post","patch","put","delete"}:  # Deklarasi route.
                    continue  # Lewati.
                rule=ast.literal_eval(decorator.args[0])  # Path literal.
                method=decorator.func.attr.upper()  # Method.
                private="internal" in rule.split("/")  # Internal.
                all_routes.append({"service":service,"method":method,"rule":rule,"visibility":"internal" if private else "gateway"})  # Dokumentasi.
                if not private:  # Publik.
                    result.append({"service":service,"rule":rule,"methods":[method]})  # Kandidat allowlist.
(ROOT/"api_gateway"/"routes.candidate.json").write_text(json.dumps(result,indent=2),encoding="utf-8")  # Kandidat.
all_routes.append({"service":"gateway","method":"GET","rule":"/health","visibility":"gateway"})  # Gateway health.
lines=["# Inventaris endpoint Berkongsi","","Dihasilkan dari deklarasi route Python. Health lokal tidak diproksi.","","| Service | Method | Path | Akses |","|---|---|---|---|"]  # Header Markdown.
lines.extend(f"| {r['service']} | {r['method']} | `{r['rule']}` | {r['visibility']} |" for r in all_routes)  # Baris endpoint.
lines.extend(["",f"Total: **{len(all_routes)}** deklarasi method/path termasuk health check. OPTIONS CORS dan HEAD otomatis tidak dihitung."])  # Total.
(ROOT/"docs"/"ENDPOINTS.md").write_text("\n".join(lines)+"\n",encoding="utf-8")  # Dokumentasi.
print(f"{len(result)} public routes, {len(all_routes)} total declarations")  # Ringkasan.
