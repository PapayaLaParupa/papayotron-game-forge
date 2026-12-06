# Configuração das ferramentas do usuário

Feita **uma vez por projeto**, antes da primeira rodada (ou quando `design/FERRAMENTAS.md` não existir). Todas as skills do pack leem esse arquivo para decidir qual ferramenta usar. Nada fora dele é usado.

## 1. Perguntas (AskUserQuestion)

Faça em uma ou duas chamadas (máximo de 4 perguntas por chamada), com `multiSelect: true` quando ele puder ter várias. O usuário sempre pode digitar outra opção. Escreva cada pergunta de forma que se entenda sozinha.

**Chamada 1**

1. **Imagens** — "Quais IAs de imagem você vai usar neste jogo (arte conceitual, texturas, ícones, VFX)?"
   Opções: `OpenRouter (GPT Image, Gemini, Flux etc.)` · `NovelAI` · `Outra IA de imagem (digite qual)` · `Nenhuma (só procedural/código)`
2. **Modelos 3D** — "Como você quer fazer os modelos 3D?"
   Opções: `Blender (grátis, local)` · `Meshy` · `Outro gerador 3D (Tripo, Sogni, Rodin…)` · `Jogo 2D, não preciso de 3D`
3. **Áudio** — "Quais fontes de som e música você tem?"
   Opções: `Só bancos gratuitos (Kenney, Freesound) e Bfxr` · `ElevenLabs (efeitos sonoros)` · `Suno ou outra IA de música (você mesmo gera)` · `Sem áudio por enquanto`
4. **Engine** — "Em qual engine o jogo vai ser feito?"
   Opções: `Godot` · `Navegador (Three.js/HTML5)` · `Unity` · `O Claude escolhe`

**Chamada 2 (só o que se aplicar)**

5. **Vídeo** (só se ele tiver gerador de vídeo ou o jogo precisar de animação/VFX por vídeo) — "Você tem alguma IA de vídeo para gerar referências de animação e efeitos?" Opções: `Sim (digite qual)` · `Não`
6. **Texto in-game** — "Os diálogos e textos do jogo saem de onde?" Opções: `O próprio Claude escreve` · `NovelAI` · `Outro modelo via OpenRouter`
7. **Orçamento** — para cada serviço pago escolhido: "Quanto posso gastar em <serviço> neste projeto?" Opções como `Até US$ 2` · `Até US$ 5` · `Até US$ 10` · `Pergunte antes de cada lote`. Para Meshy/ElevenLabs, em créditos.
8. **Modelos Claude** (só se for usar Médio ou acima) — "Quais modelos Claude você tem para os níveis do protocolo?" (multiSelect) Opções: `Sonnet` · `Opus` · `Fable 5.2` · `Só o modelo atual`. Níveis que pedem um modelo ausente são oferecidos no nível mais próximo.

Se o usuário não estiver presente (sessão agendada), não pergunte: use só o gratuito e local, registre "configuração mínima por ausência do usuário" e siga.

## 2. Modelo do `design/FERRAMENTAS.md`

```markdown
# Ferramentas deste projeto
Atualizado em: AAAA-MM-DD

## Disponíveis
| Categoria | Ferramenta | Como acessar | Teto de gasto | Gasto até agora |
|---|---|---|---|---|
| Imagem | OpenRouter (GPT Image) | API, `OPENROUTER_API_KEY` | US$ 5 | US$ 0 |
| Imagem | NovelAI | API, `NOVELAI_API_KEY` | assinatura do usuário | — |
| 3D | Blender 4.x/5.x | local, caminho: <…> | grátis | — |
| 3D | Meshy | API, `MESHY_API_KEY` | 200 créditos | 0 |
| Áudio SFX | Bancos livres + Bfxr | download/site | grátis | — |
| Música | Suno (o usuário gera) | prompts entregues pelo Claude | — | — |
| Engine | Godot 4.x | local, caminho: <…> | — | — |
| Modelos Claude | <Sonnet / Opus / Fable 5.2 disponíveis> | — | — | — |

## Indisponíveis (não usar)
- <ex.: geradores de vídeo, ElevenLabs>

## Preferências
- Testes sempre headless (sem tomar mouse ou navegador).
- <qualquer outra regra que o usuário der>
```

Antes de usar uma ferramenta pela primeira vez na sessão, faça uma chamada leve de teste (listar modelos, consultar saldo). Se falhar, marque "fora do ar nesta sessão" e use a próxima opção.

## 3. Ordem de escolha por categoria (quando há mais de uma)

Use a primeira opção **que estiver no `FERRAMENTAS.md`**. Se nenhuma estiver, use a última linha (sempre gratuita).

| O que gerar | Ordem de preferência |
|---|---|
| Arte conceitual de ambiente e personagem | IA de imagem preferida do usuário (ex.: NovelAI para estilo anime/ilustrado; GPT Image ou similar para realista) → outra IA de imagem disponível → descrição escrita + blockout como referência |
| Objetos, props, UI, ícones, texturas | IA de imagem geral (GPT Image, Flux, etc.) → outra disponível → textura procedural/pintada por código |
| Vistas extras (lado, costas) a partir de uma imagem | IA de imagem que **edita a partir de referência** (ex.: GPT Image) → gerar de novo a partir do texto e conferir → só a vista de frente |
| Modelo 3D simples (arquitetura, hard-surface, low poly) | Blender por script (sempre primeiro) |
| Modelo 3D orgânico/detalhado | gerador 3D do usuário (Meshy, Tripo, Sogni…) dentro do teto → Blender |
| Rig e animação | rig do gerador 3D ou Mixamo (com conta do usuário) → Blender (rig próprio + animação por chaves) |
| Referência de animação/VFX em vídeo | IA de vídeo do usuário → GIF/quadros de uma IA de imagem → quadros-chave à mão |
| VFX (corte, fogo, impacto) | sprites/flipbook gerados por IA de imagem → sprites pintados por código (marcar `PLACEHOLDER`) |
| Efeitos sonoros | IA de som (ElevenLabs) nos ~20% mais importantes, se houver → bancos livres (Kenney, Freesound, OpenGameArt) → Bfxr |
| Música | IA de música do usuário (Claude entrega os prompts) → faixas livres (CC0/CC-BY) → silêncio + placeholder |
| Texto in-game | modelo de texto escolhido + revisão do Claude → o Claude escreve |

As skills do pack citam ferramentas específicas como **exemplos testados**. Sempre leia como "use esta se estiver no `FERRAMENTAS.md`; senão, siga a ordem acima".
