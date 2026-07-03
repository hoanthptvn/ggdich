# ADR 003: Request Coalescing (Cache Stampede Protection)

## Status
Accepted - 2026-07-03

## Context
When multiple UI components (or rapid user interactions) requested translation of the exact same text simultaneously, the system would fire parallel identical HTTP requests to external APIs (Gemini/Google). This caused rate limiting (HTTP 429), wasted quota, and severely degraded system performance. It also created a "Cache Stampede", where the cache wasn't populated fast enough to serve subsequent concurrent requests.

## Decision
We implemented a Request Coalescing pattern directly within `TranslationCache.ts`.

1. **Pending Map**: We introduced a `pending` map that stores the ongoing `Promise` for a given cache key.
2. **getOrFetch Mechanism**: When a request comes in, the cache first checks for a resolved value. If none exists, it checks the `pending` map. If a promise exists, it `awaits` that existing promise instead of initiating a new fetch.
3. **Guaranteed Cleanup**: The `pending` promise is strictly removed from the map in a `finally {}` block to guarantee no memory leaks occur, even if the translation fetch throws an error or aborts.

## Consequences
- **Positive**: 100 concurrent requests for the same string now result in exactly 1 API call. 
- **Positive**: Eradicates Cache Stampede and reduces API Quota consumption drastically.
- **Negative**: Adds a slight complexity overhead to cache retrieval.
