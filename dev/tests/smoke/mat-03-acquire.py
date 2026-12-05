"""MAT-03 research-only, Powered by Poly Haven. Download CC0 sources once.
No external runtime requests, no original high-resolution maps in evidence."""
import hashlib, io, json, pathlib, shutil, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageOps, ImageStat, ImageDraw

ROOT=pathlib.Path("dist/mat-03")
MAPS=pathlib.Path("assets/tex")
KTX=pathlib.Path("assets/ktx2")
TILES=ROOT/"tiles"
RAW=ROOT/"metadata"
CAT=json.loads(pathlib.Path("tests/smoke/mat-03-catalog.json").read_text())
for d in (ROOT,TILES,RAW): d.mkdir(parents=True,exist_ok=True)
def write(path,data): path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n")
def sha(data): return hashlib.sha256(data).hexdigest()
def get(url,limit,host):
    if urllib.parse.urlsplit(url).hostname!=host or not url.startswith("https://"): raise ValueError("unapproved source "+url)
    req=urllib.request.Request(url,headers={"User-Agent":"DuneGoH-material-research/1.0"})
    with urllib.request.urlopen(req,timeout=60) as res:
        if urllib.parse.urlsplit(res.geturl()).hostname!=host: raise ValueError("unexpected redirect "+res.geturl())
        data=res.read(limit+1)
    if not data or len(data)>limit: raise ValueError("download bounds "+url)
    time.sleep(.25)
    return data
def maps(asset):
    meta=json.loads(get("https://api.polyhaven.com/files/"+asset,2_000_000,"api.polyhaven.com"))
    write(RAW/(asset+"-files.json"),meta)
    result={}
    for role,aliases in [("alb",("diffuse","diff","albedo","basecolor")),("nrm",("nor_gl","normalgl"))]:
        keys=[k for k in meta if k.casefold() in aliases]
        if len(keys)!=1: raise ValueError((asset,role,"map keys",sorted(meta)))
        formats=meta[keys[0]].get("1k",{})
        fmt=next((k for k in ("jpg","png") if k in formats),None)
        if fmt is None: raise ValueError((asset,role,"formats",sorted(formats)))
        info=formats[fmt]; url=info["url"]
        data=get(url,15_000_000,"dl.polyhaven.org")
        if info.get("md5") and hashlib.md5(data).hexdigest()!=info["md5"]: raise ValueError("source MD5 "+url)
        if info.get("size") and len(data)!=info["size"]: raise ValueError("source byte size "+url)
        result[role]=(url,data)
    return result
def stage():
    sources=json.loads((ROOT/"sources.json").read_text())
    manifest=json.loads((KTX/"manifest.json").read_text())
    out={}; records=[]
    for spec in CAT["sources"]:
        name=spec["id"]
        if not any(x["id"]==name and x["status"]=="ready" for x in sources): continue
        stem=spec.get("existing","mat03-"+name)
        record=dict(id=name,asset=spec["asset"],files={})
        for role in ("alb","nrm"):
            for folder,ext in ((MAPS,"jpg"),(KTX,"ktx2")):
                src=folder/(stem+"-"+role+"."+ext)
                target=TILES/("mat03-"+name+"-"+role+"."+ext)
                shutil.copyfile(src,target)
                data=target.read_bytes()
                if not data or len(data)>1_500_000: raise ValueError("optimized file bounds "+str(target))
                record["files"][target.name]={"sha256":sha(data),"bytes":len(data),"original":src.name}
                if ext=="ktx2": record["files"][target.name]["encoderKey"]=manifest[src.name]
        out[name]=record
        records.append(record)
    if "rock-sandy" not in out: raise ValueError("existing accepted rock missing")
    write(ROOT/"manifest.json",out)
    write(ROOT/"encoded.json",records)
    (ROOT/"tile-sha256.txt").write_text("".join(sha(f.read_bytes())+"  "+f.name+"\n" for f in sorted(TILES.iterdir())))
    dst=pathlib.Path("dist/pwa/mat-lab");dst.mkdir(parents=True,exist_ok=True)
    for f in TILES.iterdir(): shutil.copyfile(f,dst/f.name)
    shutil.copyfile(ROOT/"manifest.json",dst/"manifest.json")
    cols=4;size=200
    card=Image.new("RGB",(cols*size,((len(CAT["sources"])+cols-1)//cols)*230),(27,28,30))
    draw=ImageDraw.Draw(card)
    for i,spec in enumerate(CAT["sources"]):
        x=i%cols*size;y=i//cols*230
        f=TILES/("mat03-"+spec["id"]+"-alb.jpg")
        if f.exists():
            with Image.open(f) as im: card.paste(im.resize((192,192)),(x+4,y+4))
        draw.text((x+4,y+198),spec["id"],fill="white")
        draw.text((x+4,y+211),spec["asset"] if f.exists() else "UNAVAILABLE",fill="white")
    card.save(ROOT/"contact-sheet.jpg",quality=92)
    print("STAGED",len(out),"materials",sum(f.stat().st_size for f in TILES.iterdir()),"bytes",flush=True)
if "--stage" in sys.argv:
    stage();sys.exit(0)
records=[]
for spec in CAT["sources"]:
    name=spec["id"];asset=spec["asset"]
    row=dict(id=name,asset=asset,provider="Poly Haven",license="CC0",page="https://polyhaven.com/a/"+asset,status="pending",maps=[])
    try:
        if spec.get("existing"):
            row["status"]="ready";row["reuse"]=spec["existing"]
            for role in ("alb","nrm"):
                for folder,ext in ((MAPS,"jpg"),(KTX,"ktx2")):
                    f=folder/(spec["existing"]+"-"+role+"."+ext)
                    row["maps"].append(dict(role=role,format=ext,output=f.name,outputSha256=sha(f.read_bytes()),outputBytes=f.stat().st_size))
        else:
            prepared=[]
            for role,(url,source) in maps(asset).items():
                with Image.open(io.BytesIO(source)) as im:
                    im.load()
                    if im.width!=im.height or im.width<512: raise ValueError("square tile required "+str(im.size))
                    size=list(im.size)
                    im=im.convert("RGB").resize((512,512),Image.Resampling.LANCZOS)
                    if role=="alb":
                        gray=ImageOps.grayscale(im);avg=ImageStat.Stat(gray).mean[0]
                        if spec.get("compose"):
                            base=Image.open(ROOT/("base-"+spec["compose"]+".png")).convert("L").resize((512,512),Image.Resampling.LANCZOS)
                            bound=spec["maxDelta"]
                            delta=[max(-bound,min(bound,round((x-avg)*spec["contrast"]))) for x in range(256)]
                            out=Image.new("L",(512,512))
                            out.putdata([max(0,min(255,b+delta[g])) for b,g in zip(base.getdata(),gray.getdata())])
                            im=out.convert("RGB")
                        else:
                            im=gray.point([max(0,min(255,round(spec["mean"]+(x-avg)*spec["contrast"]))) for x in range(256)]).convert("RGB")
                    out=MAPS/("mat03-"+name+"-"+role+".jpg")
                    buf=io.BytesIO();im.save(buf,format="JPEG",quality=95,subsampling=0)
                    data=buf.getvalue()
                    prepared.append((out,data))
                    row["maps"].append(dict(role=role,url=url,sourceSha256=sha(source),sourceBytes=len(source),sourceSize=size,output=out.name,outputSha256=sha(data),outputBytes=len(data),recipe=spec))
            if len(prepared)!=2: raise ValueError("incomplete pair")
            for f,data in prepared: f.write_bytes(data)
            row["status"]="ready"
    except Exception as error:
        row["status"]="unavailable";row["error"]=str(error)
    records.append(row);write(ROOT/"sources.json",records)
    print("SOURCE",name,asset,row["status"],row.get("error",""),flush=True)
if not any(x["status"]=="ready" and not x.get("reuse") for x in records):
    raise RuntimeError("no new candidate maps acquired")
