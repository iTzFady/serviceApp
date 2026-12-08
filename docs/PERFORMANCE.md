# Performance

| Area | Implementation | Verification |
| --- | --- | --- |
| API chat history | EF uses UUID comparisons with no tracked entity allocation for read-only history. | Source inspection of EF predicates. Query latency awaits PostgreSQL plans and representative data. |
| API request lists | Request list reads use no tracking and the worker list removes redundant sorting. | Code review and build. Measure request distributions and ordering plans before adding indexes. |
| Home refresh | Removed a fixed 1,500 ms delay before the worker directory fetch. Retry uses one in-flight refresh and aborts stale requests. | Verified the removed delay in source. End-to-end latency remains unmeasured. |
| SignalR | Chat suppresses typing bursts and avoids redundant read acknowledgements. Requests retain up to 50 recent events. | Source and message merge tests. Measure network activity using a native release build. |
| Landing image | Resized the bundled hero illustration from 1,565×1,902 to 592×720. | File size fell from 237,499 to 157,277 bytes, a 33.8% reduction. Measured from the original PNG and derivative using filesystem byte counts. |

For staging measurement, collect request counts, PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` output on synthetic data, and p50/p95 latency for chat history, worker lookup and request lists. Run cold and warm Android startup and scroll timing with the signed release build on the same device, dataset and backend. Record payload bytes and dropped frames. History pagination and server-side worker filters need a compatible client contract and release coordination. No API latency or native rendering improvement is claimed.
