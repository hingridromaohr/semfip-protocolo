---
description: Faz um post de Instagram do começo ao fim, da pesquisa ao arquivo pronto. Pode receber um tema.
argument-hint: "[tema, opcional]"
---

Tema pedido: $ARGUMENTS

Você coordena a equipe. Chame os subagentes **um de cada vez, em sequência** (espere cada um terminar), passando a pasta do post. Eles trocam resultados por arquivos; não faça o trabalho deles. Conte à dona do perfil, em uma frase simples, cada etapa concluída.

Faça **um post** por vez. Se o pedido disser "semana", faça 3 (2 carrosséis e 1 vídeo) e junte os 3 textos numa única parada para aprovação.

## Drive
Tudo que é pessoal fica guardado na pasta **"Marketing Instagram"** do Google Drive dela, porque este ambiente é temporário e o repositório é público. Use as ferramentas do Google Drive. Nunca apague, mova nem compartilhe nada lá.
- **No começo:** ache a pasta pelo nome. Traga as versões mais novas de `perfil`, `midias-usadas`, `pexels` e `temas` (vale a do nome com data mais recente), os logotipos para `marca/` e as fotos e cenas que ainda não estão em `minhas-fotos/` e `meus-videos/`. Mantenha os nomes dos arquivos e não substitua os que já existem aqui.
- **No fim:** crie em `posts` uma pasta com o nome do post e envie o vídeo ou as páginas e a `legenda.txt`. Envie também cópias novas, com data e hora no nome, do perfil e dos arquivos de `registro/` que mudaram.
- Ao enviar qualquer arquivo, use `disableConversionToGoogleType: true`; sem isso, imagens viram documento de texto.
- Se o Drive não responder, avise e siga com o que há aqui.

## Antes
0. Faça a parte "No começo" do Drive.
1. Leia `perfil.md` e `equipe/regras.md`. Se `perfil.md` não existir, faça as perguntas do perfil, uma por vez, antes de seguir.
2. Crie `posts/AAAA-MM-DD-tema-curto/trabalho/` com a data de hoje. Sem tema, use `posts/AAAA-MM-DD-novo` e renomeie depois da etapa 2. Nunca use uma pasta que já existe.

## Conteúdo
3. `pesquisador`, com o tema pedido, se houver.
4. `estrategista`.
5. `redator`.
6. `revisor`. Se a primeira linha de `4-revisao.md` for `DEVOLVER`, volte ao `redator` e revise de novo, **no máximo 2 vezes**. Se ainda houver problema, mostre-o a ela na aprovação, sem esconder.

## PARADA OBRIGATÓRIA
7. Mostre o texto completo de cada tela, a legenda, as hashtags, as fontes e as dúvidas. Pergunte se aprova e **encerre a resposta**. Só siga com um "sim" claro dela sobre o texto. Se ela pedir mudança, passe ao `redator` e ao `revisor` e mostre de novo.

## Edição
8. `produtor-de-imagens`. Se faltar foto, diga qual tirar e espere.
9. `editor`.
10. `diretor-de-edicao`. Se vier `DEVOLVER`, mande para quem ele indicou, depois ao `editor`, e confira de novo, **no máximo 2 vezes**. Se sobrar problema, conte a ela.

## Fim
11. Anote as imagens: `python3 equipe/ferramentas/midia.py registrar <pasta-do-post> <originais...>`. Para as suas, use o caminho `minhas-fotos/...` ou `meus-videos/...`; para o Pexels, o código `pexels-foto-ID` ou `pexels-video-ID` que está em `registro/pexels.csv`.
12. Acrescente em `registro/temas.md`: data, tema, área e formato, e os temas que sobraram.
13. Faça a parte "No fim" do Drive.
14. Mostre o vídeo ou as páginas e a legenda. Informe fotos descartadas e créditos do Pexels. Lembre que nada foi publicado: ela aprova e posta.

Quando ela disser que algo ficou artificial, anote na hora em "Não repetir" do `perfil.md`, em uma frase concreta, e corrija.
