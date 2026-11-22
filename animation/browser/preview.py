"""Serve the released episode on loopback for playback and seeking."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
from urllib.parse import urlsplit


OUTPUT = Path(__file__).resolve().parents[1] / "output"


def byte_range(value, size):
    match = re.fullmatch(r"bytes=([0-9]*)-([0-9]*)", value.strip(), re.IGNORECASE)
    if not match or size == 0:
        raise ValueError
    first, last = match.groups()
    if not first:
        if not last or int(last) == 0:
            raise ValueError
        return max(0, size - int(last)), size - 1
    start = int(first)
    end = min(int(last), size - 1) if last else size - 1
    if start > end:
        raise ValueError
    return start, end


class PreviewHandler(BaseHTTPRequestHandler):
    movie = OUTPUT / "story1.mp4"
    movie_url = "/story1.mp4"

    def do_HEAD(self):
        self.serve_movie(send_body=False)

    def do_GET(self):
        self.serve_movie(send_body=True)

    def serve_movie(self, send_body):
        path = urlsplit(self.path).path
        if path == "/":
            self.send_response(302)
            self.send_header("Location", self.movie_url)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if path != self.movie_url:
            self.send_error(404)
            return
        try:
            movie = self.movie.open("rb")
        except FileNotFoundError:
            self.send_error(404)
            return
        with movie:
            size = os.fstat(movie.fileno()).st_size
            request_range = self.headers.get("Range")
            start, end = 0, size - 1
            if request_range is not None:
                try:
                    start, end = byte_range(request_range, size)
                except ValueError:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            length = end - start + 1
            # Release the Windows file handle before a slow client consumes the
            # response. The next request can then read an atomically replaced MP4.
            if send_body:
                movie.seek(start)
                body = movie.read(length)
        try:
            self.send_response(206 if request_range is not None else 200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Cache-Control", "no-store")
            if request_range is not None:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(length))
            self.end_headers()
            if send_body:
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # Players abandon an active request when seeking.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--story", type=int, choices=(1, 2, 3), default=1)
    parser.add_argument("--build", type=Path, help="Open the candidate in this build directory")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("port must be in the range 0 to 65535")

    class EpisodePreview(PreviewHandler):
        movie = (args.build or OUTPUT) / f"story{args.story}.mp4"
        movie_url = f"/{movie.name}"

    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), EpisodePreview)
    except OSError as error:
        parser.exit(1, f"Could not open loopback port {port}: {error}\n")
    with server:
        print(f"http://127.0.0.1:{server.server_port}{EpisodePreview.movie_url}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
