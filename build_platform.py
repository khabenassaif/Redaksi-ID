"""Build standalone, allowlisted integration ZIPs. Never package environment or vault data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from hashlib import sha256

root=Path(__file__).resolve().parent
dist=root/'dist'
app=root/'platform'
base=['regions','policy','filter','guard','portable']
def source(parts):
    return '\n'.join((dist/(part+'.js')).read_text() for part in parts)
engine=source(base+['context-model','name-model','names','context','risk','bridge','session'])+'\nexport {screenText,accessPolicy,contextPrivacy};\n'
(app/'engine.mjs').write_text(engine)
def release(name,folder,files,extras):
    payload={n:folder/n for n in files}
    payload.update(extras)
    with ZipFile(dist/name,'w') as z:
        for path,src in sorted(payload.items()):
            assert isinstance(src,bytes) or not src.is_symlink()
            z.writestr(ZipInfo(path,date_time=(2026,12,13,0,0,0)),src if isinstance(src,bytes) else src.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(dist/name) as z:assert z.testzip() is None
    print(name,sha256((dist/name).read_bytes()).hexdigest())
extras={'engine.mjs':app/'engine.mjs','wilayah-LICENSE.txt':dist/'wilayah-LICENSE.txt'}
release('redaksi-extension.zip',root/'extension',['manifest.json','background.mjs','page.js','popup.html','popup.css','popup.mjs','insert.mjs','README.md',*(f'icon-{n}.png' for n in (16,32,48,128))],{**extras,'mark.svg':dist/'mark.svg'})
release('redaksi-kit.zip',app,['package.json','middleware.mjs','access.mjs','setup.mjs','provider.mjs','gateway.mjs','server.mjs','client.mjs','mcp.mjs','smoke.mjs','README.md','Dockerfile','mcp.example.json'],extras)
