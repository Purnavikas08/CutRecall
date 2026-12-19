# CutRecall: Stop repeating rejected edits

A video agency gets a new brief for a repeat client. CutRecall checks whether that client has already approved or rejected the proposed opening **for this format**. Its recommendation comes from an actual Hindsight recall, not a prewritten response for each choice.

## Try the before-and-after

The fictional client is Sample Café. The two tiles are illustrations, not uploaded or analyzed video.

1. On a fresh bank, choose **Paid Reel → Logo first** and **Compare reviews**. With or without memory, there is no previous approval to act on.
2. Click **Save Reel approval**. Hindsight retains REEL-104, the approved coffee-pour opening and the reason the logo intro was rejected.
3. Compare the exact same brief. Memory off still says **Send for normal review**. Memory on flags **product-first** and shows REEL-104 and the retrieved passage.
4. Save **Display approval**, then select **Silent in-store display** with the same logo-first opening. This time memory agrees with the proposed edit and shows DISPLAY-208.
5. Select **Organic Story**. It abstains unless you have recorded a Story approval. The optional form lets you enter a new fictional approval and see it affect a later review.
6. Refresh and try the Reel again. The browser is not the memory store.

## What runs

```text
Browser → loopback Node HTTP app → Hindsight REST API → PostgreSQL + pgvector
            ↓                            ↑
         memory off: no API call   retain/recall tagged client and format
```

- **Retain:** Records human-confirmed opening, reason and source ID with client/format tags and metadata. The starter buttons supply fictional feedback; custom decisions use the same endpoint.
- **Recall:** Queries Hindsight with both strict tags. The app independently checks returned metadata, recommends only from retrieved evidence, and exposes the source. Conflicting retrieved approvals route to a human; no retrieved approval produces no recommendation.
- **Verified configuration:** Hindsight 1.3.2, self-hosted in the Dot cloud environment, PostgreSQL 18 and pgvector, local BAAI/bge-small-en-v1.5 embeddings, original approval passages retained via Hindsight's chunks mode. No generative model was called in the verified flow. The policy interpreting the retrieved approval is deterministic.
- **Scope:** One fictional client, three formats, two opening choices. This is a private prototype, not a multi-tenant service, a video analyzer, or a measured business outcome. Do not enter personal or confidential production data.

## Reproduction on an authorized developer machine

No action is needed on Shiva's laptop or phone to view the attached proof. These commands are for an approved dev or cloud host only. They are not an instruction to install anything on personal devices.

1. Start a genuine Hindsight service at `127.0.0.1:8888`. For a no-key setup, see the [Hindsight installation guide](https://github.com/hindsightai/hindsight/blob/main/hindsight-docs/docs/developer/installation.md). The test uses a Python 3.12 environment with `hindsight-all==1.3.2` and the following service configuration:

   ```bash
   export HINDSIGHT_API_HOST=127.0.0.1 HINDSIGHT_API_PORT=8888
   export HINDSIGHT_API_RETAIN_EXTRACTION_MODE=chunks
   export HINDSIGHT_API_ENABLE_OBSERVATIONS=false
   export HINDSIGHT_API_EMBEDDINGS_PROVIDER=local
   export HINDSIGHT_API_EMBEDDINGS_LOCAL_MODEL=BAAI/bge-small-en-v1.5
   export HINDSIGHT_API_RERANKER_PROVIDER=rrf
   export HINDSIGHT_API_LLM_PROVIDER=ollama HINDSIGHT_API_LLM_MODEL=qwen2.5:3b
   export HINDSIGHT_API_SKIP_LLM_VERIFICATION=true
   # Optional: export HINDSIGHT_API_DATABASE_URL to an approved local PostgreSQL
   # + pgvector service. Without it, Hindsight uses its bundled database.
   hindsight-api
   ```

   The LLM fields only satisfy Hindsight's configuration in this chunks-mode example. Approvals are already structured; the tested path does not require an Ollama process. Other Hindsight extraction modes and Reflect may require one. The embedding model must be available locally or downloadable on first run.

2. With Node.js 20+ (tested with 24.24.0), run the app. No npm packages are required.

   ```bash
   HINDSIGHT_BANK_ID=cutrecall-browser-demo node server.mjs
   ```

   Visit `http://127.0.0.1:4173`. Use a new bank name for an empty first run. Point to a non-default loopback service using `HINDSIGHT_BASE_URL`. If your service requires a bearer token, set `HINDSIGHT_API_KEY` in the server environment only. Never commit a token. Do not expose this loopback prototype as a public multi-user service.

3. Run `node test-live.mjs` against the real Hindsight service. It creates a new test bank, exercises before/after, opposite-format scopes, a newly entered decision, conflicts, app restart, and bad input. The test writes only synthetic examples to its own generated bank.

## Hackathon handoff

- Working project and genuine Hindsight demonstration: this package.
- Band Desktop use: **not verified**. [Band setup](https://docs.band.ai/band-desktop/install) requires a Band account and an authenticated coding agent. No account was created or used for Band in this build.
- Public hosting, repository, qualifying published content, teammate approvals and final form: **not done**. A private recording is evidence of the prototype, not a public submission or a substitute for required links.
