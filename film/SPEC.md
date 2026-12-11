# Balamitra — "Giving Care a Voice" (60 s finale film)

GOAL:    The audience feels the weight Anganwadi workers carry, then sees scattered paperwork become one system around a single voice.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps, MP4 H.264. Silent by request (no music).
TIME:    60 s x 30 = 1800 frames.
LOOK:    Reality: the team's own field footage, letterboxed 2.27:1. Muted grade in scenes 1-3, warm grade in scene 6; grades baked with ffmpeg into assets/clips.
         Technology: a Three.js studio. Ground #0d1115, a warm key light upper left, a cool rim light, fog from 16 to 40, a floor with soft shadows.
         Ink: cream #FBF9F4. Accent: Balamitra gold #F0B31C on one word per line. Voice green #39FF88 only while the waveform listens.
         Type: Inter 700 for lines (52-64 px), Inter 900 for claims (80-104 px).
OBJECTS: Register pages: ruled cream paper, a red margin, blue handwriting, drawn in code with a seeded generator.
         Modules: 1.6 x 2.0 slate tiles with gold edges, a line icon and a label (Child development, Nutrition, Maternal care, Attendance, Health records, Reports, Growth monitoring).
         Voice: 35 instanced bars plus a green point light that lights the modules.
MOTION:  Lines enter with a 0.7 s left-to-right wipe, hold still, and exit in 0.25 s. Claims cut on word by word.
         Camera: easeInOutCubic between keyframes.
SHOTS:   0-9      s1      field footage push-in, then a triptych (worker, register, children)
         9-19     s2      foundation cuts (rations, worker, community), then the work splits into tiles and 14 code-drawn register pages pile over them
         19-27    s3      register, then the worker with children, then THE PEOPLE WHO CARE DESERVE BETTER TOOLS while pages rise
         27-47    sys     3D (compositions/sys.html): pages rise and flip into 7 modules; the waveform wakes and threads reach each module; the gold mark reveal; modules gather into one ring; pulses travel from the voice to every module; the camera dives into the voice
         47-56    s6      warm footage: impact lines
         56-60    endcard cream; a spoken line collapses into the black mark; BALAMITRA / Giving Care a Voice. / Scaler × Wispr Flow Hackathon
BANNED:  invented statistics; deployment claims; fake app screens; workers shown as incapable; glow and particles as decoration; titles that drift after landing.
QA:      2, 6, 17.5, 25.8, 31, 35.5, 39, 44, 50, 59.5
