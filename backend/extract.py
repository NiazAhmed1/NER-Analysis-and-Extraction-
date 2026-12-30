"""Digital text (PyMuPDF) + scanned text (docTR), with word boxes and page images."""
import base64
import io
from functools import lru_cache

import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageOps

ZOOM = 2
MAX_PAGES = 50

@lru_cache
def ocr_model():
    from doctr.models import ocr_predictor
    return ocr_predictor(pretrained=True, assume_straight_pages=True)

def ocr_lines(img):
    """[(y, x, [(word, box)])] with boxes relative to the page (0..1)."""
    page = ocr_model()([np.array(img)]).pages[0]
    return [(l.geometry[0][1], l.geometry[0][0],
             [(w.value, (*w.geometry[0], *w.geometry[1])) for w in l.words])
            for b in page.blocks for l in b.lines]

def data_url(img):
    img = img.copy()
    img.thumbnail((1400, 2000))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=80)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

def pdf_page(page):
    page.remove_rotation()
    w, h = page.rect.width, page.rect.height
    words = page.get_text("words")
    pix = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    lines = {}
    for x0, y0, x1, y1, word, block, line, _ in words:
        row = lines.setdefault((block, line), (y0 / h, x0 / w, []))
        row[2].append((word, (x0 / w, y0 / h, x1 / w, y1 / h)))
    out, used_ocr = list(lines.values()), False
    if page.get_images() or not words:
        masked = img.copy()
        draw = ImageDraw.Draw(masked)
        for x0, y0, x1, y1, *_ in words:   # do not read digital text twice
            draw.rectangle([x0 * ZOOM, y0 * ZOOM, x1 * ZOOM, y1 * ZOOM], fill="white")
        found = ocr_lines(masked)
        used_ocr = bool(found)
        out += found
    return img, out, used_ocr

def build(rendered):
    """Join lines into text and record each word's character offsets."""
    text, pages = "", []
    for n, (img, lines) in enumerate(rendered):
        text += "\n\n" if n else ""
        boxes = []
        for i, (_, _, words) in enumerate(sorted(lines, key=lambda l: (round(l[0], 2), l[1]))):
            text += "\n" if i else ""
            for j, (word, box) in enumerate(words):
                text += " " if j else ""
                boxes.append([*(round(float(v), 4) for v in box), len(text), len(text) + len(word)])
                text += word
        pages.append({"image": data_url(img), "words": boxes})
    return text, pages

def extract_document(data, filename):
    name = filename.lower()
    ocr_pages = 0
    if name.endswith(".txt"):
        text = data.decode("utf-8-sig", errors="replace").replace("\r\n", "\n")
        return {"text": text, "pages": [], "ocr_pages": 0}
    if name.endswith(".pdf"):
        with pymupdf.open(stream=data, filetype="pdf") as doc:
            if doc.needs_pass:
                raise ValueError("This PDF is password protected.")
            if len(doc) > MAX_PAGES:
                raise ValueError(f"PDF has more than {MAX_PAGES} pages.")
            rendered = []
            for p in doc:
                img, lines, used = pdf_page(p)
                img.thumbnail((1400, 2000))   # limit memory on long files
                rendered.append((img, lines))
                ocr_pages += used
    elif name.endswith((".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff")):
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
        rendered, ocr_pages = [(img, ocr_lines(img))], 1
    else:
        raise ValueError("Unsupported file. Use PDF, image or TXT.")
    text, pages = build(rendered)
    return {"text": text, "pages": pages, "ocr_pages": ocr_pages}
