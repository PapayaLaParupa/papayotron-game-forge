---
name: "novelai"
description: "Ensina o Claude a gerar imagens (NovelAI Diffusion V5 Full) e texto (GLM 4.6 / Xialong) pela API do NovelAI, com padrões de prompt sugeridos (negative prompt, tags por tipo de imagem, effort Medium por padrão). Use sempre que o usuário mencionar NovelAI, NAI, Anlas, pedir para gerar imagem/arte/background/concept art via NovelAI, ou escrever código que chame a API do NovelAI, mesmo que não peça a skill explicitamente."
---

# NovelAI

Duas APIs: **imagem** (`image.novelai.net`) e **texto** (`text.novelai.net`, formato OpenAI). Autenticação por **Persistent API Token** (`pst-...`) no header `Authorization: Bearer`.

## Configuração padrão

- Chave: token persistente do NovelAI (novelai.net → Settings → Account → Get Persistent API Token) na variável de ambiente `NOVELAI_API_KEY`. Se não estiver configurada, peça ao usuário para configurá-la no sistema; **nunca** peça para colar no chat nem grave em arquivos do projeto.
- Use esta skill só se o NovelAI estiver no `design/FERRAMENTAS.md` do projeto (ou se o usuário pedir NovelAI diretamente).
- Gerar imagem gasta Anlas (ou o limite do plano Opus do NovelAI) do usuário. Faça requests **um por vez**, com pausa (~6 s) entre eles, e só quando o usuário pediu imagem (os termos do NovelAI exigem ação humana por trás de cada geração e proíbem retry automático em 429).
- Hosts: gerar imagem e consultar conta só funcionam em `image.novelai.net`. `api.novelai.net` rejeita (400 `model must be a valid enum value`).

## Padrões sugeridos (aplique, a menos que o usuário tenha os próprios)

1. **Modelo**: V5 Full. **Effort Medium por padrão**; usar High só se o usuário pedir.
   - Medium → `"model": "nai-diffusion-5-full-medium"` (modelo destilado, ~40% mais barato)
   - High → `"model": "nai-diffusion-5-full"`
2. **Negative prompt** padrão (troque se o usuário tiver o dele):

```
lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page, @_@, mismatched pupils, bad anatomy, watermark, signature, logo, blurry face, lowres, jpeg artifacts, flat color,
```

3. **Tags de prompt**, somadas ao que o usuário pediu (o resto do prompt pode ser tags estilo booru **ou** linguagem natural, os dois funcionam):
   - **Sempre (geral)**: `intricate details, 8K render, dynamic pose, dynamic perspective, official art, extreme detail`
   - **Background / paisagem / cenário**, adicionar: `millipen (medium), 0::painterly::, film grain, slice of life, best quality, aesthetic, depthness, high complexity, -2::child::, fantasy, scenery, very wide shot`
   - **Concept art**, adicionar: `2.25::masterpiece, pinterest, nijijourney, absurdres, concept art, aesthetic, ultra complexity::,`
   - Se o pedido for ao mesmo tempo background e concept art, somar os dois blocos.
   - Em cenário sem personagem, evite `dynamic pose` fazer sentido de gente: pode manter, mas não descreva personagem que ele não pediu.

## Effort Medium vs High (V5 Full)

Anúncio do NovelAI de 08/10/2026.

| | Medium | High |
|---|---|---|
| Model ID | `nai-diffusion-5-full-medium` | `nai-diffusion-5-full` |
| Steps | fixo em 14 | até 28 no Opus (padrão do site: 23) |
| Sampler | fixo `k_euler_ancestral` | livre |
| UC preset | fixo Heavy | livre |
| CFG Rescale | não suportado | livre |
| Custo 832x1216 | ~17 Anlas (grátis no Opus) | ~26 Anlas em 23 steps |

Observação oficial: em Medium, para negative prompt funcionar melhor, usar **ênfase negativa** (ex.: `-1::tag::` no prompt positivo). Na dúvida, mande o negative prompt padrão mesmo assim e, se o resultado ignorar partes dele, reforce com ênfase negativa no prompt.

Inpainting: `nai-diffusion-5-full-medium-inpainting` / `nai-diffusion-5-full-inpainting`.

## Gerar imagem

`POST https://image.novelai.net/ai/generate-image`

Headers: `Authorization: Bearer <CHAVE>`, `Content-Type: application/json`.

**Atenção**: o prompt vai em 3 lugares (`input`, `parameters.prompt`, `parameters.v4_prompt.caption.base_caption`) e o negative em 2 (`parameters.negative_prompt`, `parameters.v4_negative_prompt.caption.base_caption`). Se faltar `v4_prompt` ou `v4_negative_prompt` o servidor devolve **500** (não 400).

Body mínimo que funciona (V5 Full, High):

```json
{
  "input": "<PROMPT>",
  "model": "nai-diffusion-5-full",
  "action": "generate",
  "parameters": {
    "params_version": 4,
    "width": 832, "height": 1216, "scale": 5, "sampler": "k_euler_ancestral", "steps": 28,
    "seed": 1234567890, "n_samples": 1, "ucPreset": 3, "qualityToggle": false,
    "sm": false, "sm_dyn": false, "dynamic_thresholding": false, "controlnet_strength": 1,
    "legacy": false, "add_original_image": false, "cfg_rescale": 0, "noise_schedule": "karras",
    "legacy_v3_extend": false, "uncond_scale": 1,
    "negative_prompt": "<NEGATIVE>",
    "prompt": "<PROMPT>",
    "reference_image_multiple": [], "reference_information_extracted_multiple": [], "reference_strength_multiple": [],
    "extra_noise_seed": 1234567890,
    "v4_prompt": { "use_coords": false, "use_order": false,
      "caption": { "base_caption": "<PROMPT>", "char_captions": [] } },
    "v4_negative_prompt": { "use_coords": false, "use_order": false,
      "caption": { "base_caption": "<NEGATIVE>", "char_captions": [] } }
  }
}
```

Para Medium: trocar `model` por `nai-diffusion-5-full-medium`, `steps` 14, `sampler` `k_euler_ancestral`, `ucPreset` 0 (Heavy; confirmar se a resposta vier estranha) e não enviar `cfg_rescale`.

Tamanhos comuns (múltiplos de 64): retrato 832x1216, paisagem 1216x832, quadrado 1024x1024. Até 1.048.576 px (1024x1024) e 28 steps, 1 imagem, sem imagem base, o Opus gera sem gastar Anlas. Cenário "very wide shot": use paisagem 1216x832.

**Resposta**: HTTP 200 com **ZIP** (`binary/octet-stream`) contendo `image_0.png`, não JSON. Descompacte em memória.

Outros pontos:
- `params_version` é ignorado com esse body (4, 3, 1, 0 dão o mesmo resultado); use 4.
- Texto dentro da imagem (V5): colocar o texto entre aspas no prompt; o site anexa um bloco `, teXt: ...` automaticamente.
- Vários personagens: `v4_prompt.caption.char_captions` (até 22 no V5), com `use_coords: true` e `centers` para posição.
- V5 ainda não suporta Vibe Transfer nem Precise Reference (V4.5 suporta).
- Endpoints extras no mesmo host: `/ai/generate-image-stream` (previews em streaming), `/ai/augment-image` (bg-removal, lineart, sketch, colorize, emotion, declutter), `/ai/upscale`, `/ai/generate-image/suggest-tags`, `GET /user/subscription` (saldo de Anlas e limite do Opus).

Monte o payload acima direto (Python `requests` basta). Faça um teste com 1 imagem antes de qualquer lote.

## Gerar texto

API compatível com OpenAI em `https://text.novelai.net/oa/v1`.

- Modelos: `glm-4-6` (GLM 4.6) e Xialong (finetune de GLM 4.6, só Opus). Liste os IDs atuais em `GET /oa/v1/models`.
- Esses modelos só funcionam no endpoint de chat; o `/ai/generate` clássico responde 403 para `glm-4-6`.
- Os modelos do NovelAI são feitos para **continuar texto** (completion), não para obedecer instruções como assistentes. Dê o começo da história/ficha que ele deve continuar em vez de "escreva X". Há limite de ~150 tokens por resposta em alguns clientes; ajuste `max_tokens`.

```bash
curl https://text.novelai.net/oa/v1/chat/completions \
  -H "Authorization: Bearer $NOVELAI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"glm-4-6","messages":[{"role":"user","content":"Era uma vez"}],"max_tokens":150,"temperature":0.8}'
```

```python
import os, requests
r = requests.post(
    "https://text.novelai.net/oa/v1/chat/completions",
    headers={"Authorization": f"Bearer {os.environ['NOVELAI_API_KEY']}"},
    json={"model": "glm-4-6", "messages": [{"role": "user", "content": "Era uma vez"}],
          "max_tokens": 150, "temperature": 0.8},
    timeout=120,
)
r.raise_for_status()
print(r.json()["choices"][0]["message"]["content"])
```

`stream: true` funciona (SSE, formato OpenAI; texto em `choices[].delta.content`). Ao usar `/oa/v1/chat/completions`, procure o texto em `message.content`; se vier vazio, olhe também o campo `text`.

## Texto in-game com Xialong (diálogos, lore, falas)

Quando o usuário escolheu o NovelAI para textos do jogo: gere com o **Xialong** (ou o GLM 4.6) e depois revise.

- **Modelo:** Xialong (finetune de GLM 4.6, só Opus). Pegue o ID exato em `GET https://text.novelai.net/oa/v1/models` (não chute o nome).
- **Temperatura: 1,13.**
- **Instrução do que gerar** (Scene Direction), no último turno de usuário:

```
[ Scene Direction: <instrução do que deve ser gerado> ]
```

- **Estilo** (Author's Note), tags separadas por vírgula, em uma mensagem própria colocada **onde o Author's Note ficaria normalmente**, poucas mensagens antes do fim do contexto (logo antes do último turno), não no começo:

```
[ Style: <tag 1>, <tag 2>, <tag 3> ]
```

- Ponha antes disso o contexto que o texto precisa respeitar (lore, personagens, cena anterior), como em qualquer história.
- Xialong aceita instruct, mas o texto bruto costuma vir cheio de **slop**. A qualidade final ainda é melhor que a de escrever direto, **desde que haja revisão**.
- **O Claude sempre revisa:** gere algumas variações, **selecione só o que for aproveitável**, corte slop e edite o que ficar incoerente (nomes, fatos do lore, tom, continuidade). Nada entra no jogo sem essa revisão.

```python
import os, requests
MODEL = "<ID do Xialong em /oa/v1/models>"
msgs = [
    {"role": "system", "content": "<lore e contexto fixo>"},
    {"role": "user", "content": "<cena anterior / texto a continuar>"},
    {"role": "system", "content": "[ Style: dark fantasy, terse, melancholic, second person ]"},   # Author's Note
    {"role": "user", "content": "[ Scene Direction: o ferreiro recusa vender a espada e explica o motivo em 4 falas ]"},
]
r = requests.post("https://text.novelai.net/oa/v1/chat/completions",
    headers={"Authorization": f"Bearer {os.environ['NOVELAI_API_KEY']}"},
    json={"model": MODEL, "messages": msgs, "temperature": 1.13, "max_tokens": 300}, timeout=120)
r.raise_for_status()
print(r.json()["choices"][0]["message"]["content"])
```

A posição exata das mensagens e o uso de `system` no meio do chat não vêm de documentação oficial: se o endpoint rejeitar `system` fora do início, junte lore + Author's Note + Scene Direction em um único turno de usuário, nessa ordem, e teste.

## Arte conceitual: regras de uso nos jogos

- Bom para **ambientes e personagens** em estilo ilustrado/anime. Até **3 tentativas** (ajustando prompt ou seed) antes de partir para outra IA do `FERRAMENTAS.md`.
- Para **objetos e props**, prefira uma IA de imagem geral, se o usuário tiver; no NovelAI use prompt bem específico e isolado, ex.: `a single shotgun in a white background`.
- **Não usar** para VFX, UI, texturas ou a **vista aérea** da zona (o modelo desenha mal plantas de cima).
- Jogo realista: a imagem aprovada pode passar por uma IA que edita por referência para virar a versão "live action".

## Erros comuns

- `401`: token ausente, com espaço, ou revogado (o NovelAI não diferencia). Gere outro em novelai.net → Settings → Account → Get Persistent API Token.
- `400 model must be a valid enum value`: host errado (usar `image.novelai.net`) ou ID de modelo inexistente.
- `400 missing multipart boundary`: não setar `Content-Type` à mão ao mandar `FormData` (com JSON, setar `application/json`).
- `500`: faltou `v4_prompt` ou `v4_negative_prompt` no body.
- `402`/sem Anlas ou assinatura: avisar o usuário, não tentar de novo.
- `429`: não fazer retry automático; esperar e avisar.

## Observação sobre o ambiente do Claude

O shell do Claude normalmente só alcança registries de pacotes. Se o request a `image.novelai.net` ou `text.novelai.net` falhar por rede, avise o usuário (ele pode liberar os domínios nas configurações de rede) ou entregue o script pronto para ele rodar localmente.

## Fontes da pesquisa

Anúncio do Effort Toggle (journal.novelai.net), docs.novelai.net (scripting API), repositórios LlmKira/novelai-python, DesmondFox/novelai-mcp, SillyTavern PR #5967, e testes públicos do body V5 publicados no DEV Community (set/2026). Os detalhes de `ucPreset` por número e o comportamento exato do negative em Medium não estão em documentação oficial: se algo divergir, confirmar com um `--dry-run` e uma geração de teste.