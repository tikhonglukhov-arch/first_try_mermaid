# Документация проекта

## Обзор

Проект — интерфейс для диалогов с ИИ, который генерирует Mermaid‑диаграммы.
Ответы ассистента парсятся: Mermaid‑код автоматически обновляет редактор и превью, а текст вне блока попадает в чат.

## Архитектура

- `src/App.vue` — композиция интерфейса, загрузка моделей, отправка запросов, парсинг ответа.
- `src/components/HeaderBar.vue` — верхняя панель (провайдер, тип диаграммы, настройки).
- `src/components/SettingsModal.vue` — настройки (API key, Base URL, модель, фильтр Free).
- `src/components/ChatPane.vue` — чат, рендер Markdown.
- `src/components/MermaidEditor.vue` — редактор кода Mermaid.
- `src/components/MermaidPreview.vue` — рендер Mermaid + зум/пан.
- `src/lib/openaiClient.ts` — минимальный OpenAI‑совместимый клиент.
- `src/lib/systemPrompt.ts` — сборка системного промпта.
- `src/lib/parseMermaid.ts` — извлечение Mermaid‑блока из ответа.
- `src/lib/storage.ts` — сохранение/загрузка из `localStorage`.
- `src/types.ts` — типы.

## Провайдеры и модели

### OpenRouter

- Endpoint: `https://openrouter.ai/api/v1`
- Модели грузятся из `https://openrouter.ai/api/v1/models`
- Фильтр **Free only** включает модели с нулевой стоимостью:
  - `pricing.prompt` и `pricing.completion` равны `0`, либо
  - `pricing.input` и `pricing.output` равны `0`

### Custom (Cliproxyapi)

- Локальный продукт пользователя, ожидается `/v1` корень.
- Требуются две вещи: URL локального продукта и ключ Cliproxyapi.
- Модель вводится вручную в настройках и должна совпадать с подключенной через Cliproxyapi нейросетью.

## Системный промпт

Собирается в `src/lib/systemPrompt.ts` и включает:
- роль эксперта по Mermaid,
- просьбу задавать уточняющие вопросы при недостатке данных,
- инструкцию выводить Mermaid код в тройных кавычках с языком `mermaid`,
- тип диаграммы из UI.

## Парсинг ответа

Логика `extractMermaidBlock`:
- ищет fenced‑блоки,
- приоритет — ```mermaid``` блок,
- выбранный блок отправляется в редактор и превью,
- остальной текст — в чат.

## Хранение

`localStorage` ключ: `mermaid_chat_state_v1`

Содержимое:
- настройки (провайдер, модель, API key, Base URL, фильтр Free),
- история чата,
- текущий Mermaid‑код.

## Проверки качества

Команды:

```bash
npm run lint
npm run typecheck
npm run test
npm run check
```

## История

См. `docs/HISTORY.md` и корневой `CHANGELOG.md`.
