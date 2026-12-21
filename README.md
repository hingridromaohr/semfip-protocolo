# Protocolo de Processos · SEMFIP

Controle de entrada, distribuição e saída de processos da Secretaria Municipal de Finanças de Itacoatiara.

- **Cadastrar**: tire a foto da capa do processo; a IA preenche número, data, interessado, assunto, origem e tipo. Confira, escolha o responsável e salve.
- **Processos**: busca por número, nome ou assunto; filtros por responsável e situação; histórico de cada processo; registro de saída.
- **Pessoas**: quem recebe processos (secretário, servidores) e quantos cada um tem em andamento.

Feito em React + Vite, com Supabase (login, dados e fotos) e uma função na Vercel que lê a foto com o Gemini (Google).

## Como colocar no ar

### 1. Supabase (banco de dados)
1. Abra o projeto no [Supabase](https://supabase.com/dashboard). Pode ser o mesmo do Senfip Contratos; as tabelas deste sistema começam com `protocolo_` e não mexem nas outras.
2. Vá em **SQL Editor → New query**, cole todo o arquivo [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Authentication → Users → Add user**, crie o login de quem vai usar o sistema (e-mail e senha). Se a pessoa já entra no Senfip, o mesmo login funciona.
4. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.

Cada login só vê os próprios processos e pessoas.

### 2. Chave da IA (leitura da foto)
Crie uma chave gratuita em [aistudio.google.com/apikey](https://aistudio.google.com/apikey) → **Create API key**. Ela fica guardada só na Vercel e nunca aparece no site.

### 3. Vercel (publicação)
1. Em [vercel.com](https://vercel.com) → **Add New → Project**, importe este repositório.
2. Em **Environment Variables**, adicione:

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL do Supabase |
| `VITE_SUPABASE_ANON_KEY` | chave anon public do Supabase |
| `GEMINI_API_KEY` | chave da IA do passo 2 |

3. Clique em **Deploy**. Depois, em **Settings → Domains**, dá para trocar o endereço (ex.: `semfip-protocolo.vercel.app`).

### 4. No celular
Abra o endereço no navegador e use **Adicionar à tela inicial** (Chrome: menu ⋮; iPhone/Safari: botão Compartilhar). O sistema abre como aplicativo, com o brasão como ícone.

## Desenvolvimento local
```bash
npm install
npm run dev
```
Crie um `.env.local` com as três variáveis acima. A leitura da foto (`/api/extrair`) só roda com `vercel dev`.
