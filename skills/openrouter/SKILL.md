---
name: openrouter
description: Ensina o Claude a fazer requests à API do OpenRouter (https://openrouter.ai/api/v1) para chamar outros modelos de IA (GPT, Gemini, Llama, DeepSeek etc.). Use sempre que o usuário mencionar OpenRouter, pedir para chamar/testar outro modelo via API, comparar modelos, listar modelos disponíveis ou escrever código que use OpenRouter, mesmo que não peça a skill explicitamente.
---

# OpenRouter

API compatível com o formato OpenAI. Uma única chave dá acesso a centenas de modelos.

## Configuração padrão

- Base URL: `https://openrouter.ai/api/v1`
- Chave de API: sempre pela variável de ambiente `OPENROUTER_API_KEY` (crie a sua em openrouter.ai → Keys). Se ela não estiver configurada, peça ao usuário para configurá-la no sistema; **nunca** peça para colar a chave no chat e nunca grave a chave em arquivos do projeto.
- Antes de gastar, confira o teto de gasto do `design/FERRAMENTAS.md` (se o projeto tiver um) e acompanhe com `GET /key`.

## Chat completions

`POST /chat/completions`

Headers:
- `Authorization: Bearer <CHAVE>`
- `Content-Type: application/json`
- (opcionais) `HTTP-Referer: <url do site>` e `X-Title: <nome do app>`

### curl

```bash
curl https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "openai/gpt-4o-mini",
    "messages": [{"role": "user", "content": "Olá!"}]
  }'
```

### Python (requests)

```python
import os, requests

r = requests.post(
    "https://openrouter.ai/api/v1/chat/completions",
    headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"},
    json={
        "model": "openai/gpt-4o-mini",
        "messages": [{"role": "user", "content": "Olá!"}],
    },
    timeout=120,
)
r.raise_for_status()
print(r.json()["choices"][0]["message"]["content"])
```

### Python (SDK OpenAI)

```python
from openai import OpenAI
client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=os.environ["OPENROUTER_API_KEY"])
resp = client.chat.completions.create(model="anthropic/claude-sonnet-4.5", messages=[{"role": "user", "content": "Olá!"}])
print(resp.choices[0].message.content)
```

### JavaScript

```javascript
const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  headers: { "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ model: "openai/gpt-4o-mini", messages: [{ role: "user", content: "Olá!" }] }),
});
const data = await res.json();
console.log(data.choices[0].message.content);
```

## Modelos

- Formato do ID: `provedor/modelo` (ex.: `openai/gpt-4o-mini`, `google/gemini-2.5-flash`, `deepseek/deepseek-chat`, `meta-llama/llama-3.3-70b-instruct`).
- IDs mudam com frequência: para listar os atuais, `GET https://openrouter.ai/api/v1/models` (não exige chave). Confirme o ID antes de usar se tiver dúvida.
- Sufixo `:free` em alguns modelos = versão gratuita (com limites). `:online` ativa busca na web.
- `"models": ["a/b", "c/d"]` define fallback automático; `"model": "openrouter/auto"` deixa o OpenRouter escolher.

## Parâmetros úteis

`temperature`, `max_tokens`, `top_p`, `stream: true` (SSE), `response_format: {"type": "json_object"}`, `tools` (function calling), `provider: {"order": [...], "allow_fallbacks": true}`.

Imagens na entrada (modelos multimodais): `content` como lista com `{"type":"text",...}` e `{"type":"image_url","image_url":{"url":"..."}}`.

## Outros endpoints

- `GET /models`: lista de modelos e preços
- `GET /key`: informações e limite de crédito da chave
- `GET /generation?id=<id>`: custo e tokens de uma geração

## Erros comuns

- `401`: chave inválida ou revogada
- `402`: sem créditos
- `404`: ID de modelo inexistente (confira em `/models`)
- `429`: rate limit, tentar de novo com espera
- A resposta pode vir com HTTP 200 e um campo `error` no JSON: sempre verifique.

## Observação sobre o ambiente do Claude

Em alguns ambientes (ex.: chat na nuvem) o shell pode estar sem acesso à internet. Se o request falhar por rede, avise o usuário (ele pode liberar o domínio `openrouter.ai` nas configurações de rede) ou entregue o código pronto para ele rodar localmente.
