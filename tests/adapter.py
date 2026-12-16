"""Verify the Python adapter from the published ZIP without any external connection."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import subprocess
import sys

with TemporaryDirectory() as work:
    with ZipFile(Path(__file__).resolve().parents[1]/'dist'/'redaksi-sdk.zip') as sdk:
        sdk.extractall(work)
    subprocess.run([sys.executable, '-c', """
from redaksi import saring
assert saring('Kirim ke uji@example.test')['text'] == 'Kirim ke [EMAIL_1]'
assert saring('Panggil saya Rani Biru.')['text'] == 'Panggil saya [NAMA_1].'
assert saring('Kode OTP: 000000')['text'] == ''
assert saring('uji@example.test',tahan=['EMAIL'])['status'] == 'blocked'
assert saring('BPJS: 0000011000001',tahan=['BPJS'])['status'] == 'blocked'
assert saring('Bantu skripsi semester 7 di Universitas Contoh.',adaptif=True)['text']=='Bantu skripsi semester 7 di sebuah perguruan tinggi.'
assert saring('Bantu skripsi. Email saya uji@example.test.',tahan=['EMAIL'],adaptif=True)['status']=='blocked'
assert saring('Nopol B 1234 XYZ',tahan='EMAIL HP NIK KARTU NPWP KK PASPOR SIM PLAT NIM NISN NAMA LAHIR ALAMAT REKENING VA BPJS RM DIAGNOSIS PERANGKAT RUJUKAN'.split())['status'] == 'blocked'
assert saring('Teks biasa')['status'] == 'unmatched'
assert saring('<script>contoh</script>',balasan=True)['status'] == 'blocked'
assert saring('Saya berusia 22 tahun.',semantik=True)['text'] == 'Saya berusia 20–29 tahun.'
assert saring('Besok Dita Cempaka akan hadir.')['text'] == 'Besok [NAMA_1] akan hadir.'
for bad in [None, 'a'*8193, {'text': 'uji'}, b'bytes']:
    try: saring(bad)
    except ValueError: pass
    else: raise AssertionError('Input must be rejected')
print('Python OK: 12 output checks, 4 invalid inputs')
"""], cwd=work, check=True)
