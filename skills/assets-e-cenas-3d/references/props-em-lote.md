# Props em lote (qualquer gerador 3D)

Todos os props de uma área saem num único lote: um manifesto, uma rodada de geração, checagem e correção automáticas. Veja `gerando-assets-de-jogo` para as regras da ferramenta (use o gerador 3D do `design/FERRAMENTAS.md`).

## 1. Manifesto do lote

Escreva `art/props/<area>/batch.yaml` com todos os props:

```yaml
area: rooftop-camp
defaults: { model: <gerador do FERRAMENTAS.md>, face_limit: 3000, texture: true, pbr: true }
props:
  - name: gas_bottle
    real_size_m: [0.30, 0.30, 0.60]   # L × P × A reais
    views: [views/gas_bottle-front.png, views/gas_bottle-side.png, views/gas_bottle-back.png]
    collision: cylinder
    status: pending        # pending | queued:<job_id> | done
```

- O `status` com o **id do job** permite retomar sem pagar duas vezes: ao reiniciar, envie só quem está `pending`; quem tem `queued:<id>` é consultado, nunca reenviado.
- O custo do lote entra na estimativa da pergunta única de custo (SKILL.md, etapa 0).

## 2. Vistas (OpenRouter)

Gere a frente primeiro. Depois gere lado e costas por edição, usando a frente como entrada (gerando-assets-de-jogo, seção 3). Fundo neutro, luz chapada, objeto inteiro e centralizado. Confira as 3 lado a lado e regenere só a vista divergente.

## 3. Geração

- Envie todos respeitando o limite de tarefas simultâneas do gerador e atualize o `status` a cada envio.
- Acompanhe a fila do gerador (status de cada tarefa). Timeout não é falha.
- Se um job falhar, leia o erro, corrija a entrada e reenvie só aquele item.

## 4. Checagem e correção automáticas

Corrija sozinho, sem perguntar:

| Checagem | Correção |
|---|---|
| Faces acima do limite (geradores costumam passar: pede 3 000, vem ~5 000) | Decimar no Blender até o limite. |
| Orientação (alguns vêm virados) | Renderizar 4 lados, comparar com a vista frontal de entrada e girar até a frente bater. |
| Escala | Escalar ao `real_size_m` pelo maior eixo, pivô na base. |
| Silhueta, costas, base, partes finas | Limpar no Blender. Se o defeito não tiver conserto, regenere o item ajustando as vistas. |
| Colisão | Proxy simples (caixa, cilindro ou convexo). |

Monte `art/props/<area>/contact_sheet.png` com os 4 lados de cada prop, como evidência para a entrega.

## 5. Integração

Exporte em GLB, importe na engine e posicione na cena. Confira pela câmera do jogador e à distância, com a luz final. Marque `status: done` e registre os créditos gastos.
