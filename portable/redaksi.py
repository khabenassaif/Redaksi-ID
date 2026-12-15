"""Adapter lokal Redaksi-ID untuk Python 3.9+. Membutuhkan Node.js 22+."""
import json
import re
import subprocess
from pathlib import Path
from shutil import which

_CLI = Path(__file__).resolve().with_name('redaksi-cli.mjs')


def saring(teks, *, tahan=(), balasan=False, semantik=False, adaptif=False):
    """Kembalikan status, text, count, types. Hentikan pemrosesan saat terjadi kesalahan."""
    if (not isinstance(teks, str) or len(teks) > 8192 or type(balasan) is not bool
            or type(semantik) is not bool or type(adaptif) is not bool or sum((balasan, semantik, adaptif)) > 1
            or not isinstance(tahan, (tuple, list)) or len(tahan) > 20
            or not all(isinstance(t, str) and re.fullmatch(r'[A-Z]{1,24}', t) for t in tahan)
            or len(tahan) != len(set(tahan))):
        raise ValueError('Teks atau kategori tidak valid')
    node = which('node')
    if not node:
        raise RuntimeError('Node.js belum tersedia')
    args = [node, str(_CLI)]
    if tahan:
        args.append('--hold=' + ','.join(tahan))
    if adaptif:
        args.append('--adaptive')
    if semantik:
        args.append('--semantic')
    if balasan:
        args.append('--reply')
    try:
        run = subprocess.run(args, input=teks.encode('utf-8'), capture_output=True,
                             timeout=10, check=False)
        data = json.loads(run.stdout)
        if (not isinstance(data, dict) or set(data) != {'status','text','types','count'}
                or not isinstance(data['text'], str)
                or (run.returncode, data['status']) not in
                ((0,'masked'), (0,'unmatched'), (2,'blocked'))
                or (data['status'] == 'blocked' and data['text'])):
            raise ValueError()
        return data
    except (ValueError, TypeError, OSError, subprocess.SubprocessError):
        raise RuntimeError('Penyaringan lokal gagal. Jangan teruskan pesan.') from None
