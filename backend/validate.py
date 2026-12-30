"""Rule checks that remove common zero-shot NER mistakes."""
import ipaddress
import re

TITLES = set("""mr mrs ms dr sir madam prof manager director engineer officer ceo cto cfo coo president
chairman chairperson founder head lead senior junior assistant associate analyst developer consultant
supervisor executive intern specialist coordinator administrator accountant architect designer professor
teacher chief vice deputy general sales marketing software hr project product team of the and""".split())
CONTACT = r"\b(phone|tel|telephone|mobile|cell|contact|call|whatsapp|fax|ph)\b"
NOT_CONTACT = r"\b(page|pg|invoice|order|account|a/c|reference|ref|id|cnic|serial|po|tracking|receipt)\b"

def distractors(labels):
    """Extra types that soak up look-alikes. They are removed from the results."""
    extra = []
    if "person" in labels and not {"designation", "job title"} & set(labels):
        extra.append("job title")
    if "phone number" in labels:
        extra += [x for x in ("page number", "reference number") if x not in labels]
    return extra

def phone(value, before):
    if not re.fullmatch(r"[+(]?\d[\d\s().-]*", value) or not 7 <= len(re.sub(r"\D", "", value)) <= 15:
        return False
    if re.fullmatch(r"\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-.]\d{1,2}[-.]\d{2,4}|(\d{1,3}\.){3}\d{1,3}", value):
        return False
    hints = [(m.start(), True) for m in re.finditer(CONTACT, before)]
    hints += [(m.start(), False) for m in re.finditer(NOT_CONTACT, before)]
    if hints:
        return max(hints)[1]   # the nearest label before the number wins
    return value[0] in "+(0" or bool(re.search(r"\d[\s-]\d", value))

def fix(e, text):
    """Return the cleaned entity, or None if it is not a valid example of its type."""
    value, start, label = e["text"], e["start"], e["label"]
    if label == "person":
        words = list(re.finditer(r"\S+", value))
        while words and words[0].group().strip(".,:").lower() in TITLES:
            words.pop(0)
        if not words or all(w.group().strip(".,:").lower() in TITLES for w in words) or re.search(r"[\d@]", value):
            return None
        start += words[0].start()
        value = value[words[0].start():]
    elif label == "phone number":
        m = re.search(r"[+(]?\d.*\d", value)
        if not m:
            return None
        start, value = start + m.start(), m.group()
        if not phone(value, text[max(0, start - 30):start].split("\n")[-1].lower()):
            return None
    elif label == "email" and not re.fullmatch(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", value):
        return None
    elif label == "money" and not re.search(r"\d", value):
        return None
    elif label == "date" and not re.search(r"\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec", value, re.I):
        return None
    elif label == "ip address":
        try:
            ipaddress.ip_address(value)
        except ValueError:
            return None
    return {**e, "text": value, "start": start, "end": start + len(value)}

def clean(text, entities, relations, labels):
    kept, renamed = [], {}
    for e in entities:
        new = fix(e, text) if e["label"] in labels else None
        renamed.setdefault(e["text"], None)
        if new:
            kept.append(new)
            renamed[e["text"]] = new["text"]
    out = []
    for r in relations:
        head, tail = renamed.get(r["head"], r["head"]), renamed.get(r["tail"], r["tail"])
        if head and tail:
            out.append({**r, "head": head, "tail": tail})
    return kept, out
