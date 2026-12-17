"""Validate synthetic sheet exports. Run with uv run --script decode-sheet.py <pdf> ..."""
# /// script
# dependencies = ["pymupdf", "pillow", "zxing-cpp"]
# ///
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pymupdf
import zxingcpp
from PIL import Image


def verify(path):
    document = pymupdf.open(path)
    identity = None
    codes = Counter()
    expected = set()
    for page in document:
        assert abs(page.rect.width - 595.28) < 1 and abs(page.rect.height - 841.89) < 1
        pixels = page.get_pixmap(dpi=300)
        image = Image.frombytes("RGB", (pixels.width, pixels.height), pixels.samples)
        if Path(path).name in {"vector-svg.pdf", "vector-pdf.pdf", "vector-eps.pdf"}:
            # The synthetic logo should fill the left slot and share the QR centerline.
            header = image.crop((0, 0, 700, 310)).convert("L")
            bounds = header.point(lambda value: 255 if value < 210 else 0).getbbox()
            assert bounds and abs(bounds[0] - 175) < 15 and bounds[2] - bounds[0] > 370, bounds
            assert abs((bounds[1] + bounds[3]) / 2 - 44 * 300 / 72) < 8, bounds
        results = zxingcpp.read_barcodes(image)
        qr, = [r.text for r in results if r.format == zxingcpp.BarcodeFormat.QRCode]
        identity = identity or parse_qs(urlparse(qr).query)["id"][0]
        assert parse_qs(urlparse(qr).query)["id"] == [identity]
        assert any(link.get("uri") == qr and link["from"].contains(pymupdf.Point(530, 42))
                   for link in page.get_links())
        matrices = [r for r in results if r.format == zxingcpp.BarcodeFormat.DataMatrix]
        assert [r.text for r in matrices if r.position.top_left.y > image.height * .9] == [identity]
        codes.update(r.text for r in matrices)
        text = page.get_text()
        assert f"{page.number+1}/{len(document)}" in text
        assert identity in text
        expected.update(re.findall(r"\b[0-9A-HJKMNP-TV-Z]{16}\b", text))
        assert page.get_text(clip=pymupdf.Rect(0, 86, 595, 764)).strip()
    assert codes.pop(identity) == len(document) + 1
    expected.remove(identity)
    assert codes == Counter(expected), (codes, expected)
    print(path, len(document), "pages,", len(codes), "portions, verified at 300 dpi")


for filename in sys.argv[1:]:
    verify(filename)
