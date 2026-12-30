#!/usr/bin/env python3
"""
Embed questions through OpenRouter and store the vectors in Supabase.

Vectors are cached in analysis/data/embeddings/ by a hash of the embedded text,
so a rerun only pays for new or changed questions.

Requires OPENROUTER_API_KEY, plus SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
unless --cache-only is used.

Usage:
  python analysis/sync/embed_questions.py               # fill missing vectors
  python analysis/sync/embed_questions.py --all         # upload every vector again
  python analysis/sync/embed_questions.py --cache-only  # embed, do not upload
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np
from postgrest.exceptions import APIError
from seed_supabase import DATA, chunked, get_client, load_dotenv, question_rows

DEFAULT_MODEL = "openai/text-embedding-3-small"
DIMENSIONS = 1536
UPLOAD_WORKERS = 3  # gentle on a free-tier database
UPLOAD_BATCH = 25
STATEMENT_TIMEOUT = "57014"
CACHE_DIR = DATA / "embeddings"


def build_embed_text(row: dict) -> str:
    """Labels and text on separate lines, leaving out anything missing."""
    options = " ".join(
        f"{letter}) {row[key]}"
        for letter, key in zip("ABCD", ("option_1", "option_2", "option_3", "option_4"))
        if row.get(key)
    )
    fields = [
        ("Subject", row.get("subject_clean")),
        ("Topic", row.get("topic_clean")),
        ("Concept", row.get("concept")),
        ("Ask type", row.get("ask_type")),
        ("Question", row.get("question_text")),
        ("Options", options),
    ]
    return "\n".join(f"{name}: {value}" for name, value in fields if value)[:8000]


def cache_path(model: str) -> Path:
    return CACHE_DIR / f"{model.replace('/', '_')}.npz"


def load_cache(path: Path) -> dict[str, np.ndarray]:
    if not path.exists():
        return {}
    with np.load(path) as saved:
        return dict(zip(saved["keys"].tolist(), saved["vectors"]))


def save_cache(path: Path, cache: dict[str, np.ndarray]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp.npz")
    np.savez(tmp, keys=np.array(list(cache)), vectors=np.stack(list(cache.values())))
    tmp.replace(path)


def embed_missing(texts: dict[str, str], model: str, batch_size: int, workers: int) -> dict:
    """Return {text hash: vector} for every text, calling the API for new ones."""
    path = cache_path(model)
    cache = load_cache(path)
    missing = [key for key in texts if key not in cache]
    print(f"{len(texts)} distinct texts, {len(missing)} to embed with {model}")
    if not missing:
        return cache
    if not os.environ.get("OPENROUTER_API_KEY"):
        raise SystemExit("OPENROUTER_API_KEY required for embeddings")

    from openai import OpenAI

    client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=os.environ["OPENROUTER_API_KEY"],
        max_retries=5,
        timeout=60,
    )

    def run(keys: list[str]):
        response = client.embeddings.create(model=model, input=[texts[k] for k in keys])
        if len(response.data) != len(keys):
            raise RuntimeError(f"asked for {len(keys)} vectors, got {len(response.data)}")
        vectors = [None] * len(keys)
        for item in response.data:
            vector = np.asarray(item.embedding, dtype=np.float16)
            if vector.shape != (DIMENSIONS,):
                raise RuntimeError(f"unexpected vector shape {vector.shape}")
            vectors[item.index] = vector
        return keys, vectors, getattr(response.usage, "cost", 0) or 0

    done, cost = 0, 0.0
    try:
        with ThreadPoolExecutor(workers) as pool:
            jobs = [pool.submit(run, keys) for keys in chunked(missing, batch_size)]
            for job in as_completed(jobs):
                keys, vectors, batch_cost = job.result()
                cache.update(zip(keys, vectors))
                cost += batch_cost
                done += len(keys)
                if done % (batch_size * 20) < batch_size or done == len(missing):
                    print(f"  {done}/{len(missing)}  ${cost:.4f}", flush=True)
    finally:
        if cache:
            save_cache(path, cache)
    return cache


def missing_qids(client) -> set[str]:
    """Questions in Supabase that have no vector yet."""
    out: set[str] = set()
    last = ""
    while True:
        rows = (
            client.table("questions")
            .select("qid")
            .is_("embedding", "null")
            .gt("qid", last)
            .order("qid")
            .limit(1000)
            .execute()
            .data
        )
        if not rows:
            return out
        out.update(r["qid"] for r in rows)
        last = rows[-1]["qid"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="Upload every vector again")
    parser.add_argument("--cache-only", action="store_true", help="Embed without uploading")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--batch-size", type=int, default=128)
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()
    load_dotenv()
    model = os.environ.get("EMBED_MODEL", DEFAULT_MODEL)

    rows = question_rows(DATA / "merged_questions.json")
    client = None if args.cache_only else get_client()
    if client and not args.all:
        wanted = missing_qids(client)
        rows = [r for r in rows if r["qid"] in wanted]
    rows = rows[: args.limit]

    texts, key_of = {}, {}
    for row in rows:
        text = build_embed_text(row)
        key = hashlib.sha256(text.encode()).hexdigest()
        texts[key] = text
        key_of[row["qid"]] = key
    vectors = embed_missing(texts, model, args.batch_size, args.workers)
    if not client:
        return

    local = threading.local()

    def upload(batch: list[tuple[str, str]]) -> int:
        if not hasattr(local, "client"):
            local.client = get_client()  # one connection per thread
        rows = [
            {"qid": qid, "embedding": json.dumps([round(float(v), 6) for v in vectors[key]])}
            for qid, key in batch
        ]
        for attempt in range(5):
            try:
                local.client.table("questions").upsert(rows, on_conflict="qid").execute()
                break
            except APIError as error:
                # Adding to the vector index can outlast the statement timeout.
                if error.code != STATEMENT_TIMEOUT or attempt == 4:
                    raise
                time.sleep(2**attempt)
        return len(batch)

    done = 0
    with ThreadPoolExecutor(UPLOAD_WORKERS) as pool:
        for count in pool.map(upload, chunked(sorted(key_of.items()), UPLOAD_BATCH)):
            done += count
            if done % 1000 < UPLOAD_BATCH or done == len(key_of):
                print(f"  uploaded {done}/{len(key_of)}", flush=True)
    print(f"Questions still without a vector: {len(missing_qids(client))}")


if __name__ == "__main__":
    main()
