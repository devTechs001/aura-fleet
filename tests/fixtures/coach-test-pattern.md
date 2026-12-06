# Coach source-video fixture

`coach-test-pattern.webm` is a 12-second, 160×90, 4 fps, silent VP8/WebM clip generated from FFmpeg's synthetic `testsrc2` filter. It contains no downloaded footage, personal data or copyrighted programme. Its only use is exercising real local-file and CORS-URL decoding/VideoTexture playback in the browser smoke test.

Recreate with:

```sh
ffmpeg -y -f lavfi -i testsrc2=size=160x90:rate=4 -t 12 -c:v libvpx -b:v 28k -an tests/fixtures/coach-test-pattern.webm
```

The browser test intercepts `https://media.example.test/clip.webm` locally and serves these bytes. No network service is required.
