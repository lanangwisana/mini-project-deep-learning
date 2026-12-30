"""
Augmentasi Kondisi Carwash untuk Dataset CarDD (Format YOLO).

Efek yang ditambahkan (hanya pada split `train`):
1. Silau / pantulan cahaya (glare / specular highlight)
2. Percikan / tetesan air (water droplets / splash)
3. Perubahan pencahayaan (brightness / contrast)
4. Sedikit blur (Gaussian atau motion blur)

Keempat efek menjaga geometri gambar tetap sama sehingga file label YOLO (.txt)
tidak berubah dan tetap akurat. Split `val` dan `test` disalin apa adanya tanpa
augmentasi agar evaluasi tetap objektif.

Contoh pemakaian (lokal / Google Colab):
    python scripts/augmentasi.py \
        --src /content/cardd_data/cardd \
        --dst /content/cardd_aug \
        --copies 1 \
        --seed 42 \
        --preview /content/preview_augmentasi.jpg
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path
from typing import Tuple

import cv2
import numpy as np

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

CARDD_CLASSES = {
    0: "dent",
    1: "scratch",
    2: "crack",
    3: "shattered_glass",
    4: "broken_lamp",
    5: "flat_tire",
}


def add_glare(img: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    h, w = img.shape[:2]
    overlay = np.zeros((h, w), dtype=np.float32)

    num_spots = int(rng.integers(1, 3))
    for _ in range(num_spots):
        cx = int(rng.uniform(0.15, 0.85) * w)
        cy = int(rng.uniform(0.10, 0.70) * h)
        rx = int(rng.uniform(0.10, 0.28) * w)
        ry = int(rng.uniform(0.06, 0.18) * h)
        angle = float(rng.uniform(-35, 35))
        intensity = float(rng.uniform(0.25, 0.55))

        spot = np.zeros((h, w), dtype=np.float32)
        cv2.ellipse(spot, (cx, cy), (rx, ry), angle, 0, 360, intensity, -1)
        ksize = int(min(h, w) * 0.12) | 1
        ksize = max(ksize, 15)
        spot = cv2.GaussianBlur(spot, (ksize, ksize), 0)
        overlay = np.maximum(overlay, spot)

    out = img.astype(np.float32) + overlay[..., None] * 255.0
    return np.clip(out, 0, 255).astype(np.uint8)


def add_water_droplets(img: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    h, w = img.shape[:2]
    out = img.astype(np.float32)
    mask = np.zeros((h, w), dtype=np.float32)
    highlight = np.zeros((h, w), dtype=np.float32)

    num_drops = int(rng.integers(25, 80))
    min_r = max(2, int(min(h, w) * 0.004))
    max_r = max(min_r + 2, int(min(h, w) * 0.018))

    for _ in range(num_drops):
        cx = int(rng.integers(0, w))
        cy = int(rng.integers(0, h))
        r = int(rng.integers(min_r, max_r + 1))
        ry = int(r * rng.uniform(1.0, 1.5))
        alpha = float(rng.uniform(0.18, 0.40))

        cv2.ellipse(mask, (cx, cy), (r, ry), 0, 0, 360, alpha, -1)
        hx = cx - max(1, r // 3)
        hy = cy - max(1, ry // 3)
        cv2.circle(highlight, (hx, hy), max(1, r // 3), alpha * 1.4, -1)

    mask = cv2.GaussianBlur(mask, (3, 3), 0)
    highlight = cv2.GaussianBlur(highlight, (3, 3), 0)
    blurred_bg = cv2.GaussianBlur(out, (7, 7), 0)

    out = out * (1.0 - mask[..., None]) + blurred_bg * mask[..., None]
    out = out + highlight[..., None] * 180.0
    return np.clip(out, 0, 255).astype(np.uint8)


def adjust_lighting(img: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    alpha = float(rng.uniform(0.82, 1.22))  # contrast
    beta = float(rng.uniform(-25.0, 25.0))  # brightness
    out = img.astype(np.float32) * alpha + beta
    return np.clip(out, 0, 255).astype(np.uint8)


def add_subtle_blur(img: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    if rng.random() < 0.5:
        k = int(rng.choice([3, 5]))
        return cv2.GaussianBlur(img, (k, k), 0)
    k = int(rng.choice([3, 5]))
    kernel = np.zeros((k, k), dtype=np.float32)
    if rng.random() < 0.5:
        kernel[k // 2, :] = 1.0 / k  # horizontal
    else:
        kernel[:, k // 2] = 1.0 / k  # vertikal
    return cv2.filter2D(img, -1, kernel)


def apply_carwash_augmentation(
    img_bgr: np.ndarray,
    rng: np.random.Generator,
) -> Tuple[np.ndarray, list[str]]:
    effects = [
        ("glare", add_glare),
        ("water_droplets", add_water_droplets),
        ("lighting", adjust_lighting),
        ("blur", add_subtle_blur),
    ]

    n_apply = int(rng.integers(2, len(effects) + 1))
    chosen_idx = rng.choice(len(effects), size=n_apply, replace=False)

    out = img_bgr.copy()
    applied_names: list[str] = []
    for idx in sorted(chosen_idx, key=lambda i: ["lighting", "blur", "water_droplets", "glare"].index(effects[i][0])):
        name, fn = effects[idx]
        out = fn(out, rng)
        applied_names.append(name)

    return out, applied_names


def copy_split(src_root: Path, dst_root: Path, split: str) -> tuple[int, int]:
    """Menyalin gambar dan label satu split tanpa mengubah apapun."""
    src_img_dir = src_root / "images" / split
    src_lbl_dir = src_root / "labels" / split
    dst_img_dir = dst_root / "images" / split
    dst_lbl_dir = dst_root / "labels" / split

    dst_img_dir.mkdir(parents=True, exist_ok=True)
    dst_lbl_dir.mkdir(parents=True, exist_ok=True)

    n_img = 0
    for img_path in sorted(src_img_dir.iterdir()):
        if img_path.suffix.lower() not in IMAGE_EXTS:
            continue
        shutil.copy2(img_path, dst_img_dir / img_path.name)
        n_img += 1

    n_lbl = 0
    for lbl_path in sorted(src_lbl_dir.glob("*.txt")):
        shutil.copy2(lbl_path, dst_lbl_dir / lbl_path.name)
        n_lbl += 1

    return n_img, n_lbl


def write_data_yaml(dst_root: Path) -> Path:
    """Menulis file data.yaml yang siap dipakai oleh Ultralytics YOLO."""
    lines = [
        f"path: {dst_root.resolve()}",
        "train: images/train",
        "val: images/val",
        "test: images/test",
        "names:",
    ]
    for cid, cname in CARDD_CLASSES.items():
        lines.append(f"  {cid}: {cname}")
    yaml_path = dst_root / "data.yaml"
    yaml_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return yaml_path


def save_preview(samples: list[tuple[np.ndarray, np.ndarray, str]], out_path: Path) -> None:
    """Menyimpan grid perbandingan sebelum vs sesudah augmentasi."""
    rows = []
    target_w, target_h = 480, 320
    for orig, aug, label in samples:
        a = cv2.resize(orig, (target_w, target_h))
        b = cv2.resize(aug, (target_w, target_h))
        cv2.putText(a, "Original", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 3)
        cv2.putText(a, "Original", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (20, 20, 20), 1)
        cv2.putText(b, f"Aug: {label}", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 3)
        cv2.putText(b, f"Aug: {label}", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 110, 0), 1)
        rows.append(np.hstack([a, b]))

    if rows:
        grid = np.vstack(rows)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(out_path), grid, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
        print(f"Preview perbandingan disimpan ke: {out_path}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Buat dataset CarDD dengan augmentasi kondisi carwash (khusus split train)."
    )
    parser.add_argument(
        "--src",
        type=Path,
        required=True,
        help="Path folder dataset CarDD asli (berisi images/ dan labels/).",
    )
    parser.add_argument(
        "--dst",
        type=Path,
        required=True,
        help="Path folder output dataset hasil augmentasi.",
    )
    parser.add_argument(
        "--copies",
        type=int,
        default=1,
        help="Jumlah versi augmentasi tambahan per gambar train (default: 1).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed untuk reprodusibilitas (default: 42).",
    )
    parser.add_argument(
        "--preview",
        type=Path,
        default=None,
        help="Opsional: simpan contoh gambar before-after ke path ini.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    src_root = args.src.resolve()
    dst_root = args.dst.resolve()

    if not (src_root / "images" / "train").exists():
        raise FileNotFoundError(f"Folder images/train tidak ditemukan di: {src_root}")
    if args.copies < 1:
        raise ValueError("--copies harus minimal 1.")

    rng = np.random.default_rng(args.seed)

    print(f"Sumber dataset : {src_root}")
    print(f"Tujuan output  : {dst_root}")
    print(f"Salinan aug    : {args.copies}x per gambar train | seed={args.seed}\n")

    # 1. Salin val dan test
    for split in ("val", "test"):
        n_img, n_lbl = copy_split(src_root, dst_root, split)
        print(f"[{split:5s}] Disalin apa adanya: {n_img} gambar, {n_lbl} label")

    # 2. Salin gambar & label train asli
    n_train_orig, n_train_lbl_orig = copy_split(src_root, dst_root, "train")
    print(f"[train] Asli disalin    : {n_train_orig} gambar, {n_train_lbl_orig} label")

    # 3. Buat versi augmentasi carwash untuk split train
    src_train_imgs = sorted(
        p for p in (src_root / "images" / "train").iterdir() if p.suffix.lower() in IMAGE_EXTS
    )
    src_train_lbls = src_root / "labels" / "train"
    dst_train_imgs = dst_root / "images" / "train"
    dst_train_lbls = dst_root / "labels" / "train"

    effect_counts = {"glare": 0, "water_droplets": 0, "lighting": 0, "blur": 0}
    preview_samples: list[tuple[np.ndarray, np.ndarray, str]] = []
    n_aug_created = 0

    for img_path in src_train_imgs:
        img = cv2.imread(str(img_path))
        if img is None:
            print(f"  [WARN] Gagal membaca gambar, dilewati: {img_path.name}")
            continue

        lbl_path = src_train_lbls / f"{img_path.stem}.txt"
        for k in range(1, args.copies + 1):
            aug_img, applied = apply_carwash_augmentation(img, rng)
            for ef in applied:
                effect_counts[ef] += 1

            aug_stem = f"{img_path.stem}_cw{k}"
            aug_img_path = dst_train_imgs / f"{aug_stem}.jpg"
            cv2.imwrite(str(aug_img_path), aug_img, [int(cv2.IMWRITE_JPEG_QUALITY), 95])

            if lbl_path.exists():
                shutil.copy2(lbl_path, dst_train_lbls / f"{aug_stem}.txt")

            n_aug_created += 1

            if args.preview and len(preview_samples) < 4 and k == 1:
                preview_samples.append((img, aug_img, "+".join(applied)))

    total_train = n_train_orig + n_aug_created
    print(f"[train] Augmentasi baru : {n_aug_created} gambar")
    print(f"[train] Total akhir     : {total_train} gambar")
    print("\nFrekuensi efek augmentasi:", effect_counts)

    yaml_path = write_data_yaml(dst_root)
    print(f"\ndata.yaml ditulis ke: {yaml_path}")

    if args.preview and preview_samples:
        save_preview(preview_samples, args.preview)

    print("\nSelesai! Split val dan test tetap 100% asli.")


if __name__ == "__main__":
    main()
