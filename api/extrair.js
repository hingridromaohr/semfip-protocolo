// Lê a foto da capa de um processo e devolve os campos para o cadastro.
// Usa o Gemini (Google), que tem uso gratuito com limite.
// Roda no servidor da Vercel: a chave GEMINI_API_KEY nunca vai para o navegador.
import { createClient } from "@supabase/supabase-js";

export const config = { maxDuration: 60 };

const MODELO = process.env.GEMINI_MODEL || "gemini-2.5-flash";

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

  // Nos modelos 2.5, desliga o "pensamento" para a resposta vir rápida.
  const corpoPedido = (modelo) =>
    JSON.stringify({
      contents: [{ role: "user", parts: partes }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: SCHEMA,
        temperature: 0,
        ...(modelo.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });

  // O plano gratuito às vezes fica sobrecarregado (erro 503). Tenta de novo e,
  // se continuar ocupado, passa para outro modelo gratuito do Gemini.
  const modelos = [...new Set([MODELO, "gemini-2.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"])];
  const inicio = Date.now();
  let ultimoStatus = 0;

  for (const modelo of modelos) {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      if (Date.now() - inicio > 47000) break;
      let r, corpo;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
          body: corpoPedido(modelo),
          signal: AbortSignal.timeout(Math.max(5000, Math.min(20000, 52000 - (Date.now() - inicio)))),
        });
        corpo = await r.json().catch(() => ({}));
      } catch (e) {
        console.error("Gemini", modelo, "falha de rede", e?.message);
        ultimoStatus = 0;
        break; // lento ou fora do ar: passa para o próximo modelo
      }

      if (r.ok) {
        const texto = corpo?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        let dados;
        try { dados = JSON.parse(texto); } catch { dados = null; }
        if (!dados) {
          return res.status(422).json({ erro: "Não consegui ler esta foto. Tente outra mais nítida ou preencha à mão." });
        }
        return res.status(200).json(dados);
      }

      ultimoStatus = r.status;
      const detalhe = JSON.stringify(corpo).slice(0, 500);
      console.error("Gemini", modelo, r.status, detalhe);

      const chaveErrada = r.status === 401 || r.status === 403 || /API_KEY_INVALID|API key not valid/i.test(detalhe);
      if (chaveErrada) return res.status(500).json({ erro: "A chave da IA não está certa na Vercel." });

      if (r.status === 404 || r.status === 400) break; // modelo indisponível: vai para o próximo
      if (r.status === 429) break; // limite deste modelo: tenta outro modelo
      await new Promise((ok) => setTimeout(ok, 1500)); // 500/503: espera um pouco e tenta de novo
    }
  }

  if (ultimoStatus === 429) {
    return res.status(429).json({ erro: "Limite gratuito da IA atingido. Espere um minuto ou preencha à mão." });
  }
  return res.status(503).json({ erro: "A IA do Google está sobrecarregada agora. Tente de novo em alguns minutos ou preencha à mão." });
}
