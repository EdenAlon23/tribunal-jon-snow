# periodic uneven contours for the edge of the vellum and the stroke of a pen
import math, random
r = random.Random(7); out = __import__('sys').argv[1] + '/'
def contour(n, waves):
    ph = [(k, a, r.random()*6.283) for k, a in waves]
    v = [sum(a*math.sin(6.283*k*i/n+p) for k, a, p in ph) for i in range(n)]
    v = [x + r.uniform(-.35, .35) for x in v]; lo = min(v); hi = max(v)
    return [(x-lo)/(hi-lo) for x in v]
W = [(1, 1), (3, 1), (5, .8), (11, .5), (23, .35), (37, .25)]
L = 960; n = 160; c = contour(n, W); c.append(c[0])
pts = ' '.join(f'{1.5+7*v:.1f} {i*L/n:.0f}' for i, v in enumerate(c))
grad = '<stop stop-color="#5b4122"/><stop offset=".28" stop-color="#8b7049"/><stop offset="1" stop-color="#a99376"/>'
open(out+'edge-side.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="{L}"><linearGradient id="g">{grad}</linearGradient><path fill="url(#g)" d="M16 0L{pts}L16 {L}z"/></svg>\n')
c = contour(n, W); c.append(c[0]); L = 1200
pts = ' '.join(f'{i*L/n:.1f} {1+5*v:.1f}' for i, v in enumerate(c))
open(out+'edge-top.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{L}" height="12"><linearGradient id="g" x2="0" y2="1">{grad}</linearGradient><path fill="url(#g)" d="M0 12L{pts}L{L} 12z"/></svg>\n')
n = 60; a = contour(n, W); b = contour(n, W)
def thin(i): return min(1, i/2.5, (n-1-i)/6)
top = [f'{i*1000/(n-1):.0f} {3-(.7+1.1*a[i])*thin(i):.2f}' for i in range(n)]
bot = [f'{i*1000/(n-1):.0f} {3+(.7+1.1*b[i])*thin(i):.2f}' for i in reversed(range(n))]
open(out+'pen.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 6" preserveAspectRatio="none"><path fill="#2b1c10" d="M{" ".join(top+bot)}z"/></svg>\n')
