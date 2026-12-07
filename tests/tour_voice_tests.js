'use strict';
// Tour narration assets: the original generated guide clips must exist for
// every southern landmark id, be real MPEG frames (not empty stubs), and the
// client must wire the plan + local audio route (no remote URLs).
const assert = require('node:assert/strict');
const fs = require('node:fs');

const plan = JSON.parse(fs.readFileSync('data/sources/southern_landmarks.json'));
const ids = plan.landmarks.map(l => l.id).sort();
assert.ok(ids.includes('wilson') && ids.includes('national-park') && ids.includes('ngong'),
  'plan carries the tour landmarks');

const clips = ['welcome', ...ids];
for (const id of clips) {
  const path = `data/audio/tour/${id}.mp3`;
  const buf = fs.readFileSync(path);
  assert.ok(buf.length > 8000, path + ' must carry real speech, not a stub');
  // MPEG audio: ID3 header or a frame sync 0xFFEx.
  const id3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
  const frame = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  assert.ok(id3 || frame, path + ' must be MPEG audio');
}

const client = fs.readFileSync('tools/web_preview3d.html', 'utf8');
assert.ok(client.includes('/audio/tour/'), 'client plays the local tour clips');
assert.ok(client.includes('/tour.json'), 'client loads the source landmark plan');
assert.ok(client.includes('tourBtn'), 'client exposes the tour toggle');
assert.ok(!/https?:\/\/[^"']*\.mp3/.test(client), 'no remote audio downloads');

const server = fs.readFileSync('tools/web_preview.cpp', 'utf8');
assert.ok(server.includes('/audio/tour/'), 'server serves the tour clips');
assert.ok(server.includes('data/sources/southern_landmarks.json'),
  'server serves the SHA-verified plan as /tour.json');

console.log('PASS: tour clips for every landmark id are real MPEG audio, client wires the local plan + audio route with a toggle, server serves both');
