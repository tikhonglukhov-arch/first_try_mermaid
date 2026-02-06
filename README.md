# Mermaid Chat (Vite + Vue 3 + Tailwind)

UI:
- Header: provider (OpenRouter/Custom), diagram type, settings (API key + base URL).
- 3 columns: chat (left), Mermaid code editor (center), diagram preview with zoom/pan (right).

Logic:
- The assistant is prompted to ask clarifying questions if needed, otherwise return Mermaid code in a fenced block.
- If a response contains a Mermaid code fence, the editor + preview update automatically; any text outside the fence goes to chat.

## Run

1) Install deps:

```bash
npm install
```

2) Start dev server:

```bash
npm run dev
```

## Quality checks

```bash
npm run lint
npm run typecheck
npm run test
```

Or run everything:

```bash
npm run check
```

## Provider setup

### OpenRouter
- Open **Settings** and paste your API key.
- Base URL is fixed to `https://openrouter.ai/api/v1`.
- Toggle **Free only** to show free-tier models.
- Click **Refresh** and pick a model.

### Custom (Cliproxyapi)
- Open **Settings** and set **Cliproxyapi URL** to your local product endpoint root (usually ending with `/v1`), e.g. `http://localhost:3000/v1`.
- Paste your **Cliproxyapi Key** in **Settings**.
- Use **Refresh** to load models from the proxy and pick one.
- Use **Check** in Settings to verify the proxy connection.

## Storage

Settings, chat history, and the current Mermaid code are stored in `localStorage`.

## Documentation

See `docs/README.md`.
Recent change history: `CHANGELOG.md`, `docs/HISTORY.md`.
