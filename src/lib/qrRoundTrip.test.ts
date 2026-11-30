import assert from "node:assert/strict";
import test from "node:test";
import QRCode from "qrcode";
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from "@zxing/library";

test("ZXing decodes a generated check-in QR fixture", () => {
  const payload = "fbs-paid:fixture-admission-qr";
  const { modules } = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const quietZone = 4;
  const scale = 5;
  const width = (modules.size + quietZone * 2) * scale;
  const luminance = new Uint8ClampedArray(width * width).fill(255);

  for (let y = 0; y < width; y++) {
    const row = Math.floor(y / scale) - quietZone;
    if (row < 0 || row >= modules.size) continue;
    for (let x = 0; x < width; x++) {
      const column = Math.floor(x / scale) - quietZone;
      if (column >= 0 && column < modules.size && modules.get(row, column)) luminance[y * width + x] = 0;
    }
  }

  const reader = new QRCodeReader();
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminance, width, width)));
  assert.equal(reader.decode(bitmap).getText(), payload);
});
