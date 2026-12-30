"""
Augmentasi Kondisi Carwash.

Efek kondisi carwash (diterapkan secara probabilistik pada data `train` saja):
1. silau         -> A.RandomSunFlare (p=0.15)
2. percikan air  -> A.Spatter(mode="rain") (p=0.15)
3. blur gerakan  -> A.MotionBlur (p=0.10)
4. gelap/terang  -> A.RandomBrightnessContrast (p=0.20)

Cara pakai di notebook training:
    from augmentasi import get_carwash_transforms, AUGMENTASI

    model.train(
        ...,
        augmentations=get_carwash_transforms(),
        **AUGMENTASI,
    )

Cara melihat contoh before-after (preview):
    python scripts/augmentasi.py \
        --src /content/cardd_data/cardd \
        --preview /content/preview_augmentasi_albumentations.jpg
"""

from __future__ import annotations

import argparse
from pathlib import Path

import albumentations as A
import cv2
import numpy as np

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def build_efek_carwash() -> dict[str, A.BasicTransform]:
    return {
        "silau": A.RandomSunFlare(
            flare_roi=(0, 0, 1, 1),
            src_radius=100,
            num_flare_circles_range=(3, 6),
            p=0.15,
        ),
        "percikan air": A.Spatter(
            mode="rain",
            mean=(0.6, 0.63),
            std=(0.3, 0.3),
            gauss_sigma=(2, 2),
            cutout_threshold=(0.68, 0.68),
            intensity=(0.5, 0.5),
            p=0.15,
        ),
        "blur gerakan": A.MotionBlur(blur_limit=(3, 7), p=0.10),
        "gelap/terang": A.RandomBrightnessContrast(
            brightness_limit=0.25,
            contrast_limit=0.2,
            p=0.20,
        ),
    }


EFEK_CARWASH = build_efek_carwash()

# Augmentasi dasar bawaan Ultralytics
AUGMENTASI = dict(
    hsv_h=0.015, hsv_s=0.7, hsv_v=0.4,   # variasi warna, saturasi, dan kecerahan
    translate=0.1, scale=0.5,            # geser dan perbesar/perkecil
    fliplr=0.5,                          # cermin kiri-kanan
    mosaic=1.0, close_mosaic=10,         # gabung 4 foto, dimatikan pada 10 epoch terakhir
    degrees=0.0, shear=0.0, perspective=0.0, flipud=0.0, bgr=0.0,
    mixup=0.0, cutmix=0.0, copy_paste=0.0,
)


def get_carwash_transforms() -> list[A.BasicTransform]:
    """List transform untuk argumen `augmentations=` di Ultralytics YOLO.train()."""
    return list(build_efek_carwash().values())


def save_preview(src_root: Path, out_path: Path, seed: int = 42) -> None:
    """Membuat grid perbandingan foto asli vs masing-masing efek carwash."""
    train_dir = src_root / "images" / "train"
    imgs = sorted(p for p in train_dir.iterdir() if p.suffix.lower() in IMAGE_EXTS)
    if not imgs:
        raise FileNotFoundError(f"Tidak ada gambar di: {train_dir}")

    sample_path = imgs[len(imgs) // 2]
    orig_bgr = cv2.imread(str(sample_path))
    if orig_bgr is None:
        raise ValueError(f"Gagal membaca gambar: {sample_path}")
    orig_rgb = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2RGB)

    target_w, target_h = 480, 320
    efek_list = list(build_efek_carwash().items())
    tiles = []

    def make_tile(rgb: np.ndarray, title: str) -> np.ndarray:
        bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        bgr = cv2.resize(bgr, (target_w, target_h))
        cv2.putText(bgr, title, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 255, 255), 3)
        cv2.putText(bgr, title, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (20, 20, 20), 1)
        return bgr

    tiles.append(make_tile(orig_rgb, "Original"))

    preview_transforms = {
        "silau (RandomSunFlare)": A.RandomSunFlare(
            flare_roi=(0, 0, 1, 1), src_radius=100, num_flare_circles_range=(3, 6), p=1.0
        ),
        "percikan air (Spatter)": A.Spatter(
            mode="rain", mean=(0.6, 0.63), std=(0.3, 0.3), gauss_sigma=(2, 2),
            cutout_threshold=(0.68, 0.68), intensity=(0.5, 0.5), p=1.0,
        ),
        "blur gerakan (MotionBlur)": A.MotionBlur(blur_limit=(3, 7), p=1.0),
        "gelap/terang (BrightnessContrast)": A.RandomBrightnessContrast(
            brightness_limit=0.25, contrast_limit=0.2, p=1.0
        ),
    }

    np.random.seed(seed)
    for name, tfm in preview_transforms.items():
        res = tfm(image=orig_rgb)["image"]
        tiles.append(make_tile(res, name))

    combo = A.Compose(get_carwash_transforms())
    tiles.append(make_tile(combo(image=orig_rgb)["image"], "Kombinasi acak (p=asli)"))

    row1 = np.hstack(tiles[0:3])
    row2 = np.hstack(tiles[3:6])
    grid = np.vstack([row1, row2])

    out_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out_path), grid, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    print(f"Preview Albumentations disimpan ke: {out_path} (sampel: {sample_path.name})")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Konfigurasi augmentasi carwash (Albumentations)."
    )
    parser.add_argument("--src", type=Path, required=True, help="Path folder dataset CarDD.")
    parser.add_argument(
        "--preview",
        type=Path,
        default=Path("preview_augmentasi_albumentations.jpg"),
        help="Path output gambar grid preview before-after.",
    )
    parser.add_argument("--seed", type=int, default=42, help="Seed random (default: 42).")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    save_preview(args.src.resolve(), args.preview, seed=args.seed)


if __name__ == "__main__":
    main()
