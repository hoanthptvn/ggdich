# ADR 001: Provider Architecture & Translation Pipeline

## Status
Accepted - 2026-07-03

## Context
Initially, the `TranslationEngine` directly invoked translation APIs, handled retries, managed fallback logic, reported metrics, and interacted with the UI layer via IPC. This violated the Single Responsibility Principle, resulting in fragile code that broke IPC communication whenever translation flows changed. Adding new providers or OCR functionality was extremely difficult without modifying core engine code.

## Decision
We have completely modularized the translation backend by adopting an Orchestrator/Pipeline pattern.

1. **TranslationPipeline**: Acts as the supreme orchestrator. It manages the exact sequence of translation:
   - Pre-Process -> Route -> Execute -> Post-Process -> Cache -> History
2. **ProviderExecutor**: Completely encapsulates the execution loop. It relies on policies for its behavior:
   - Evaluates whether to fallback, throw, or retry based on `NoProviderAvailableError` and `ProviderConfigurationError`.
   - Delegates wait times to `RetryPolicy`.
3. **ProviderRegistry**: Is now strictly responsible for looking up a provider by ID and checking its health status before returning an instance.
4. **Data-Driven Routing**: `TranslationRouter` no longer matches by `"gemini"` or `"google"`. It asks the `ProviderRegistry` for providers matching specific `ProviderCapabilities` (e.g., `supportsOCR: true`).

## Consequences
- **Positive**: We can now add 10 new translation providers (e.g., Azure, DeepL, Offline) without ever touching `TranslationEngine` or `TranslationPipeline`.
- **Positive**: Metrics, Retries, and Fallbacks can be tested natively and entirely in isolation (without mocking huge network classes).
- **Negative**: The flow of translation is scattered across multiple classes, slightly increasing cognitive load for tracing the initial request down to the actual HTTP execution.
