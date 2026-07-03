# ADR 004: Configurable Statistical Health Evaluation

## Status
Accepted - 2026-07-03

## Context
The legacy system relied on single-failure heuristics to mark a translation provider as `DEAD`. For example, a single 500 error from Google Translate would disable the provider globally. This was highly brittle since network blips and occasional API instability are common. The Fallback mechanism was being triggered far too aggressively, forcing users off faster providers unnecessarily.

## Decision
We implemented a robust `ProviderHealthManager` utilizing statistical evaluation over a moving window.

1. **Window Size**: The health state is evaluated against the last N requests (e.g., `WINDOW_SIZE = 100`).
2. **Statistical Thresholds**: We introduced configuration thresholds:
   - `minSamples` (e.g., 5): The provider is assumed healthy until a minimum number of requests have occurred.
   - `degradedSuccessRate` (e.g., 80%): If the success rate drops below this, the provider is marked `DEGRADED`.
   - `deadSuccessRate` (e.g., 50%): If the success rate drops below this, the provider is marked `DEAD`.
3. **Hard Exclusions**: Specific errors (like `ProviderConfigurationError` - HTTP 401) immediately mark the provider as `DEAD` bypassing statistics, since no amount of retries will fix a missing API key. Rate Limiting (HTTP 429) marks the provider as temporarily `BLOCKED` via an expiration timer.

## Consequences
- **Positive**: Eradicates false-positive provider deaths caused by transient network blips.
- **Positive**: Graceful degradation allows the fallback mechanism to kick in only when a provider is truly unhealthy.
- **Negative**: Requires tuning of thresholds (`minSamples`, `degradedSuccessRate`) to match the specific latency and reliability profiles of the ultimate production deployment.
