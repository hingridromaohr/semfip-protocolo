#!/usr/bin/env python3
"""Fotos e cenas: copiar e ajustar, buscar no Pexels e anotar o que foi usado.

  midia.py preparar ORIGINAL SAIDA --formato video|carrossel|topo [--foco 0.5,0.4] [--luz 1.0]
  midia.py buscar "mesa de trabalho" [--tipo foto|video]
  midia.py baixar ID SAIDA [--tipo foto|video]
  midia.py usadas
  midia.py registrar POST ARQUIVO [ARQUIVO ...]
"""
import argparse, csv, datetime, json, os, subprocess, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
ORIGINAIS = [RAIZ / "minhas-fotos", RAIZ / "meus-videos"]
USADAS = RAIZ / "registro" / "midias-usadas.csv"
PEXELS = RAIZ / "registro" / "pexels.csv"
VIDEOS = {".mp4", ".mov", ".m4v", ".webm", ".avi", ".mkv"}
TAMANHOS = {"video": (1080, 1920), "carrossel": (1080, 1350), "topo": (1080, 760)}


def parar(msg):
    sys.exit("PAREI: " + msg)


def saida_segura(caminho):
    p = Path(caminho).resolve()
    if (RAIZ / "posts").resolve() not in p.parents:
        parar("a cópia precisa ficar dentro da pasta posts. Os originais nunca são alterados.")
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def ler(arq):
    if not arq.exists():
        return []
    with arq.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def anotar(arq, linha):
    arq.parent.mkdir(exist_ok=True)
    novo = not arq.exists()
    with arq.open("a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(linha))
        if novo:
            w.writeheader()
        w.writerow(linha)


def preparar(a):
    origem, saida = Path(a.original).resolve(), saida_segura(a.saida)
    if not origem.exists():
        parar(f"não achei {origem}")
    if origem == saida:
        parar("a saída não pode ser o próprio original.")
    L, A = TAMANHOS[a.formato]
    fx, fy = (min(1, max(0, float(v))) for v in a.foco.split(","))
    c = json.loads((RAIZ / "equipe/visual.json").read_text(encoding="utf-8"))["clima"]
    if origem.suffix.lower() in VIDEOS:
        r, b = 1 + c["calor"], 1 - c["calor"]
        filtro = (f"scale={L}:{A}:force_original_aspect_ratio=increase,"
                  f"crop={L}:{A}:(iw-ow)*{fx}:(ih-oh)*{fy},"
                  f"colorchannelmixer=rr={r}:bb={b},"
                  f"eq=saturation={c['saturacao']}:contrast={c['contraste']}:brightness={(a.luz - 1) / 2}")
        # -an: sem som, para nunca levar voz junto. -map_metadata -1: tira o local da gravação.
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(origem), "-vf", filtro, "-an",
                        "-map_metadata", "-1", "-c:v", "libx264", "-crf", "16",
                        "-pix_fmt", "yuv420p", str(saida)], check=True)
    else:
        from PIL import Image, ImageEnhance, ImageOps
        if origem.suffix.lower() in {".heic", ".heif"}:
            try:
                import pillow_heif
                pillow_heif.register_heif_opener()
            except ImportError:
                parar("foto de iPhone (HEIC). Falta o leitor gratuito: pip install pillow-heif")
        im = ImageOps.exif_transpose(Image.open(origem)).convert("RGB")
        if im.width < L * 0.7 or im.height < A * 0.7:
            print(f"AVISO: foto pequena ({im.width}x{im.height}); pode ficar sem nitidez.")
        # Vídeo guarda o dobro do tamanho, para o movimento leve sair suave.
        k = 2 if a.formato == "video" else 1
        im = ImageOps.fit(im, (L * k, A * k), Image.LANCZOS, centering=(fx, fy))
        r, g, b = im.split()
        r = r.point(lambda v: min(255, round(v * (1 + c["calor"]))))
        b = b.point(lambda v: round(v * (1 - c["calor"])))
        im = Image.merge("RGB", (r, g, b))
        im = ImageEnhance.Brightness(im).enhance(a.luz)
        im = ImageEnhance.Color(im).enhance(c["saturacao"])
        im = ImageEnhance.Contrast(im).enhance(c["contraste"])
        im.save(saida, quality=95)  # sem os dados de local que o celular grava
    print("Cópia pronta:", saida.relative_to(RAIZ))


def pedir(url, chave=True):
    h = {"User-Agent": "Mozilla/5.0"}
    if chave and os.environ.get("PEXELS_API_KEY"):
        h["Authorization"] = os.environ["PEXELS_API_KEY"]
    try:
        return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60)
    except urllib.error.HTTPError as e:
        parar(f"o Pexels respondeu erro {e.code}. Se for 401 ou 403, a chave falta ou está errada.")
    except urllib.error.URLError as e:
        parar(f"não consegui falar com o Pexels ({e.reason}). O acesso ao site pode não estar liberado.")


def buscar(a):
    base = "https://api.pexels.com/" + ("v1/search" if a.tipo == "foto" else "videos/search")
    q = urllib.parse.urlencode({"query": a.busca, "orientation": "portrait", "per_page": 15, "locale": "pt-BR"})
    d = json.load(pedir(f"{base}?{q}"))
    for x in d["photos" if a.tipo == "foto" else "videos"]:
        if a.tipo == "foto":
            print(x["id"], "|", x.get("alt") or "sem descrição", "|", x["photographer"], "|", x["url"])
        else:
            print(x["id"], "|", f"{x['duration']}s", "|", x["user"]["name"], "|", x["url"])


def baixar(a):
    saida = saida_segura(a.saida)
    foto = a.tipo == "foto"
    x = json.load(pedir("https://api.pexels.com/" + (f"v1/photos/{a.id}" if foto else f"videos/videos/{a.id}")))
    if foto:
        link, autor = x["src"]["original"], x["photographer"]
    else:
        mp4 = [f for f in x["video_files"] if f["file_type"] == "video/mp4" and f.get("width")]
        bons = [f for f in mp4 if min(f["width"], f["height"]) >= 1080] or mp4
        link, autor = min(bons, key=lambda f: f["width"] * f["height"])["link"], x["user"]["name"]
    saida.write_bytes(pedir(link, chave=False).read())
    anotar(PEXELS, {"data": datetime.date.today().isoformat(), "arquivo": str(saida.relative_to(RAIZ)),
                    "id": f"pexels-{a.tipo}-{a.id}", "autor": autor, "link": x["url"]})
    print("Baixado e anotado:", saida.relative_to(RAIZ), "| autor:", autor)


def recentes():
    linhas = ler(USADAS)
    posts = list(dict.fromkeys(l["post"] for l in linhas))[-6:]
    return [l for l in linhas if l["post"] in posts]


def usadas(a):
    for l in recentes():
        print(l["post"], "|", l["arquivo"])
    if not recentes():
        print("Nenhuma imagem usada ainda.")


def registrar(a):
    antes = {(l["post"], l["arquivo"]) for l in ler(USADAS)}
    outros = {l["arquivo"] for l in recentes() if l["post"] != a.post}
    for arq in dict.fromkeys(a.arquivos):
        if arq in outros:
            print("AVISO: já usada em post recente:", arq)
        if (a.post, arq) not in antes:
            anotar(USADAS, {"data": datetime.date.today().isoformat(), "post": a.post, "arquivo": arq})
    print("Anotado.")


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
s = p.add_subparsers(required=True)
x = s.add_parser("preparar"); x.add_argument("original"); x.add_argument("saida")
x.add_argument("--formato", choices=TAMANHOS, required=True)
x.add_argument("--foco", default="0.5,0.5"); x.add_argument("--luz", type=float, default=1.0); x.set_defaults(f=preparar)
x = s.add_parser("buscar"); x.add_argument("busca"); x.add_argument("--tipo", choices=["foto", "video"], default="foto"); x.set_defaults(f=buscar)
x = s.add_parser("baixar"); x.add_argument("id", type=int); x.add_argument("saida")
x.add_argument("--tipo", choices=["foto", "video"], default="foto"); x.set_defaults(f=baixar)
x = s.add_parser("usadas"); x.set_defaults(f=usadas)
x = s.add_parser("registrar"); x.add_argument("post"); x.add_argument("arquivos", nargs="+"); x.set_defaults(f=registrar)
a = p.parse_args()
a.f(a)
