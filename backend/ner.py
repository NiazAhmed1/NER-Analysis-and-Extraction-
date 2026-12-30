"""Joint entity + relation extraction with GLiNER-Relex."""
import os
import re
from functools import lru_cache

MODEL = os.getenv("NER_MODEL", "knowledgator/gliner-relex-large-v1.0")
CHUNK_WORDS = 200   # keeps each chunk inside the model's context window

@lru_cache
def model():
    import torch
    from gliner import GLiNER
    m = GLiNER.from_pretrained(MODEL)
    return m.to("cuda" if torch.cuda.is_available() else "cpu").eval()

def chunks(text):
    words = list(re.finditer(r"\S+", text))
    for i in range(0, len(words), CHUNK_WORDS):
        part = words[i:i + CHUNK_WORDS]
        start, end = part[0].start(), part[-1].end()
        yield start, text[start:end]

def analyze(text, labels, relations, threshold, relation_threshold):
    entities, triples = [], {}
    for offset, chunk in chunks(text):
        result = model().inference(
            texts=[chunk], labels=labels, relations=relations,
            threshold=threshold, relation_threshold=relation_threshold,
            return_relations=bool(relations), flat_ner=True)
        ents, rels = result if relations else (result, [[]])
        for e in ents[0]:
            entities.append({"text": e["text"], "label": e["label"],
                             "start": e["start"] + offset, "end": e["end"] + offset,
                             "score": round(float(e["score"]), 3)})
        for r in rels[0]:
            key = (r["head"]["text"], r["relation"], r["tail"]["text"])
            triples[key] = max(triples.get(key, 0), round(float(r["score"]), 3))
    return (sorted(entities, key=lambda e: e["start"]),
            [{"head": h, "relation": r, "tail": t, "score": s}
             for (h, r, t), s in triples.items()])
