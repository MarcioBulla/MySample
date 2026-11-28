#!/usr/bin/env python3
"""Package the validated static site with a SHA-256 manifest for ColdLab."""
from pathlib import Path
import hashlib,io,json,re,sys,tarfile
root=Path('dist').resolve();revision=sys.argv[1];archive=Path(sys.argv[2])
if not re.fullmatch(r'[a-f0-9]{7,40}-[0-9]{1,12}',revision):raise SystemExit('Invalid release revision')
required=['index.html']
for name in required:
 if not (root/name).is_file() or not (root/name).stat().st_size:raise SystemExit('Missing artifact: '+name)
files={}
for p in sorted(root.rglob('*')):
 if p.is_symlink() or not (p.is_file() or p.is_dir()):raise ValueError('Links or special files in output')
 if not p.is_file():continue
 name=p.relative_to(root).as_posix()
 if any(c.startswith('.') for c in p.relative_to(root).parts) or p.suffix.lower() in ['.qmd','.md','.mdx','.bib','.key','.pem','.yml','.yaml','.toml','.ini','.sh','.py','.container','.network','.volume','.pod']:raise ValueError('Source/configuration in output: '+name)
 if name in ['_coldlab_manifest.json','release.json']:raise ValueError('Reserved artifact name')
 files[name]=hashlib.sha256(p.read_bytes()).hexdigest()
with tarfile.open(archive,'w:gz') as out:
 for name in files:out.add(root/name,arcname=name,recursive=False)
 data=json.dumps({'revision':revision,'files':files},sort_keys=True).encode();member=tarfile.TarInfo('_coldlab_manifest.json');member.size=len(data);out.addfile(member,io.BytesIO(data))
print(json.dumps({'revision':revision,'files':len(files),'type':'static-site'}))
