WHAT TO ADD OR REPLACE
  assets/models/monster_with_rider.glb   REPLACES the earlier bike GLB (rename if your code expects the old name)
  assets/source/Ducati_monster.3dm       your source file; needed only to rebuild
  src/build_monster.py                   ADD only if you want to rebuild or edit the model
  src/requirements.txt                   Python packages for rebuilding (Python 3.11)
  viewer/index.html                      optional three.js test viewer

RUN THE VIEWER (needs internet for three.js)
  In this folder:  python -m http.server 8000
  Open:            http://localhost:8000/viewer/

REBUILD THE MODEL
  pip install -r src/requirements.txt
  python src/build_monster.py
  (takes several minutes and overwrites the GLB; version 2 overhaul)

MODEL NOTES
  Clips: Ride, Corner_Left, Corner_Right, Controls_Demo
  Forward is +X, Y is up, scale is in metres.
