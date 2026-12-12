"""Loopback-only regression test. No accounts, credential submission, interception or external targets."""
import http.client as hc
import http.server as hs
import json, os, socket, ssl, subprocess as sp, tempfile, threading, time
from pathlib import Path
HERE=Path(__file__).resolve().parent
class Fixture(hs.BaseHTTPRequestHandler):
    hits=0
    def do_POST(self):
        Fixture.hits+=1
        self.send_response(204)
        self.send_header('Set-Cookie','wordpress_sec_demo=synthetic; Path=/')
        self.send_header('Set-Cookie','wordpress_logged_in_demo=synthetic; Path=/')
        self.send_header('X-Powered-By','fixture')
        self.end_headers()
    def log_message(self,*a):pass

def run():
    nginx=os.environ.get('RID_NGINX','nginx')
    version=sp.run([nginx,'-v'],capture_output=True,text=True,check=True).stderr.strip().split('/')[-1]
    with tempfile.TemporaryDirectory() as name,hs.HTTPServer(('127.0.0.1',0),Fixture) as origin:
        d=Path(name)
        (d/'logs').mkdir()
        threading.Thread(target=origin.serve_forever,daemon=True).start()
        sp.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost',
                '-addext','subjectAltName=DNS:localhost','-keyout','mock.key','-out','mock.crt'],
                cwd=d,check=True,capture_output=True)
        with socket.socket() as tmp:
            tmp.bind(('127.0.0.1',0)); port=tmp.getsockname()[1]
        conf=f"""daemon off;
master_process off;
pid {d}/lab.pid;
error_log stderr crit;
events {{worker_connections 64;}}
http {{
    access_log off;
    client_body_temp_path {d}/body;
    proxy_temp_path {d}/proxy;
    fastcgi_temp_path {d}/fastcgi;
    uwsgi_temp_path {d}/uwsgi;
    scgi_temp_path {d}/scgi;
    limit_req_zone $binary_remote_addr zone=rid_lab:1m rate=6r/m;
    upstream fixture {{server 127.0.0.1:{origin.server_port};}}
    server {{
        listen 127.0.0.1:{port} ssl;
        ssl_certificate {d}/mock.crt;
        ssl_certificate_key {d}/mock.key;
        include "{HERE}/edge.conf";
    }}
}}"""
        (d/'nginx.conf').write_text(conf)
        proc=sp.Popen([nginx,'-p',str(d)+'/', '-c',str(d/'nginx.conf')],cwd=d)
        try:
            def connect(ctx,hostname):
                return ctx.wrap_socket(socket.create_connection(('127.0.0.1',port),timeout=3),server_hostname=hostname)
            trusted=ssl.create_default_context(cafile=str(d/'mock.crt'))
            for _ in range(80):
                if proc.poll() is not None:raise RuntimeError('nginx startup')
                try:
                    with connect(trusted,'localhost') as s: protocol=s.version()
                    break
                except ConnectionRefusedError:time.sleep(.025)
            assert protocol in ['TLSv1.2','TLSv1.3']
            checks={}
            for key,ctx,host in [('unknown_ca',ssl.create_default_context(),'localhost'),('wrong_name',trusted,'other.invalid')]:
                try:
                    with connect(ctx,host):raise AssertionError('invalid certificate accepted')
                except ssl.SSLCertVerificationError:checks[key]=True
            codes=[]
            # Seven empty requests to a dummy endpoint. Only the response status and flags are retained.
            for _ in range(7):
                with connect(trusted,'localhost') as s:
                    s.sendall(b'POST /lab-check HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
                    r=hc.HTTPResponse(s); r.begin();r.read()
                    codes.append(r.status)
                    assert r.getheader('Strict-Transport-Security')=='max-age=3600'
                    assert r.getheader('Cache-Control')=='no-store'
                    assert r.getheader('Referrer-Policy')=='no-referrer'
                    assert r.getheader('X-Content-Type-Options')=='nosniff'
                    assert not r.getheader('X-Powered-By')
                    if r.status==204:
                        cookies=r.headers.get_all('Set-Cookie')
                        assert len(cookies)==2
                        for cookie in cookies:
                            flags={s.strip().lower() for s in cookie.split(';')[1:]}
                            assert {'secure','httponly','samesite=lax'}<=flags
            assert codes==[204]*5+[429]*2 and Fixture.hits==5
            print(json.dumps(dict(nginx=version,tls=protocol,rejected=checks,status=codes,upstream=Fixture.hits,
                     cookie_flags=['Secure','HttpOnly','SameSite=Lax'],cookie_names_checked=2,hsts_seconds=3600,
                     response_headers=True,scope='loopback fixture only'),indent=2))
        finally:
            proc.terminate();proc.wait(timeout=5);origin.shutdown()
if __name__=='__main__':run()
