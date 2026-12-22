"""Audit dan validasi dataset CarDD (format YOLO) untuk proyek Nusantara Carwash."""

from __future__ import annotations

import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median
from typing import Any

from PIL import Image, ImageOps

DATASET_ROOT = Path(__file__).resolve().parent.parent / "cardd"
REPORT_DIR = Path(__file__).resolve().parent.parent / "reports"

SPLITS = ("train", "val", "test")
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
CLASS_NAMES = {
    0: "dent",
    1: "scratch",
    2: "crack",
    3: "shattered_glass",
    4: "broken_lamp",
    5: "flat_tire",
}


def sha256_file(path: Path) -> str:
    """Hitung SHA-256 hash file secara streaming."""
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def audit_split(split: str) -> tuple[dict[str, Any], dict[str, list[str]]]:
    """Audit satu split dataset (images + labels) dan kembalikan ringkasan serta map hash."""
    img_dir = DATASET_ROOT / "images" / split
    lbl_dir = DATASET_ROOT / "labels" / split

    images = {
        p.stem: p
        for p in sorted(img_dir.iterdir())
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    }
    labels = {
        p.stem: p
        for p in sorted(lbl_dir.iterdir())
        if p.is_file() and p.suffix.lower() == ".txt"
    }

    missing_labels = sorted(set(images) - set(labels))
    orphan_labels = sorted(set(labels) - set(images))

    corrupt_images: list[str] = []
    widths: list[int] = []
    heights: list[int] = []
    resolution_counter: Counter[str] = Counter()
    hash_to_files: dict[str, list[str]] = defaultdict(list)

    for stem, img_path in images.items():
        digest = sha256_file(img_path)
        hash_to_files[digest].append(f"{split}/{img_path.name}")
        try:
            with Image.open(img_path) as img:
                img = ImageOps.exif_transpose(img)
                w, h = img.size
                widths.append(w)
                heights.append(h)
                resolution_counter[f"{w}x{h}"] += 1
        except Exception as exc:  # noqa: BLE001
            corrupt_images.append(f"{img_path.name}: {exc}")

    empty_labels: list[str] = []
    invalid_lines: list[dict[str, Any]] = []
    out_of_bounds_boxes: list[dict[str, Any]] = []
    class_counts: Counter[int] = Counter()
    total_boxes = 0

    for stem, lbl_path in labels.items():
        text = lbl_path.read_text(encoding="utf-8").strip()
        if not text:
            empty_labels.append(lbl_path.name)
            continue

        for line_no, raw_line in enumerate(text.splitlines(), start=1):
            parts = raw_line.strip().split()
            if len(parts) != 5:
                invalid_lines.append(
                    {"file": lbl_path.name, "line": line_no, "reason": f"expected 5 tokens, got {len(parts)}"}
                )
                continue

            try:
                cls_id = int(parts[0])
                xc, yc, bw, bh = (float(x) for x in parts[1:])
            except ValueError:
                invalid_lines.append({"file": lbl_path.name, "line": line_no, "reason": "non-numeric values"})
                continue

            if cls_id not in CLASS_NAMES:
                invalid_lines.append({"file": lbl_path.name, "line": line_no, "reason": f"unknown class_id {cls_id}"})
                continue

            if not (0.0 <= xc <= 1.0 and 0.0 <= yc <= 1.0 and 0.0 < bw <= 1.0 and 0.0 < bh <= 1.0):
                invalid_lines.append(
                    {"file": lbl_path.name, "line": line_no, "reason": f"invalid normalized coords ({xc}, {yc}, {bw}, {bh})"}
                )
                continue

            x1, y1, x2, y2 = xc - bw / 2, yc - bh / 2, xc + bw / 2, yc + bh / 2
            if x1 < -1e-4 or y1 < -1e-4 or x2 > 1.0 + 1e-4 or y2 > 1.0 + 1e-4:
                out_of_bounds_boxes.append(
                    {"file": lbl_path.name, "line": line_no, "box": [round(v, 5) for v in (x1, y1, x2, y2)]}
                )

            class_counts[cls_id] += 1
            total_boxes += 1

    within_split_dups = {h: files for h, files in hash_to_files.items() if len(files) > 1}

    summary = {
        "image_count": len(images),
        "label_count": len(labels),
        "missing_labels": missing_labels,
        "orphan_labels": orphan_labels,
        "empty_labels_count": len(empty_labels),
        "empty_labels": empty_labels[:20],
        "corrupt_images": corrupt_images,
        "total_annotations": total_boxes,
        "class_distribution": {
            f"{cid}:{CLASS_NAMES[cid]}": class_counts.get(cid, 0) for cid in sorted(CLASS_NAMES)
        },
        "invalid_lines": invalid_lines,
        "out_of_bounds_boxes_count": len(out_of_bounds_boxes),
        "out_of_bounds_boxes_sample": out_of_bounds_boxes[:10],
        "within_split_duplicate_hashes": len(within_split_dups),
        "within_split_duplicates_sample": list(within_split_dups.values())[:10],
        "resolution": {
            "min_width": min(widths) if widths else 0,
            "max_width": max(widths) if widths else 0,
            "median_width": int(median(widths)) if widths else 0,
            "min_height": min(heights) if heights else 0,
            "max_height": max(heights) if heights else 0,
            "median_height": int(median(heights)) if heights else 0,
            "top_5_resolutions": resolution_counter.most_common(5),
        },
    }
    return summary, hash_to_files


def main() -> None:
    if not DATASET_ROOT.exists():
        raise FileNotFoundError(f"Dataset folder tidak ditemukan: {DATASET_ROOT}")

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    split_results: dict[str, Any] = {}
    global_hashes: dict[str, list[str]] = defaultdict(list)

    for split in SPLITS:
        summary, hash_map = audit_split(split)
        split_results[split] = summary
        for digest, files in hash_map.items():
            global_hashes[digest].extend(files)

    cross_split_dups = []
    for digest, files in global_hashes.items():
        splits_present = {f.split("/")[0] for f in files}
        if len(splits_present) > 1:
            cross_split_dups.append({"sha256": digest[:12], "files": files})

    total_images = sum(s["image_count"] for s in split_results.values())
    total_annotations = sum(s["total_annotations"] for s in split_results.values())
    total_class_dist = {
        f"{cid}:{CLASS_NAMES[cid]}": sum(
            split_results[sp]["class_distribution"][f"{cid}:{CLASS_NAMES[cid]}"] for sp in SPLITS
        )
        for cid in sorted(CLASS_NAMES)
    }

    report = {
        "dataset_root": str(DATASET_ROOT),
        "total_images": total_images,
        "total_annotations": total_annotations,
        "total_class_distribution": total_class_dist,
        "cross_split_duplicates_count": len(cross_split_dups),
        "cross_split_duplicates": cross_split_dups[:20],
        "splits": split_results,
    }

    json_path = REPORT_DIR / "dataset_audit.json"
    json_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    # Ringkasan Markdown
    lines = [
        "# Laporan Audit Dataset CarDD",
        "",
        f"- **Lokasi dataset:** `{DATASET_ROOT}`",
        f"- **Total gambar:** {total_images}",
        f"- **Total anotasi bounding box:** {total_annotations}",
        f"- **Duplikasi lintas-split (SHA-256):** {len(cross_split_dups)}",
        "",
        "## Ringkasan per Split",
        "",
        "| Split | Gambar | Label | Anotasi | Label Kosong | Gambar Korup | Duplikat Internal | Resolusi Median |",
        "|---|---:|---:|---:|---:|---:|---:|---|",
    ]
    for sp in SPLITS:
        s = split_results[sp]
        res = s["resolution"]
        lines.append(
            f"| {sp} | {s['image_count']} | {s['label_count']} | {s['total_annotations']} | "
            f"{s['empty_labels_count']} | {len(s['corrupt_images'])} | {s['within_split_duplicate_hashes']} | "
            f"{res['median_width']}x{res['median_height']} |"
        )

    lines.extend(["", "## Distribusi Kelas Total", "", "| Class ID | Nama Kelas | Jumlah |", "|---:|---|---:|"])
    for key, val in total_class_dist.items():
        cid, cname = key.split(":", 1)
        lines.append(f"| {cid} | `{cname}` | {val} |")

    md_path = REPORT_DIR / "dataset_audit.md"
    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"Audit selesai! Laporan disimpan di {json_path} dan {md_path}")
    print(f"Total gambar: {total_images} | Total anotasi: {total_annotations}")
    print(f"Duplikasi lintas-split: {len(cross_split_dups)}")
    for sp in SPLITS:
        s = split_results[sp]
        print(
            f"  - {sp}: {s['image_count']} img, {s['total_annotations']} box, "
            f"missing_lbl={len(s['missing_labels'])}, orphan_lbl={len(s['orphan_labels'])}, "
            f"invalid_lines={len(s['invalid_lines'])}, oob={s['out_of_bounds_boxes_count']}, "
            f"corrupt={len(s['corrupt_images'])}, dup_internal={s['within_split_duplicate_hashes']}"
        )


if __name__ == "__main__":
    main()
