# Como escrever o trabalho/roteiro.json

Os caminhos partem da pasta do post e apontam sempre para cópias em `trabalho/`.

## Carrossel (1 a 10 páginas; ideal de 5 a 8)
```json
{ "tipo": "carrossel", "paginas": [
  { "modelo": "capa", "foto": "trabalho/midia/01.jpg", "titulo": "..." },
  { "modelo": "foto", "foto": "trabalho/midia/02.jpg", "titulo": "...", "texto": "..." },
  { "modelo": "texto", "titulo": "...", "texto": "...", "fonte": "Lei nº ..., art. ..." },
  { "modelo": "destaque", "titulo": "...", "texto": "...", "assinatura": true }
] }
```
Preparar a mídia: `capa` com `--formato carrossel`; `foto` com `--formato topo`.

- `assinatura: true` põe o logotipo da pasta `marca` e o texto `assinatura` de `equipe/visual.json`. Use só na última página.

## Vídeo (15 a 30 segundos no total)
```json
{ "tipo": "video", "cenas": [
  { "arquivo": "trabalho/midia/01.jpg", "duracao": 4, "movimento": "parado", "texto": "...", "posicao": "baixo", "destaque": true },
  { "arquivo": "trabalho/midia/02.mp4", "inicio": 1.5, "duracao": 5, "texto": "...", "posicao": "topo", "estilo": "cartao" }
] }
```
- `movimento` (só em fotos): parado, aproxima, afasta, esquerda, direita
- `posicao`: topo, meio, baixo. `estilo`: normal ou "cartao" (fundo branco)
- `destaque`: letra maior, para a primeira tela
- Tempo mínimo de leitura: palavras ÷ 2,5 + 1 segundo. A ferramenta recusa menos que isso.
- Preparar a mídia com `--formato video`
