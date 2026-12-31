#!/usr/bin/env python3
"""Fail-closed structural gate for creative decision records; no external calls."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
from datetime import datetime, timezone

PLACEHOLDERS = {"", "todo", "tbd", "n/a", "?", "placeholder", "preencher", "a definir", "não avaliado"}
def norm(value):
    return " ".join(str(value).casefold().split())
def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()
def stable_hash(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()
class Gate:
    def __init__(self, root):
        self.root = root.resolve()
        self.errors = []
    def reject(self, message):
        self.errors.append(message)
    def obj(self, value, label):
        if not isinstance(value, dict):
            self.reject(label + ": objeto obrigatório")
            return {}
        return value
    def seq(self, value, label, minimum=1):
        if not isinstance(value, list) or len(value) < minimum:
            self.reject(f"{label}: requer lista com {minimum} ou mais entrada(s)")
            return []
        return value
    def field(self, value, label):
        if not isinstance(value, str) or norm(value) in PLACEHOLDERS:
            self.reject(label + ": texto específico obrigatório")
            return ""
        return value.strip()
    def fields(self, obj, fields, label):
        for field in fields:
            self.field(obj.get(field), label + "." + field)
    def file(self, name, label, expected=None):
        if not self.field(name, label):
            return None
        source = Path(name)
        if source.is_absolute():
            self.reject(label + ": use caminho relativo ao projeto")
            return None
        path = (self.root / source).resolve()
        if not path.is_relative_to(self.root):
            self.reject(label + ": fora da raiz")
            return None
        if not path.is_file() or path.stat().st_size <= 0:
            self.reject(label + ": arquivo ausente ou vazio")
            return None
        if expected is not None:
            if not isinstance(expected, str) or len(expected) != 64 or digest(path) != expected.lower():
                self.reject(label + ": SHA256 ausente/incorreto; evidência alterada")
        return path
    def unique(self, vals, label):
        normalized = [norm(v) for v in vals if v]
        if len(normalized) != len(set(normalized)):
            self.reject(label + ": valores repetidos")
    def plan(self, plan):
        self.fields(plan, ("scope", "intent", "player_experience", "gap", "thesis", "tradeoff", "budget", "stop_condition", "out_of_scope", "baseline"), "plan")
        mode = plan.get("mode")
        if mode not in {"creative", "restricted"}:
            self.reject("plan.mode: creative ou restricted")
        sources = self.seq(plan.get("sources"), "plan.sources")
        source_ids = []
        source_paths = set()
        for i, item in enumerate(sources):
            label = f"sources[{i}]"
            item = self.obj(item, label)
            self.fields(item, ("id", "path", "anchor", "fact"), label)
            source_ids.append(item.get("id", ""))
            if item.get("kind") not in {"user", "approved", "current", "reference", "inference"}:
                self.reject(label + ".kind: tipo de procedência inválido")
            src = self.file(item.get("path"), label + ".path")
            if src:
                source_paths.add(src)
        self.unique(source_ids, "sources.id")
        requirements = self.seq(plan.get("requirements"), "plan.requirements")
        req_ids = []
        for i, item in enumerate(requirements):
            label = f"requirements[{i}]"
            item = self.obj(item, label)
            self.fields(item, ("id", "source", "rule", "test"), label)
            req_ids.append(item.get("id", ""))
            if item.get("source") not in source_ids:
                self.reject(label + ": fonte não registrada")
        self.unique(req_ids, "requirements.id")
        alternatives = self.seq(plan.get("alternatives"), "plan.alternatives", 3 if mode == "creative" else 1)
        alt_ids, mechanisms = [], []
        for i, item in enumerate(alternatives):
            label = f"alternatives[{i}]"
            item = self.obj(item, label)
            self.fields(item, ("id", "mechanism", "action", "state", "feedback", "consequence", "premise_link", "cost_risk", "falsifier", "decision_reason"), label)
            alt_ids.append(item.get("id", ""))
            mechanisms.append(item.get("mechanism", ""))
        self.unique(alt_ids, "alternatives.id")
        self.unique(mechanisms, "alternatives.mechanism")
        if plan.get("selected") not in alt_ids:
            self.reject("plan.selected: alternativa inexistente")
        if plan.get("baseline_id") not in alt_ids:
            self.reject("plan.baseline_id: alternativa literal inexistente")
        if mode == "creative":
            if plan.get("selected") == plan.get("baseline_id"):
                self.reject("creative: baseline não é contribuição; reformule ou declare execução restrita")
            self.fields(self.obj(plan.get("contribution"), "contribution"),
                        ("gap", "delta", "identity_test", "observable_consequence", "scope_bound"), "contribution")
        else:
            self.field(plan.get("restricted_reason"), "restricted_reason")
        criteria = self.seq(plan.get("criteria"), "plan.criteria", 3 if mode == "creative" else 1)
        ids, kinds, covered = [], [], set()
        for i, item in enumerate(criteria):
            label = f"criteria[{i}]"
            item = self.obj(item, label)
            self.fields(item, ("id", "kind", "scenario", "expected", "fail_if", "method"), label)
            ids.append(item.get("id", ""))
            if item.get("kind") not in {"requirement","experience","delta","adversarial","regression","other"}:
                self.reject(label + ".kind inválido")
            if item.get("required") is not True and item.get("required") is not False:
                self.reject(label + ".required: booleano obrigatório")
            if item.get("required") is True:
                kinds.append(item.get("kind", ""))
                covers = item.get("covers")
                if not isinstance(covers, list):
                    self.reject(label + ".covers: lista obrigatória")
                else:
                    for ref in covers:
                        if ref not in req_ids:
                            self.reject(label + ": requisito inexistente")
                        elif item.get("kind") in {"requirement","experience","regression","adversarial"}:
                            covered.add(ref)
        self.unique(ids, "criteria.id")
        for req in req_ids:
            if req not in covered:
                self.reject(f"requisito {req}: sem critério obrigatório")
        expected = {"experience","delta","adversarial"} if mode == "creative" else {"requirement"}
        for kind in expected:
            if kind not in kinds:
                self.reject("critério obrigatório ausente: " + kind)
        return source_paths, criteria
    def closure(self, data, plan, criteria, source_paths, record, stamp):
        run = self.obj(data.get("result"), "result")
        self.fields(run, ("implemented", "critique", "iteration", "reviewer", "review_limits"), "result")
        if run.get("review_type") not in {"independent", "self_review", "human"}:
            self.reject("result.review_type inválido")
        if run.get("status") != "complete":
            self.reject("rodada parcial/pausada ou sem estado complete")
        evidence_paths = set()
        if not stamp.is_file():
            self.reject("carimbo pre ausente")
        else:
            try:
                saved = json.loads(stamp.read_text(encoding="utf-8-sig"))
                if saved.get("plan_sha256") != stable_hash(plan):
                    self.reject("plano mudou desde pre; rever decisão e validar pre novamente antes de implementar")
            except (OSError, ValueError, AttributeError):
                self.reject("carimbo pre ilegível")
        evaluations = self.seq(run.get("evaluations"), "result.evaluations")
        by_id = {}
        for i, item in enumerate(evaluations):
            label = f"evaluations[{i}]"
            item = self.obj(item, label)
            ident = self.field(item.get("id"), label + ".id")
            if ident in by_id:
                self.reject(label + ": critério duplicado")
            by_id[ident] = item
            if item.get("status") not in {"pass", "fail", "not_evaluated", "cut"}:
                self.reject(label + ".status inválido")
            self.fields(item, ("observed", "method"), label)
            if item.get("status") == "pass":
                proofs = self.seq(item.get("evidence"), label + ".evidence", 2 if any(c.get("id")==ident and c.get("kind")=="delta" for c in criteria) else 1)
                paths = []
                for k, proof in enumerate(proofs):
                    proof_label = f"{label}.evidence[{k}]"
                    proof = self.obj(proof, proof_label)
                    self.fields(proof, ("path", "sha256", "locator", "type"), proof_label)
                    p = self.file(proof.get("path"), proof_label + ".path", proof.get("sha256", ""))
                    if p:
                        if p in source_paths or p in {record,stamp}:
                            self.reject(proof_label + ": o plano/fonte/carimbo não é prova do resultado")
                        paths.append(str(p))
                        evidence_paths.add(p)
                self.unique(paths, label + ".evidence paths")
            else:
                self.field(item.get("reason"), label + ".reason")
        for criterion in criteria:
            ident = criterion.get("id")
            item = by_id.get(ident)
            if item is None:
                self.reject(f"critério {ident}: não avaliado")
                continue
            if criterion.get("required") and item.get("status") != "pass":
                self.reject(f"critério obrigatório {ident}: {item.get('status')}")
            if item.get("status") == "pass" and norm(item.get("method")) != norm(criterion.get("method")):
                self.reject(f"critério {ident}: método diverge do plano; conferir pre e reavaliar")
        if set(by_id) - {c.get("id") for c in criteria}:
            self.reject("result.evaluations contém critérios não previstos")
        if not evidence_paths:
            self.reject("nenhuma prova do resultado foi verificada")
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["pre","close"])
    parser.add_argument("record", type=Path)
    parser.add_argument("--root", type=Path, required=True)
    args = parser.parse_args()
    record = args.record.resolve()
    root = args.root.resolve()
    if not record.is_relative_to(root):
        print("BLOCKED: registro deve ficar na raiz do projeto ou subpasta"); return 2
    stamp = record.with_suffix(record.suffix + ".pre.json")
    try:
        data = json.loads(record.read_text(encoding="utf-8-sig"))
        gate = Gate(root)
        data = gate.obj(data, "record")
        if data.get("schema") != 1:
            gate.reject("schema: 1 obrigatório")
        plan = gate.obj(data.get("plan"), "plan")
        source_paths, criteria = gate.plan(plan)
        if args.phase == "close" and not gate.errors:
            gate.closure(data, plan, criteria, source_paths, record, stamp)
        if gate.errors:
            print("BLOCKED (" + args.phase + "):")
            for error in gate.errors: print(" - " + error)
            return 1
        if args.phase == "pre":
            stamp.write_text(json.dumps({"plan_sha256": stable_hash(plan), "checked_utc": datetime.now(timezone.utc).isoformat()}, indent=2), encoding="utf-8")
            print("PRE STRUCTURAL PASS: " + str(stamp))
        else:
            print("CLOSE STRUCTURAL PASS: evidências e estados consistentes; qualidade semântica depende de revisão real")
        return 0
    except (OSError, ValueError, TypeError, AttributeError) as exc:
        print("BLOCKED: " + str(exc)); return 2
if __name__ == "__main__":
    sys.exit(main())

