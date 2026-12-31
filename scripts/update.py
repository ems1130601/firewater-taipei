"""Stage all downloads and reports before replacing tracked files."""
from pathlib import Path
import subprocess,sys,os,tempfile,shutil,json
root=Path(__file__).resolve().parent.parent
os.environ['PYTHONPATH']=str(root/'lib')
os.environ['PYTHONUTF8']='1'
with tempfile.TemporaryDirectory(dir=root) as tmp:
 stage=Path(tmp)
 (stage/'public/data').mkdir(parents=True)
 (stage/'reports').mkdir()
 meta=Path('public/data/metadata.json')
 if (root/meta).exists():shutil.copy(root/meta,stage/meta)
 subprocess.run([sys.executable,str(root/'scripts/build.py'),'--fetch'],cwd=stage,check=True)
 subprocess.run([sys.executable,str(root/'scripts/validate.py')],cwd=stage,check=True)
 if (root/meta).exists() and json.loads((root/meta).read_text('utf8'))['version']==json.loads((stage/meta).read_text('utf8'))['version']:
  print('Verified. No upstream changes.')
 else:
  for folder in ['public/data','reports']:
   for file in (stage/folder).iterdir():os.replace(file,root/folder/file.name)
  print('Updated. Inspect git diff before publishing.')
