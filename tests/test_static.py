"""Pemeriksaan source tanpa membutuhkan package backend eksternal."""
import ast  # Pemeriksaan syntax.
import json  # Manifest.
import unittest  # Framework standar.
from pathlib import Path  # Root.

ROOT=Path(__file__).resolve().parents[1]  # Root.
class SourceChecks(unittest.TestCase):  # Pengujian source.
    def test_python_parses(self):  # Memastikan semua source bisa diparse.
        for path in ROOT.rglob("*.py"):  # Seluruh Python.
            if ".venv" not in path.parts:  # Abaikan dependency.
                ast.parse(path.read_text(encoding="utf-8"),filename=str(path))  # Validasi syntax.
    def test_no_internal_gateway_route(self):  # Isolasi endpoint internal.
        routes=json.loads((ROOT/"api_gateway/routes.json").read_text())  # Manifest.
        for entry in routes:  # Periksa route.
            self.assertNotIn("internal",entry["rule"].split("/"))  # Tidak ada internal.
    def test_unique_route_signature(self):  # Memeriksa duplikasi route.
        routes=json.loads((ROOT/"api_gateway/routes.json").read_text())  # Manifest.
        signatures=[(m,r["rule"]) for r in routes for m in r["methods"]]  # Pasangan.
        self.assertEqual(len(signatures),len(set(signatures)))  # Unik.
    def test_example_contains_no_private_key(self):  # Secret tidak dibundel.
        self.assertNotIn("BEGIN PRIVATE KEY",(ROOT/".env.example").read_text())  # Tidak ada PEM.

if __name__=="__main__":  # Run langsung.
    unittest.main()  # Jalankan.
