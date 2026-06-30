# System Architecture

## Data Flow
```mermaid
graph TD;
    Renderer[React / Vite] -->|IPC: translation-start| Main[Electron Main Process];
    Main -->|Service Call| TranslationService;
    TranslationService -->|API Stream| Provider[Gemini / Google Translate];
    Provider -->|Stream Chunks| TranslationService;
    TranslationService -->|IPC: translation-chunk| Renderer;
```

## Global Hooks
```mermaid
graph TD;
    User[Select Text / Press Shortcuts] --> uiohook_napi[Global Hooks];
    uiohook_napi --> MouseHookManager;
    MouseHookManager -->|Read Clipboard| ClipboardManager;
    ClipboardManager --> TranslationService;
```
