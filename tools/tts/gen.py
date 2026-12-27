"""สร้างเสียงสังเคราะห์ให้ทุกคำใน content.json ที่ยังไม่มีไฟล์ แล้วเขียนรายการลง syn.js

เตรียมเครื่อง: pip install onnxruntime numpy และมี ffmpeg
โหลดโมเดล: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2
รัน: KOKORO=/path/kokoro-multi-lang-v1_0 python3 tools/tts/gen.py [ไฟล์ JSON รายการคำเพิ่มเติม ...]
"""
import json, os, re, subprocess, sys, unicodedata as U
from pathlib import Path
import numpy as np
import g2p

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tts'
MODEL = Path(os.environ.get('KOKORO', 'kokoro-multi-lang-v1_0'))
SPEED = .72                                # ช้ากว่าพูดปกติ ให้ผู้เรียนตามทัน
MIX = {28: .5, 5: .5}                      # ef_dora ให้ ก ต ป ไม่มีลม, af_kore ให้เสียงท้ายคำชัด
D36 = '0123456789abcdefghijklmnopqrstuvwxyz'


def key(t):
    return re.sub(r'\s+', ' ', U.normalize('NFC', t)).strip()


def name(t):
    """ต้องให้ผลเหมือน name() ใน syn.js"""
    a, b = 0x811c9dc5, 0x9dc5811c
    for c in key(t):
        a = ((a ^ ord(c)) * 0x01000193) & 0xffffffff
        b = ((b ^ ord(c)) * 0x01000193 + 7) & 0xffffffff
    n, r = (a << 8) | (b & 255), ''
    while n:
        n, m = divmod(n, 36)
        r = D36[m] + r
    return r


def texts(o):
    """ทุกค่า ml ในเนื้อหา หรือข้อความในไฟล์ที่เป็นรายการล้วน"""
    if isinstance(o, dict):
        if isinstance(o.get('ml'), str):
            yield o['ml']
        for v in o.values():
            if isinstance(v, (dict, list)):
                yield from texts(v)
    elif isinstance(o, list):
        for v in o:
            if isinstance(v, (dict, list)):
                yield from texts(v)


class Kokoro:
    def __init__(self):
        import onnxruntime as ort
        self.s = ort.InferenceSession(str(MODEL / 'model.onnx'))
        self.tok = {}
        for line in open(MODEL / 'tokens.txt', encoding='utf8'):
            a, b = line.rstrip('\n').rsplit(' ', 1)
            self.tok[a] = int(b)
        self.voice = np.fromfile(MODEL / 'voices.bin', '<f4').reshape(-1, 510, 1, 256)

    def __call__(self, ph):
        ids = [self.tok[c] for c in ph if c in self.tok]
        style = sum(w * self.voice[i][min(len(ids), 509)] for i, w in MIX.items())
        names = [i.name for i in self.s.get_inputs()]
        feed = [np.array([[0] + ids + [0]], 'int64'), style.reshape(1, 256).astype('float32'), np.array([SPEED], 'float32')]
        return self.s.run(None, dict(zip(names, feed)))[0].reshape(-1)


def finish(a):
    """ตัดช่วงเงียบหัวท้าย และปรับความดังให้เท่ากัน"""
    i = np.flatnonzero(np.abs(a) > .012)
    a = a[max(0, i[0] - 700):i[-1] + 2400].copy()
    f = min(1200, len(a))
    a[-f:] *= np.linspace(1, 0, f)
    rms = np.sqrt((a[np.abs(a) > .02] ** 2).mean())
    return a * min(.11 / rms, .94 / np.abs(a).max())


def main():
    want = set()
    for f in [ROOT / 'content.json', *sys.argv[1:]]:
        d = json.load(open(f, encoding='utf8'))
        want |= {key(t) for t in (d if isinstance(d, list) and all(isinstance(x, str) for x in d) else texts(d))}
    OUT.mkdir(exist_ok=True)
    tts = None
    for t in sorted(want):
        p, ph = OUT / f'{name(t)}.mp3', g2p.ipa(t)
        if p.exists() or not ph:
            continue
        tts = tts or Kokoro()
        a = finish(tts(ph + ('' if ph[-1] in '!?' else '.')))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k',
                        '-write_xing', '0', '-map_metadata', '-1', '-id3v2_version', '0', str(p)], input=a.astype('<f4').tobytes(), check=True)
        print(p.name, t, ph, flush=True)
    js = ROOT / 'syn.js'
    ids = ' '.join(sorted(p.stem for p in OUT.glob('*.mp3')))
    js.write_text(re.sub(r"const LIST = '.*?';", f"const LIST = '{ids}';", js.read_text(encoding='utf8')), encoding='utf8')


if __name__ == '__main__':
    main()
