# Hybrid RAG Design

## Goal (v1)

Similar-question explorer: given a seed question or free-text query, return the nearest past exam stems with year, subject, topics, options, and correct answer — not a medical chatbot.

## Architecture

```
query (qid or text)
  ├─► dense: embedding cosine (pgvector)
  ├─► sparse: Postgres FTS (tsvector / ts_rank_cd)
  └─► RRF fusion → filters → top-K
```

Optional later: one-line LLM “why these match”. v1 ships scores + shared topic/concept without LLM.

## Embedding text template

Concatenate (skip empty parts):

```text
Subject: {subject_clean}
Topic: {topic_clean}
Concept: {concept}
Ask type: {ask_type}
Question: {question_text}
Options: A) {option_1} B) {option_2} C) {option_3} D) {option_4}
```

- Model: `openai/text-embedding-3-small` (1536 dims) through OpenRouter.
- Stored in `questions.embedding halfvec(1536)` with an HNSW cosine index. Half precision keeps it inside the Supabase free tier.
- Vectors are cached locally by a hash of the text, so reruns only pay for new or changed questions.

## Sparse index

`search_tsv` is a generated column: topic, concept and subject (weight A), question (B), options (C).

A query matches questions containing any of its 16 rarest words, scored by how rare the matched words are (`search_terms` holds the counts and is refreshed after each seed). Requiring every word found almost nothing for full-question queries.

## Hybrid fusion (RRF)

For each candidate from dense top-N and sparse top-N:

```
score = 1/(60 + rank_dense) + 1/(60 + rank_sparse)
```

- Exclude self `qid`, and copies with the same wording from the same year. Each wording appears once.
- Hard filters (optional): `subject_clean`, `year`.
- Soft signal in UI: badge **same topic** vs **cross-topic**.

Exposed as Supabase RPC `match_questions_hybrid(...)`.

## API

`POST /api/similar` (auth required)

```json
{ "qid": "...", "text": null, "k": 10, "filters": { "subject": null, "year_min": null } }
```

- If `qid`: use that row’s embedding + stem text for FTS.
- If `text` only: embed on the fly (server) + FTS on text.
- Typed queries cost money, so `ai_reserve` checks a daily limit per user and a daily budget for the site first. Searches from an existing question use its stored vector and are free.

## Failure modes

| Case | Behavior |
|------|----------|
| Image stem, no asset | `has_image_ref`; UI **Image missing** |
| Empty `answer` | Show options, no correct highlight |
| No embedding yet | Fall back to FTS-only; warn in API meta |
| Medical abbreviation mismatch | Acceptable v1 gap; Python synonym module later |

## Eval (lightweight)

1. Hand-pick 20 seed `qid`s across subjects.
2. Judge top-5: same concept? (Y/N)
3. Track % sharing `topic_clean` or token overlap on `concept`.
4. Re-run after reindex or analyzer changes.

## Index refresh

```bash
python analysis/sync/seed_supabase.py          # upsert questions + stats
python analysis/sync/embed_questions.py        # fill missing embeddings
# Optional: python analysis/sync/embed_questions.py --all
```

After pipeline adds years: seed → embed → spot-check `/explore/[qid]`.

## v1.5+ Python retrieval

Same HTTP contract; swap RPC for a service that does custom BM25 + medical synonyms + optional rerank. Next.js stays the product edge.

## Study chat

`POST /api/chat` (`web/src/lib/chat.ts`) answers about one stored question at a time.

- The browser sends only the `qid` and the messages. The question, key, recalled explanation, similar questions and topic year counts are loaded on the server.
- The model may cite only the six similar questions it is given, as `[n]`; the panel drops any other number.
- Similar questions without all four options are left out, since most are pages the PDF extraction scrambled. The model also gets none that depend on a figure, because it cannot see it.
- A hint uses its own instructions and gets no past questions, notes or year counts.
- No answer key: the reply opens with "Best answer:" and the panel labels it "AI answer, not verified".
- A request for a hint adds `HINT_RULES`, which keep the answer out of the reply.
- Limits: sign-in, `AI_CHAT_DAILY_LIMIT` messages per person, and the shared `AI_DAILY_BUDGET_USD`. The estimate is replaced by the real price after each reply.
- Model: `CHAT_MODEL`, default `anthropic/claude-haiku-5.5` through OpenRouter, about $0.0005 a reply.
- Conversations are not stored.
