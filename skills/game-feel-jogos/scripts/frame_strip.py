"""Extract a labeled contact sheet from existing video by zero-based frame index."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
from PIL import Image, ImageOps, ImageDraw

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--video', type=Path, required=True)
    p.add_argument('--frames', required=True, help='Comma-separated, zero-based frame indices')
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    try:
        frames = sorted(set(int(x) for x in a.frames.split(',')))
    except ValueError:
        p.error('frames must be integers')
    if not 1 <= len(frames) <= 16 or frames[0] < 0:
        p.error('choose 1–16 non-negative indices')
    if not a.video.is_file() or a.out.exists() or a.out.suffix.lower() not in {'.png','.jpg','.jpeg'}:
        p.error('input must exist and output must be a new PNG/JPG')
    probe = json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=avg_frame_rate,r_frame_rate,nb_frames','-of','json',str(a.video)]))
    stream = probe['streams'][0]
    print('Video metadata:', stream)
    print('Labels are decoded frame indices, not simulation ticks; timestamps may be variable.')
    with tempfile.TemporaryDirectory() as tmp:
        filter_expr = 'select=' + '+'.join('eq(n\\,' + str(n) + ')' for n in frames)
        subprocess.run(['ffmpeg','-v','error','-i',str(a.video),'-map','0:v:0','-an','-vf',filter_expr,'-fps_mode','vfr','-frames:v',str(len(frames)),str(Path(tmp)/'%03d.png')],check=True)
        paths = sorted(Path(tmp).glob('*.png'))
        if len(paths) != len(frames):
            raise SystemExit(f'Only {len(paths)} of {len(frames)} requested frames exist; output not created')
        w,h=640,360
        cols=min(2,len(frames))
        rows=(len(frames)+cols-1)//cols
        board=Image.new('RGB',(cols*w,rows*(h+28)),(12,16,23))
        draw=ImageDraw.Draw(board)
        for i,(f,idx) in enumerate(zip(paths,frames)):
            with Image.open(f) as im:
                im=ImageOps.contain(im.convert('RGB'),(w,h))
                x=(i%cols)*w; y=(i//cols)*(h+28)
                board.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2))
                draw.text((x+12,y+h+6),f'Frame {idx} (0-based) | {a.video.name}',fill='white')
        a.out.parent.mkdir(parents=True,exist_ok=True)
        board.save(a.out)
    print('Saved:',a.out)

if __name__=='__main__':
    main()
