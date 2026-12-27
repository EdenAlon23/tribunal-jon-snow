# The art

Every picture on the site is made here, from these scripts. Nothing is taken from the series, from a stock library or from an image model.

| Script | Makes |
|---|---|
| `hall.py` | A stone pier with a torch, lit by the fire from three places (`a`, `b`, `c`). The site fades between them, so the shadows on the wall move |
| `flame.py` | The fire: a small fluid simulation, 48 frames that loop |
| `hammer.py` | A judge's hammer of oak and iron, 20 frames of one blow |
| `court.py` | The courtroom: three seats, three windows, moonlight |
| `gate.py` | The outer gate where the tour begins: oak, iron, two torches |
| `edges.py` | The uneven edge of the vellum and the stroke of a pen, as SVG |
| `pack.py` | Colour, compression, the vellum tile, and the files in `frontend/src/art/` |

They need Python 3.13 with `bpy` (Blender as a package), `numpy`, `scipy` and `pillow`. That is a drawing tool on the machine of whoever changes a picture. Neither the site, the tests nor the build needs it.

```
python hall.py a 1.25 160 && python hall.py b 1.25 160 && python hall.py c 1.25 160
python flame.py && python hammer.py 'range(1,21)' 72 && python court.py 1 140
python gate.py 1 100 $PWD/gate.png && python edges.py ../frontend/src/art
python pack.py . ../frontend/src/art
```
