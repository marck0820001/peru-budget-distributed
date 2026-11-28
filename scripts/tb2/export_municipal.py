#!/usr/bin/env python3
"""Export PC3 municipal model + audited MEF profiles for TB2 Go API.

Requires only the standard library. Runs AFTER feature_engineering.py and
`go run ./cmd/trainer -k 3 -workers 4 -seed 42 -out data/processed/kmeans_go/k3`.
It never trains with, or mixes, the PC4 3.64M budget-line centroids.
"""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path


def load_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--features-dir", default="data/processed/features_mef")
    parser.add_argument("--model-dir", default="data/processed/kmeans_go/k3")
    parser.add_argument("--out", default="data/samples/tb2/municipal_profiles.json")
    a = parser.parse_args()
    feature_dir, model_dir = Path(a.features_dir), Path(a.model_dir)
    audit = load_csv(feature_dir / "municipality_features_audit.csv")
    keys = load_csv(feature_dir / "kmeans_keys.csv")
    assigned = load_csv(model_dir / "assignments.csv")
    transformer = json.loads((feature_dir / "feature_transformer.json").read_text(encoding="utf-8"))
    report = json.loads((model_dir / "training_report.json").read_text(encoding="utf-8"))
    training = report["training"]
    assert int(report["k"]) == 3 and int(report["seed"]) == 42, "Se requiere K3 seed42 municipal"
    assert len(keys) == len(assigned) == 3783 == report["dataset_rows"], "Filas de modelo desalineadas"
    lookup = {(r["ano_eje"], r["sec_ejec"]): r for r in audit if r["eligible"] == "1"}
    assert len(lookup) == len(keys), "Auditoría sin 3783 elegibles"
    profiles = []
    for key, cluster_row in zip(keys, assigned):
        row_key = (key["ano_eje"], key["sec_ejec"])
        assert row_key == (cluster_row["ano_eje"], cluster_row["sec_ejec"]), "Asignaciones y claves desalineadas"
        original = lookup[row_key]
        profiles.append({
            "year": int(row_key[0]), "code": row_key[1],
            "department": key["departamento"], "name": key["ejecutora_nombre"],
            "cluster": int(cluster_row["cluster"]),
            "distance": float(cluster_row["distancia_centroide"]),
            "pia": float(original["pia_soles"]),
            "pim": float(original["pim_soles"]),
            "devengado": float(original["devengado_soles"]),
            "execution_rate": float(original["tasa_ejecucion"]),
            "project_share": float(original["participacion_devengado_proyectos"]),
            "q4_share": float(original["concentracion_q4"]),
            "monthly_cv": float(original["cv_devengado_mensual"]),
            "modification": float(original["modificacion_log_pim_pia"]),
        })
    sizes = Counter(p["cluster"] for p in profiles)
    assert [sizes[i] for i in range(3)] == training["cluster_sizes"]
    meta = [
        ("Ejecución cercana al perfil central", "Patrón de ejecución y ritmo mensual próximos al comportamiento central de la muestra."),
        ("Concentración al cierre y variabilidad", "Mayor concentración del devengado al final del año y mayor variabilidad mensual; requiere análisis contextual."),
        ("Ejecución baja y modificación alta", "Menor tasa de ejecución y mayor modificación relativa del presupuesto; indicador para priorizar revisión."),
    ]
    model = {
        "k": 3, "seed": 42, "rows": 3783,
        "iterations": training["iterations"], "inertia": training["inertia"],
        "converged": training["converged"],
        "features": transformer["features"], "centroids": training["centroids"],
        "transformer": transformer["parameters"],
        "clusters": [{"id": i, "name": meta[i][0], "count": sizes[i], "description": meta[i][1]} for i in range(3)],
        "source": "MEF Gasto Devengado 2024–2025; PC3 feature_engineering + cmd/trainer Go K=3 seed=42",
        "unit": "perfil municipal-ejecutora-año; NO línea presupuestaria",
        "warning": "Los clústeres son descriptivos y no prueban mala gestión, corrupción ni causalidad.",
    }
    output = Path(a.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"model": model, "profiles": profiles}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Exportados {len(profiles)} perfiles de MEF a {output}. Clusters: {[sizes[i] for i in range(3)]}")


if __name__ == "__main__":
    main()
