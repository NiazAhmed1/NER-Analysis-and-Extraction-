# NER Analysis and Extraction

**EntityLens** extracts entities and relations from PDFs, images, text files or pasted text.

## Features
- Reads selectable and scanned text, including pages that mix both
- Zero-shot entity and relation types that you choose as tags
- Full-page document view with optional entity highlighting
- Unique entities with counts, filterable tables and statistics
- Rule checks for names, phone numbers, emails, dates, money and IP addresses
- JSON and CSV export

## Tech stack
| Layer | Tools |
|---|---|
| Frontend | Next.js, React, CSS |
| Backend | FastAPI, Uvicorn |
| Text extraction | PyMuPDF (digital text), docTR (OCR) |
| Extraction model | GLiNER-Relex (`knowledgator/gliner-relex-large-v1.0`) |

## Project structure
    backend/    main.py, extract.py, ner.py, validate.py, requirements.txt
    frontend/   app/ (pages, components, styles), package.json

## Getting started
Requirements: Python 3.10-3.12, Node.js 20.9+, about 8 GB RAM. Models download on first use.

### Backend
    cd backend
    python3 -m venv .venv
    source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python main.py

The API runs at http://localhost:8000 (docs at `/docs`).

### Frontend
In a second terminal:

    cd frontend
    npm install
    npm run dev

Open http://localhost:3000.

## Configuration
| Variable | Used by | Default |
|---|---|---|
| `NER_MODEL` | backend | `knowledgator/gliner-relex-large-v1.0` |
| `NEXT_PUBLIC_API_URL` | frontend | `http://localhost:8000` |

## API
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/extract` | Upload a file, get text, page images and word positions |
| POST | `/analyze` | Send text and types, get entities and relations |

## Limits
- Files up to 20 MB and 50 pages; text up to 200,000 characters
- Relations are found only within the same 200-word chunk
- Multi-column layouts may be read out of order
- Results can contain mistakes, so review them before use

## Security and licensing
There is no authentication. Run it locally, or add authentication and rate limiting before deploying.
PyMuPDF is licensed under AGPL or a commercial licence; check that this suits your use.
