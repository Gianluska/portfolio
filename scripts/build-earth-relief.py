#!/usr/bin/env python3
"""Make a full-world relief texture with Python and Pillow (WebP enabled).

Run python3 scripts/build-earth-relief.py [path/to/GRAY_50M_SR_W.zip].
Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com.
50m Gray Earth with Shaded Relief, Hypsography, and Flat Water; the catalog
labels the download 3.2.0, while the archive's VERSION.txt says 2.0.0.
The relief derives from modified SRTM Plus with Viewfinder Panoramas patches;
Daniel Huffman created the regionally equalized hypsography.
"""

import argparse
import hashlib
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

from PIL import Image

SOURCE = "https://naturalearth.s3.amazonaws.com/50m_raster/GRAY_50M_SR_W.zip"
SHA256 = "25230eaa5c82c9e913b9acede197e29e575817e36df9925231c1a1b92a101d8c"
TERMS = "https://www.naturalearthdata.com/about/terms-of-use/"
OUTPUT = Path(__file__).resolve().parents[1] / "public/art/earth-relief.webp"
SIZE = (1080, 540)
GRADE_STOPS = ((0, 51), (115, 60), (145, 78), (169, 110), (195, 150), (215, 171), (255, 178))
XMP = f"""<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">Equirectangular world relief atlas. Made with Natural Earth.</rdf:li></rdf:Alt></dc:description>
      <dc:source>{SOURCE}</dc:source>
      <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">Natural Earth source is public domain: {TERMS}</rdf:li></rdf:Alt></dc:rights>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>""".encode()


def build_atlas(path):
    if path is None:
        with urlopen(SOURCE, timeout=30) as response:
            data = response.read()
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("The Natural Earth archive no longer matches the pinned source")
    with ZipFile(BytesIO(data)) as archive, archive.open("GRAY_50M_SR_W.tif") as tif:
        with Image.open(tif) as raster:
            # Grade before averaging so mixed coastal texels retain land coverage.
            grade = [
                round(low + (high - low) * (value - start) / (end - start))
                for (start, low), (end, high) in zip(GRADE_STOPS, GRADE_STOPS[1:])
                for value in range(start, end)
            ] + [GRADE_STOPS[-1][1]]
            grade[106] = 4  # Flat water in the pinned raster.

            # The world file places source centers half a pixel inside the
            # WGS84 extent. Each output texel averages an aligned 10×10 block,
            # preserving the -180°..+180° and +90°..-90° half-texel grid.
            return raster.point(grade).resize(SIZE, Image.Resampling.BOX)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("archive", type=Path, nargs="?", help="use a local copy of the source ZIP")
    args = parser.parse_args()
    image = build_atlas(args.archive)
    image.save(OUTPUT, lossless=True, quality=100, method=6, xmp=XMP)


if __name__ == "__main__":
    main()
