from threading import Lock
from typing import Annotated

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, StringConstraints

from extract import extract_document
from ner import analyze
from validate import clean, distractors

MAX_BYTES = 20 * 1024 * 1024
lock = Lock()
app = FastAPI(title="EntityLens API")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"],
                   allow_methods=["*"], allow_headers=["*"])

Tag = Annotated[str, StringConstraints(max_length=30, pattern=r"^[\w-]+( [\w-]+){0,2}$")]

class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=200_000)
    labels: list[Tag] = Field(min_length=1, max_length=15)
    relations: list[Tag] = Field(default_factory=list, max_length=15)
    threshold: float = Field(0.4, ge=0.05, le=0.95)
    relation_threshold: float = Field(0.6, ge=0.05, le=0.95)

@app.post("/extract")
def extract(file: UploadFile = File(...)):
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is larger than 20 MB.")
    try:
        with lock:
            return extract_document(data, file.filename or "")
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/analyze")
def run(req: AnalyzeRequest):
    with lock:
        entities, relations = analyze(req.text, req.labels + distractors(req.labels), req.relations,
                                      req.threshold, req.relation_threshold)
    entities, relations = clean(req.text, entities, relations, req.labels)
    return {"entities": entities, "relations": relations}

def main():
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)

if __name__ == "__main__":
    main()
