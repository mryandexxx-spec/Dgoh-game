"""Research only: retrieve CC0 maps, normalize color around the existing arena palette."""
import hashlib, io, json, pathlib, urllib.request, zipfile
from PIL import Image, ImageOps, ImageStat

ROOT = pathlib.Path("dist/mat-01")
RAW = ROOT / "source"
MAPS = pathlib.Path("assets/tex")
RAW.mkdir(parents=True, exist_ok=True)
MAPS.mkdir(parents=True, exist_ok=True)
records = []
def get(url, limit=30_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": "DuneGoH-material-research/1.0"})
    with urllib.request.urlopen(req, timeout=60) as response:
        data = response.read(limit+1)
    if not data or len(data)>limit: raise ValueError("download size: "+url)
    return data
def sha(data): return hashlib.sha256(data).hexdigest()
def ambient(asset):
    url = "https://ambientcg.com/get?file="+asset+"_1K-JPG.zip"
    data = get(url)
    (RAW/(asset+".zip")).write_bytes(data)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        maps = {}
        for role, suffix in [("alb","_Color.jpg"),("nrm","_NormalGL.jpg")]:
            names = [n for n in z.namelist() if n.lower().endswith(suffix.lower())]
            if len(names)!=1: raise ValueError((asset,role,names))
            if z.getinfo(names[0]).file_size>15_000_000: raise ValueError("map too large")
            maps[role] = (url+"#"+names[0],z.read(names[0]))
    return maps, sha(data)
def poly(asset):
    meta=json.loads(get("https://api.polyhaven.com/files/"+asset,2_000_000))
    maps={}
    # Poly Haven API map labels differ from filename suffixes (Diffuse vs diff).
    # Resolve only known equivalent labels; do not silently select arbitrary maps.
    (RAW/(asset+"-files.json")).write_text(json.dumps(meta,indent=2)+"\n")
    print("POLY_MAPS",asset,sorted(meta),flush=True)
    for role, aliases in [("alb",("Diffuse","diff","Albedo","BaseColor")),("nrm",("nor_gl","NormalGL"))]:
        keys=[k for k in meta if k.casefold() in {a.casefold() for a in aliases}]
        if len(keys)!=1: raise ValueError((asset,role,"map keys",keys,sorted(meta)))
        resolutions=meta[keys[0]]
        formats=resolutions.get("1k",{})
        fmt=next((f for f in ("jpg","png") if f in formats),None)
        if fmt is None: raise ValueError((asset,role,"1k formats",sorted(formats)))
        info=formats[fmt]
        url=info["url"]
        if not url.startswith("https://dl.polyhaven.org/"): raise ValueError(url)
        data=get(url,15_000_000)
        if info.get("md5") and hashlib.md5(data).hexdigest()!=info["md5"]: raise ValueError("source checksum "+url)
        maps[role]=(url,data)
    return maps,None
for name,provider,asset,mean,contrast in [
    ("sand","poly","aerial_beach_01",222,1.10),
    ("rock","poly","rock_2",222,.75),
    ("concrete","ambient","Concrete033",218,1.45),
    ("metal","ambient","MetalPlates001",215,1.15),
]:
    maps,archive = (ambient if provider=="ambient" else poly)(asset)
    for role,(url,source) in maps.items():
        (RAW/(name+"-"+role+".jpg")).write_bytes(source)
        with Image.open(io.BytesIO(source)) as im:
            im.load()
            if im.width!=im.height or im.width<512: raise ValueError("invalid tile "+name)
            source_size=list(im.size)
            im=im.convert("RGB").resize((512,512),Image.Resampling.LANCZOS)
            if role=="alb":
                # Keep original vertex/material tint, retain source microtexture, avoid multiplying in a second dark palette.
                gray=ImageOps.grayscale(im)
                average=ImageStat.Stat(gray).mean[0]
                im=gray.point([max(0,min(255,round(mean+(i-average)*contrast))) for i in range(256)]).convert("RGB")
            out=MAPS/("mat01-"+name+"-"+role+".jpg")
            im.save(out,quality=95,subsampling=0)
        records.append(dict(name=name,role=role,provider=provider,asset=asset,license="CC0",url=url,sourceSha256=sha(source),archiveSha256=archive,sourceBytes=len(source),sourceSize=source_size,output=out.name,outputSha256=sha(out.read_bytes()),outputBytes=out.stat().st_size,recipe="512 Lanczos; RGB JPEG q95 4:4:4; albedo grayscale mean/contrast normalization; NormalGL unmodified apart from resize/encoding",targetMean=mean if role=="alb" else None,contrast=contrast if role=="alb" else None))
    (ROOT/"sources.json").write_text(json.dumps(records,indent=2)+"\n")
    print("SOURCE",name,provider,asset,flush=True)
