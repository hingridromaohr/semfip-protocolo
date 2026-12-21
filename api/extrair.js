// Lê a foto da capa de um processo e devolve os campos para o cadastro.
// Roda no servidor da Vercel: a chave ANTHROPIC_API_KEY nunca vai para o navegador.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { createClient } from "@supabase/supabase-js";

export const config = { maxDuration: 60 };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["numero", "dataEntrada", "interessado", "assunto", "origem", "tipo", "observacoes", "confianca"],
  properties: {
    numero: { type: "string", description: "Número do processo/protocolo exatamente como aparece; vazio se ilegível." },
    dataEntrada: { type: "string", description: "Data de autuação/protocolo/entrada no formato AAAA-MM-DD; vazio se não houver." },
    interessado: { type: "string", description: "Requerente, interessado, credor ou empresa." },
    assunto: { type: "string", description: "Resumo curto e claro do objeto do processo, até 120 caracteres." },
    origem: { type: "string", description: "Órgão, secretaria ou setor de onde veio." },
    tipo: { type: "string", description: "Uma expressão curta: Pagamento, Empenho, Licitação, Contrato, Diárias, Restituição, Ofício, Requerimento ou outra." },
    observacoes: { type: "string", description: "Valores em reais, nº de nota fiscal ou contrato, ou outra informação útil visível; vazio se nada." },
    confianca: { type: "string", enum: ["alta", "media", "baixa"] },
  },
};

const PROMPT = `As imagens são fotos da capa (ou primeiras páginas) de um processo administrativo da Secretaria Municipal de Finanças de Itacoatiara (AM).
Extraia os dados para o cadastro no protocolo. Se um campo não estiver legível, deixe "" e não invente nada.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erro: "Use POST." });

  // Só quem está logado no sistema pode usar a leitura.
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
  const { data: auth, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !auth?.user) return res.status(401).json({ erro: "Faça login novamente." });

  const imagens = Array.isArray(req.body?.imagens) ? req.body.imagens.slice(0, 4) : [];
  if (!imagens.length) return res.status(400).json({ erro: "Nenhuma foto enviada." });

  const conteudo = imagens.map((img) => ({
    type: "image",
    source: { type: "base64", media_type: img.tipo || "image/jpeg", data: img.dados },
  }));
  conteudo.push({ type: "text", text: PROMPT });

  try {
    const client = new Anthropic(); // lê ANTHROPIC_API_KEY das variáveis da Vercel
    const resposta = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low", format: jsonSchemaOutputFormat(SCHEMA) },
      messages: [{ role: "user", content: conteudo }],
    });
    if (resposta.stop_reason === "refusal" || !resposta.parsed_output) {
      return res.status(422).json({ erro: "Não consegui ler esta foto. Tente outra mais nítida ou preencha à mão." });
    }
    return res.status(200).json(resposta.parsed_output);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ erro: "Muitas leituras seguidas. Espere um minuto." });
    }
    if (e instanceof Anthropic.AuthenticationError) {
      return res.status(500).json({ erro: "A chave da IA não está configurada na Vercel." });
    }
    console.error(e);
    return res.status(502).json({ erro: "A leitura falhou. Tente de novo ou preencha à mão." });
  }
}
