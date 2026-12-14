"""Exercise both S3 address formats on a loopback TLS server with moto[server]."""
import json, os, subprocess, tempfile, threading
from pathlib import Path
import boto3
from botocore.auth import S3SigV4Auth
from botocore.awsrequest import AWSRequest
from botocore.credentials import Credentials
from moto import mock_aws
from moto.server import create_backend_app
from werkzeug.serving import make_server

with tempfile.TemporaryDirectory() as folder, mock_aws():
    root = Path(folder)
    key, cert, trust, hosts = [root / name for name in ('key', 'cert', 'trust', 'hosts')]
    hosts.write_text('127.0.0.1 localhost reading.localhost\n')
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                    '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost',
                    '-addext', 'subjectAltName=DNS:localhost,DNS:reading.localhost'],
                   check=True, stderr=subprocess.DEVNULL)
    subprocess.run(['keytool', '-importcert', '-noprompt', '-alias', 'local', '-file',
                    cert, '-keystore', trust, '-storepass', 'testing'], check=True)
    s3 = boto3.client('s3', region_name='us-east-1')
    s3.create_bucket(Bucket='reading')
    s3.put_object(Bucket='reading', Key='notes/a + b.html', Body=b'hello')
    backend = create_backend_app('s3')
    seen = []
    def app(env, start):
        host = env['HTTP_HOST']
        url = 'https://' + host + env['RAW_URI']
        stamp = env['HTTP_X_AMZ_DATE']
        auth = S3SigV4Auth(Credentials('fixture', 'secret'), 's3', region)
        req = AWSRequest(method='GET', url=url, headers={
            'host':host, 'x-amz-content-sha256':env['HTTP_X_AMZ_CONTENT_SHA256'],
            'x-amz-date':stamp})
        req.context['timestamp'] = stamp
        signature = auth.signature(auth.string_to_sign(req, auth.canonical_request(req)), req)
        assert env['HTTP_AUTHORIZATION'].endswith('Signature=' + signature)
        seen.append(host.split(':')[0])
        return backend(env, start)
    server = make_server('127.0.0.1', 0, app, ssl_context=(str(cert), str(key)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        for style, region in [('path','us-east-1'), ('virtual','auto')]:
            cfg = dict(s3Host=f'https://localhost:{server.server_port}', s3Style=style,
                       s3Bucket='reading', s3Region=region, s3Path='notes',
                       s3User='fixture', s3Key='secret')
            file = root / 'cfg.json'
            file.write_text(json.dumps(cfg))
            opts = f'-Djdk.net.hosts.file={hosts} -Djavax.net.ssl.trustStore={trust} -Djavax.net.ssl.trustStorePassword=testing'
            subprocess.run(['bash','test_services.sh',file], check=True,
                           env=dict(os.environ, JAVA_TOOL_OPTIONS=opts))
        assert seen == ['localhost']*2 + ['reading.localhost']*2
    finally:
        server.shutdown()
