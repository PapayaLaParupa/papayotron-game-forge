# Animações: anatomia, referência, engenharia e validação

## Fluxo

1. Defina silhueta, anatomia, ação, escala, contato, câmera, duração estilística e pontos de referência. Prepare inventário: idle, transições, locomoção, pivô, saltos se aplicáveis, ataques, defesa, dano direcional, morte, levantar e interações específicas. Cada ação deve existir no contexto do jogo, não como arquivo vazio.
2. Se necessário e autorizado, obtenha referências de vídeo/poses adequadas ao corpo e ação, use pipeline de animação disponível (p.ex. vídeo→GEM-X→retarget quando realmente acessível). Priorize movimento humano para humano e criatura para criatura. Não retarget um sapo para a caminhada humana. Animação gerada, retarget, keyframe próprio, adaptada, placeholder: rotule honestamente. Usar vídeo como referência não significa captura executada. Não gaste crédito sem autorização.
3. Normalize unidade, eixos, rest pose, hierarquia, nomes, peso e deformação, root translation/rotation; declare se clip é in-place ou root motion e quem move o corpo. Inspecione glTF/GLB FBX ou animações externas: duração, tracks, keyframes e marcadores. A contagem de tracks não comprova qualidade nem origem.
4. Retarget por proporção e objetivo, não escala global cega. Verifique pelvis, knee/elbow pole, twist, mão, dedos, pescoço, ombro e skin real. Confira contra pose de referência em pelo menos frente, lado, três-quartos; no FPS, também câmera e FOV finais. Evite rotação impossível e interpolação quaternion longa; visualize quadros intermediários, não só extremos.
5. Adapte ciclo ao deslocamento. Calcule avanço por stride/ciclo ao ritmo real. Para locomoção terrestre, apoio pé/quadril e timing importam mais que loop bonito. Meça chão pela malha/sola e não somente osso. Heel→planta→toe quando condiz com marcha. Evite stance tão curta que os dois pés fiquem no ar em caminhada normal. Ciclo fecha pose e velocidade. IK só compensa residual; puxar quadril metros para impor passada produz bounce.
6. Alinhe mão/item por anatomia, ponto de contato e regra de movimento. A mão não deve perseguir um item impossível de alcançar. Empregue gestos e grips específicos, pole/twist e dedos em contato. Em duas mãos, meça aderência da mão auxiliar durante ação; esqueletos diferentes precisam limites próprios. Não confunda visual da luva com posição do osso.
7. Partiture animações com marcadores semânticos de ação: contato, lançamento, pé plantado, inserir item, soltar, lock, cancelar. Uma única máquina controla inventário/estado; cruzamento de marcador realiza ação uma vez, interrupção antes/depois preserva estado correto. Se retimar ou cortar clip, remapeie marcadores e teste borda/seam.
8. Importe, reproduza com motor real e câmera real. Otimização de keys pode alterar contato: comparar import com original, desativar redução só por rig/track necessário quando comprovado. Blends devem preservar fase e pose, não teleportar de volta ao idle. Faça transições entrada/saída, reversão, cancelamento, pausa, morte e iniciar próximo golpe. 

## Diagnóstico derivado de projetos

| Sintoma | Procure e prove |
|---|---|
| personagem parece patinar | distância real por ciclo vs pé apoiado, escala, velocidade, root |
| andar quica | stride ampliado artificialmente, duty do suporte, quadril corrigido por IK; reduzir origem da distorção |
| punhos quebrados | prop dirige mão sem considerar antebraço; corrigir eixo e cadeia, twist da manga, dedos |
| item atravessa mão | grip/ancoragem e malha em frame intermediário, não só static attachment |
| inimigo anda de lado "para frente" | clip errado para vetor de deslocamento, strafe e pivô |
| combo sacode ou volta a guarda | blend entra fase incorreta, reinício no zero; delimitar de pose atual |
| clip bonito mas ruim no jogo | import, FOV, ângulo, blend, velocidade efetiva, colisão, iluminação e câmera |

## Gate de animação

Para cada ação principal, registre vídeo real e pranchas de 4–8 fases com câmera nomeada, FPS, intervalo, velocidade normal. Compare pés, mãos, item, silhueta, ponto e tempo de contato, transições. Se uma animação ainda placeholder, declare e não use para comprovar acabamento. Se só inspeção estática/preview e contagem de testes, não declare qualidade do movimento final.
