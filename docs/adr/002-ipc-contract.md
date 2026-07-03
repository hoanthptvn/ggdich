# ADR 002: Strict IPC Contract & Safety Boundaries

## Status
Accepted - 2026-07-03

## Context
During aggressive backend refactoring, public methods on `TranslationEngine` were removed, renamed, or their parameters were altered. Since the Electron IPC layer (`translation.ipc.ts`) acts as a statically un-linked client, this resulted in uncaught `TypeError: not a function` exceptions that crashed the entire Main Process. Furthermore, UI handlers were struggling to parse arbitrary error messages.

## Decision
We implemented a strict "API Contract Freeze" utilizing Error Boundaries, Explicit Interfaces, and Standardized Objects:

1. **ITranslationEngine**: The engine now must implement a rigid public interface. `translation.ipc.ts` relies on this interface conceptually, freezing methods like `translateImage` and `updateConfig` in place.
2. **TranslateRequest Object**: Replaced positional arguments with unified Request objects (e.g., `TranslateRequest`) ensuring that adding new metadata/flags no longer breaks IPC signatures.
3. **registerSafeHandler (IPC Boundary)**: All IPC handlers are now registered through a wrapper (`IPCUtils.ts`) that guarantees 100% try/catch coverage. 
4. **IPCError Standardization**: Any backend error (Rate limit, missing config, etc.) caught by the boundary is serialized into a standard `IPCError` (e.g., `CODE: RATE_LIMIT`) using `IPCErrorMapper.ts`. The main process never crashes.
5. **Contract Tests**: Added `TranslationEngine.compatibility.test.ts` to statically assert that `engine.translateImage` is always a function, enforcing CI failure upon accidental deletion.

## Consequences
- **Positive**: Complete elimination of Main Process crashes triggered by renderer IPC calls.
- **Positive**: The React Renderer UI can easily switch UI states based on exact `IPCError` codes rather than parsing string messages.
- **Negative**: Adds a layer of boilerplate (wrapper functions) when defining new IPC channels.
