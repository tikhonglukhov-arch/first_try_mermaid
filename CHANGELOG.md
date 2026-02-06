# Changelog

## 2026-02-05

- Added streaming support for model responses in `Send` and `Build`, so text appears progressively instead of waiting for full completion.
- Hardened OpenAI-compatible response parsing for different payload shapes and SSE chunks.
- Tuned latency controls: tighter timeouts, capped context size, and request limits (`max_tokens`, `temperature`).
- Updated Build behavior to run up to 3 validation attempts; each attempt validates Mermaid syntax before applying code.
- Removed Build fallback diagram behavior; after failed attempts the app now reports an explicit error message.
- Added Build progress messages in chat (`attempt X of Y`) and final status message.
- Added Build gating: one Build per assistant reply; requires new user info via `Send` before next Build.
- Added a Help (`?`) button in header that downloads usage instructions (`.txt`) including OpenRouter and Cliproxyapi setup guidance.
