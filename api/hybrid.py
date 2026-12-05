import math
import re
from collections import Counter
from . import retrieval


def tokens(text):
    return re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*", text.lower())


def lexical_candidates(question, rows):
    documents = [tokens(row["text"]) for row in rows]
    counts = [Counter(document) for document in documents]
    terms = set(tokens(question))
    average = sum(map(len, documents)) / len(documents) if documents else 1
    results = []
    for row, document, count in zip(rows, documents, counts):
        score = 0.0
        for term in terms:
            frequency = count[term]
            seen = sum(term in other for other in counts)
            inverse = math.log(1 + (len(rows) - seen + 0.5) / (seen + 0.5))
            norm = frequency + 1.2 * (1 - 0.75 + 0.75 * len(document) / (average or 1))
            score += inverse * frequency * 2.2 / norm
        if score > 0:
            results.append((row["id"], score))
    return sorted(results, key=lambda pair: (-pair[1], pair[0]))


def rrf(rankings, constant=60):
    scores = {}
    for ranking in rankings:
        seen = set()
        for rank, (chunk_id, _) in enumerate(ranking, 1):
            if chunk_id in seen:
                continue
            seen.add(chunk_id)
            scores[chunk_id] = scores.get(chunk_id, 0) + 1 / (constant + rank)
    return sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))


def search(owner, document_ids, question, mode="dense", limit=5):
    rows = retrieval.selected_chunks(owner, document_ids)
    if mode == "lexical":
        ranked = lexical_candidates(question, rows)
    elif mode == "dense":
        ranked = retrieval.dense_candidates(question, rows)
    elif mode == "hybrid":
        ranked = rrf(
            [
                lexical_candidates(question, rows)[:20],
                retrieval.dense_candidates(question, rows)[:20],
            ]
        )
    else:
        raise ValueError("Unsupported retrieval mode")
    return retrieval.passages(rows, ranked, limit)
