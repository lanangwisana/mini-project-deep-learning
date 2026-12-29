"use client";

import { useState } from "react";
import { DAMAGE_LABELS, Detection } from "@/types/inspection";

interface BoundingBoxOverlayProps {
  imageUrl: string;
  detections: Detection[];
  onRemove?: (id: string) => void; // opsional, dipakai nanti di halaman verifikasi
}

export default function BoundingBoxOverlay({
  imageUrl,
  detections,
  onRemove,
}: BoundingBoxOverlayProps) {
  // Simpan ukuran asli gambar (pixel) supaya posisi kotak bisa diubah ke persen (%)
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  return (
    <div className="relative inline-block w-full overflow-hidden rounded-lg border bg-slate-100">
      <img
        src={imageUrl}
        alt="Foto inspeksi kendaraan"
        className="block h-auto w-full"
        onLoad={(e) => {
          const img = e.currentTarget;
          setNaturalSize({
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        }}
      />

      {naturalSize.width > 0 &&
        detections.map((det) => {
          const [x1, y1, x2, y2] = det.bbox;
          const left = (x1 / naturalSize.width) * 100;
          const top = (y1 / naturalSize.height) * 100;
          const width = ((x2 - x1) / naturalSize.width) * 100;
          const height = ((y2 - y1) / naturalSize.height) * 100;

          const boxColor = det.is_manual ? "border-blue-500" : "border-red-500";
          const badgeColor = det.is_manual ? "bg-blue-600" : "bg-red-600";

          return (
            <div
              key={det.id}
              style={{
                left: `${left}%`,
                top: `${top}%`,
                width: `${width}%`,
                height: `${height}%`,
              }}
              className={`absolute border-2 ${boxColor}`}
            >
              <div
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-medium text-white ${badgeColor}`}
              >
                <span>
                  {DAMAGE_LABELS[det.class_name] || det.class_name}{" "}
                  {det.is_manual
                    ? "(Manual)"
                    : `(${Math.round(det.confidence * 100)}%)`}
                </span>
                {onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(det.id)}
                    className="ml-1 rounded px-1 hover:bg-black/20"
                    title="Hapus temuan"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
