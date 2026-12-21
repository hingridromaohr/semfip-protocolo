// Lê a foto da capa de um processo e devolve os campos para o cadastro.
// Usa o Gemini (Google), que tem uso gratuito com limite.
// Roda no servidor da Vercel: a chave GEMINI_API_KEY nunca vai para o navegador.
import { createClient } from "@supabase/supabase-js";

export const config = { maxDuration: 60 };

const MODELO = process.env.GEMINI_MODEL || "gemini-flash-latest";

const SCHEMA = {
  type: "object",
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
  const supabase = createClient(
    (process.env.VITE_SUPABASE_URL || "").trim(),
    (process.env.VITE_SUPABASE_ANON_KEY || "").trim()
  );
  const { data: auth, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !auth?.user) return res.status(401).json({ erro: "Faça login novamente." });

  const chave = (process.env.GEMINI_API_KEY || "").trim();
  if (!chave) return res.status(500).json({ erro: "A chave da IA não está configurada na Vercel." });

  const imagens = Array.isArray(req.body?.imagens) ? req.body.imagens.slice(0, 4) : [];
  if (!imagens.length) return res.status(400).json({ erro: "Nenhuma foto enviada." });

  const partes = imagens.map((img) => ({
    inline_data: { mime_type: img.tipo || "image/jpeg", data: img.dados },
  }));
  partes.push({ text: PROMPT });

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({
          contents: [{ role: "user", parts: partes }],
          generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0 },
        }),
      }
    );
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("Gemini", r.status, JSON.stringify(corpo).slice(0, 500));
      if (r.status === 429) return res.status(429).json({ erro: "Limite gratuito da IA atingido. Espere um minuto ou preencha à mão." });
      if (r.status === 400 || r.status === 401 || r.status === 403) {
        return res.status(500).json({ erro: "A chave da IA não está certa na Vercel." });
      }
      return res.status(502).json({ erro: "A leitura falhou. Tente de novo ou preencha à mão." });
    }
    const texto = corpo?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    let dados;
    try { dados = JSON.parse(texto); } catch { dados = null; }
    if (!dados) {
      return res.status(422).json({ erro: "Não consegui ler esta foto. Tente outra mais nítida ou preencha à mão." });
    }
    return res.status(200).json(dados);
  } catch (e) {
    console.error(e);
    return res.status(502).json({ erro: "A leitura falhou. Tente de novo ou preencha à mão." });
  }
}
