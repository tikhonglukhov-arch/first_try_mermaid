import type { Language } from "@/lib/i18n";

const FILE_NAMES: Record<Language, string> = {
  ru: "mermaid-chat-help-ru.txt",
  en: "mermaid-chat-help-en.txt",
  uk: "mermaid-chat-help-uk.txt"
};

const GUIDES: Record<Language, string> = {
  ru: `# Mermaid Chat — инструкция

## 1) Что это за приложение
Mermaid Chat — это интерфейс из 3 колонок:
- слева: чат с ИИ;
- в центре: редактор Mermaid-кода;
- справа: рендер диаграммы.

Кнопка **Send** отправляет уточняющий вопрос/контекст.
Кнопка **Build** просит ИИ вернуть Mermaid-код и строит диаграмму.

## 2) Быстрый старт
1. Откройте **Settings**.
2. Выберите провайдера: **OpenRouter** или **Custom (Cliproxyapi)**.
3. Укажите ключ/URL и модель.
4. В чате опишите процесс.
5. Нажмите **Build**.

## 3) Подключение OpenRouter
1. В верхней панели выберите провайдера **OpenRouter**.
2. В **Settings** вставьте OpenRouter API key.
3. Нажмите **Refresh** для загрузки моделей.
4. Выберите модель.
5. (Опционально) включите **Free only** для бесплатных моделей.

Важно: Base URL для OpenRouter фиксирован внутри приложения:
\`https://openrouter.ai/api/v1\`

## 4) Подключение через Cliproxyapi (свои подписки/ключи)
Сценарий: у вас есть свои подписки (например Gemini/OpenAI/Anthropic), а Cliproxyapi выступает единым OpenAI-совместимым шлюзом.

1. Запустите ваш Cliproxyapi локально или на сервере.
2. Убедитесь, что endpoint совместим с OpenAI API и имеет путь \`/v1\`.
3. В приложении выберите провайдера **Custom (Cliproxyapi)**.
4. Вставьте:
   - **Cliproxyapi URL** (пример: \`http://localhost:3000/v1\`);
   - **Cliproxyapi Key** (ключ прокси, не ключ напрямую от Gemini/OpenAI).
5. Нажмите **Check** — статус должен стать **Proxy connected**.
6. Нажмите **Refresh**, выберите модель из списка.
7. Пишите запрос в чат и жмите **Build**.

Как связать "свои подписки":
- Подключите внешние ключи/аккаунты внутри конфигурации Cliproxyapi.
- В этом UI всегда используется только ключ Cliproxyapi.
- Выбор конкретной модели в UI должен совпадать с именем модели, которую отдаёт Cliproxyapi.

## 5) Рекомендованный рабочий поток
1. Коротко опишите задачу в чате.
2. Ответьте на уточняющие вопросы.
3. Нажмите **Build**.
4. При необходимости отредактируйте Mermaid вручную в центре.
5. Скопируйте код кнопкой **Copy** или скачайте SVG справа.

## 6) Если Build работает долго или "ничего не происходит"
Проверьте:
1. Правильный URL (должен заканчиваться на \`/v1\` для Custom).
2. Валидный ключ Cliproxyapi/OpenRouter.
3. Что модель реально доступна в вашем proxy.
4. Стабильность сети и скорость ответа backend.
5. Не перегружен ли контекст слишком длинной перепиской.

Если проблема повторяется:
- нажмите **Check**;
- нажмите **Refresh** и выберите другую модель;
- начните новый чат (чтобы сократить контекст).

## 7) Безопасность
- Не передавайте ваши API-ключи третьим лицам.
- Если работаете на общем компьютере, отключайте сохранение ключа в настройках.
`,
  en: `# Mermaid Chat — quick guide

Use **Settings** to connect either **OpenRouter** or **Custom (Cliproxyapi)**, then chat and press **Build** to generate Mermaid diagrams.

For Cliproxyapi with your own subscriptions:
1. Run Cliproxyapi with an OpenAI-compatible \`/v1\` endpoint.
2. In app, choose **Custom (Cliproxyapi)**.
3. Set URL (example: \`http://localhost:3000/v1\`) and Cliproxyapi key.
4. Click **Check**, then **Refresh** models, pick a model, and build.

Note: this app sends only the Cliproxyapi key; provider keys (Gemini/OpenAI/etc.) are configured inside Cliproxyapi.
`,
  uk: `# Mermaid Chat — коротка інструкція

Відкрийте **Settings**, підключіть **OpenRouter** або **Custom (Cliproxyapi)**, потім натискайте **Build** для генерації Mermaid-діаграм.

Для Cliproxyapi (власні підписки):
1. Запустіть Cliproxyapi з OpenAI-сумісним endpoint \`/v1\`.
2. Оберіть **Custom (Cliproxyapi)**.
3. Вкажіть URL (наприклад \`http://localhost:3000/v1\`) і ключ Cliproxyapi.
4. Натисніть **Check**, далі **Refresh**, оберіть модель і будуйте діаграму.

Важливо: у цьому UI використовується ключ Cliproxyapi; ключі провайдерів налаштовуються всередині Cliproxyapi.
`
};

export function downloadHelpGuide(language: Language) {
  const fileName = FILE_NAMES[language] ?? FILE_NAMES.en;
  const content = GUIDES[language] ?? GUIDES.en;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
