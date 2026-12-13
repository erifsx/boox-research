import json
import threading
import unittest
from http.client import HTTPConnection
from unittest.mock import patch
from pathlib import Path
import companion


def fake_codex(args, **opts):
    assert args[:2] == ['codex', 'exec']
    assert 'read-only' in args and 'shell_tool' in args
    assert "attention" in opts['input']
    Path(args[args.index('-o')+1]).write_text("Simulated response")


class TestCompanion(unittest.TestCase):
    @patch('companion.subprocess.run', side_effect=fake_codex)
    def test_protocol(self, run):
        with companion.HTTPServer(('127.0.0.1', 0), companion.Companion) as server:
            t = threading.Thread(target=server.serve_forever, daemon=True)
            t.start()
            try:
                for token, action, expected in [('wrong', 'brief', 401), (companion.TOKEN,'invalid',400),
                                                 (companion.TOKEN,'brief',200), (companion.TOKEN,'explain',200)]:
                    client = HTTPConnection(*server.server_address, timeout=3)
                    client.request('POST','/',json.dumps(dict(action=action,text='attention')),
                                   {'Authorization':'Bearer '+token})
                    reply = client.getresponse()
                    self.assertEqual(reply.status, expected)
                    if expected==200:
                        self.assertEqual(reply.read(),b'Simulated response')
                    client.close()
                self.assertEqual(run.call_count,2)
            finally:
                server.shutdown()


if __name__ == '__main__':
    unittest.main()
