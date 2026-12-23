import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from crawlingo import Crawl, Page, Session


class InteractiveTest(unittest.TestCase):
    def setUp(self):
        self.posts = []
        self.calls = []
        received = self.received = threading.Event()
        calls, posts = self.calls, self.posts

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                calls.append((self.path, self.headers.get("X-Test")))
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b'<h1>Old</h1><a href="/two">One</a><a href="/three">Two</a>')

            def do_POST(self):
                posts.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                self.send_response(204)
                self.end_headers()
                received.set()

            def log_message(self, *args):
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{server.server_port}"
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

    def test_hooks_and_filtered_iteration(self):
        events = []

        def rewrite(request):
            request.url = self.url + "/rewritten"
            request.headers = {"X-Test": "yes"}

        page = Page(self.url).before_fetch(rewrite).after_fetch(lambda res: events.append(res.status))
        page.before_parse(lambda html: events.append("parse"))
        page.before_parse(lambda html: html.replace("Old", "New"))
        self.assertEqual(page.css("h1").text(), "New")
        self.assertIn("New", page.html())
        self.assertEqual(events, [200, "parse"])
        self.assertEqual(self.calls, [("/rewritten", "yes")])
        links = page.css("a").filter(lambda item: item.text() == "Two")
        self.assertEqual(links.map(lambda item: item.attr("href")), ["/three"])
        self.assertEqual(len(list(links)), 1)

    def test_crawl_export_and_webhook(self):
        crawl = Crawl(self.url).respect_robots(False).follow("a").depth(0)
        rows = crawl.field("title", "h1").webhook(self.url + "/hook").build()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["title"], "Old")
        self.assertTrue(self.received.wait(3))
        self.assertEqual(self.posts[0]["fields"], rows[0].to_dict())
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "rows.json"
            rows.to_json(str(output))
            self.assertEqual(json.loads(output.read_text()), [{"title": "Old"}])

    def test_scheduled_crawl_stops(self):
        crawl = Session().crawl(self.url).respect_robots(False).webhook(self.url + "/hook")
        for value in (0, -1, 1.5, True):
            with self.assertRaises(ValueError):
                crawl.schedule(value)
        crawl.schedule(1)
        try:
            self.assertTrue(self.received.wait(3))
        finally:
            crawl.cancel()
        self.received.clear()
        self.assertFalse(self.received.wait(1.25))
        self.assertEqual(len(self.calls), 1)
