#!/usr/bin/env python3
"""Build data/course.json from data/course_centreline.csv (OpenStreetMap-derived, ODbL).
Landmark coordinates and mile points: Wikipedia, 'List of named corners of the Snaefell Mountain Course' (CC BY-SA).
Heights: a few published spot heights; every other anchor is an ESTIMATE (marked 0 in the output)."""
import csv, json, math, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
rows = list(csv.DictReader(open(root / 'data/course_centreline.csv')))
LAT0, LON0 = 54.24, -4.49
MX = 111320 * math.cos(math.radians(LAT0)); MZ = 111230
xz = lambda la, lo: ((lo - LON0) * MX, -(la - LAT0) * MZ)
pts = [xz(float(r['lat']), float(r['lon'])) for r in rows]
if math.dist(pts[0], pts[-1]) < 5: pts.pop()
cum = [0.0]
for a, b in zip(pts, pts[1:] + pts[:1]): cum.append(cum[-1] + math.dist(a, b))
TOTAL = cum[-1]; OFFICIAL = 60718.0
# name, mile, lat, lon, metres above sea, published?(1) , kind
L = [
('TT Grandstand',0,54.16778,-4.47806,85,1),("St Ninian's Crossroads",.29,54.16500,-4.48361,88,0),('Bray Hill',.64,54.16167,-4.48972,60,0),
('Quarterbridge Road',.79,54.16083,-4.49167,48,0),('Quarterbridge',1.26,54.15583,-4.50167,22,0),('Braddan Bridge',1.70,54.16139,-4.50556,28,0),
('Snugborough',2.4,54.16694,-4.51639,38,0),('Union Mills',2.7,54.16861,-4.52222,45,0),('Ballahutchin Hill',3.2,54.17083,-4.52889,62,0),
('Ballagarey',3.75,54.17389,-4.54944,72,0),('Glen Vine',3.9,54.17778,-4.55556,76,0),('Crosby',4.81,54.18361,-4.56528,84,0),('Crosby Jump',5.0,54.18722,-4.57389,88,0),
('The Highlander',5.1,54.19028,-4.58139,82,0),('Greeba Castle',5.8,54.19306,-4.58889,74,0),('Greeba Bridge',6.3,54.19667,-4.60528,66,0),
('Ballacraine',7.65,54.20278,-4.62611,58,0),("Doran's Bend",8.44,54.21194,-4.63111,66,0),('Laurel Bank',8.75,54.21750,-4.63250,62,0),('Black Dub',9.05,54.22111,-4.62556,66,0),
('Glen Helen',9.6,54.22583,-4.61722,78,0),("Sarah's Cottage",9.93,54.22778,-4.62000,100,0),("Creg Willey's",10.0,54.22972,-4.61889,110,0),('Lambfell',10.23,54.23028,-4.61861,130,0),
('Cronk-y-Voddy',10.75,54.23806,-4.61028,165,0),("Molyneux's",11.03,54.24139,-4.60639,170,0),('11th Milestone',11.49,54.24528,-4.59667,160,0),("Handley's Corner",11.9,None,None,150,0),
("McGuinness's",12.45,54.25417,-4.58500,135,0),('Barregarrow',12.75,None,None,115,0),('Kirk Michael',14.1,54.28360,-4.58600,35,0),('Rhencullen',14.9,54.29194,-4.57667,42,0),
("Birkin's Bend",15.26,54.29278,-4.57806,40,0),('Bishopscourt',15.7,None,None,30,0),('Alpine',16.0,None,None,25,0),('Ballaugh Bridge',17.2,54.30944,-4.54111,18,0),('Ballacrye',17.84,54.31111,-4.52667,22,0),
('Quarry Bends',18.46,54.31556,-4.51333,26,0),("Caley's",19.0,54.31833,-4.49667,20,0),('Sulby Straight',19.16,54.31900,-4.49000,18,0),('Sulby Bridge',20.13,None,None,16,0),
('Ginger Hall',20.30,54.32100,-4.47100,20,0),('Kerrowmoar',20.62,54.32083,-4.46250,28,0),('Glen Tramman',21.5,54.31808,-4.43272,30,0),('Churchtown',22.7,54.31889,-4.42361,26,0),
('School House Corner',23.5,54.32056,-4.39361,12,0),('Parliament Square',23.8,54.32222,-4.38667,4,0),('May Hill',23.9,None,None,7.3,1),('Stella Maris',24.0,54.31472,-4.38333,45,0),
('Ramsey Hairpin',24.54,54.31361,-4.38361,80,0),('Waterworks',25.0,54.31306,-4.37639,116,1),('Tower Bends',25.2,54.30806,-4.38111,122,1),('Gooseneck',25.96,54.30472,-4.38083,175,0),
('26th Milestone',26.15,54.30111,-4.39361,195,0),("Guthrie's Memorial",27.0,54.29389,-4.40917,265,0),('Mountain Mile',27.6,None,None,300,0),('Mountain Box',28.5,None,None,335,0),
('Black Hut',29.2,None,None,360,0),('Verandah',29.8,54.26261,-4.44925,396,1),('Bungalow',30.93,54.25111,-4.46306,405,0),("Hailwood's Height",31.56,54.24333,-4.47000,422,1),
('Brandywell',31.65,54.24283,-4.46950,420,0),('32nd Milestone',32.07,54.23550,-4.47431,402,0),('Windy Corner',32.53,54.23068,-4.47008,385,0),('Keppel Gate',33.79,54.21389,-4.47972,305,0),
("Kate's Cottage",34.0,54.21111,-4.47722,280,0),('Creg-ny-Baa',34.52,54.20667,-4.46861,200,0),('Brandish Corner',35.41,54.19556,-4.47778,150,0),('Hillberry',36.0,54.18778,-4.47556,100,0),
('Cronk-ny-Mona',36.32,54.18333,-4.47583,108,0),('Signpost Corner',36.67,54.17972,-4.47028,100,0),('Bedstead Corner',36.90,54.17722,-4.47139,92,0),('The Nook',37.08,54.17444,-4.46861,82,0),
("Governor's Bridge",37.30,54.17194,-4.46833,68,0),('Glencrutchery Road',37.5,54.17056,-4.47111,84,1)]
marks, report = [], []
for name, mile, la, lo, h, pub in L:
    expect = mile / 37.73 * TOTAL; s = expect; off = None
    if la is not None and mile:
        x, z = xz(la, lo)
        # nearest centreline point within 1.2 km of the published mile point
        cand = []
        for i in range(len(pts)):
            if abs(cum[i] - expect) > 1200: continue
            a, b = pts[i], pts[(i + 1) % len(pts)]
            vx, vz = b[0] - a[0], b[1] - a[1]; q = vx * vx + vz * vz or 1
            u = max(0, min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / q))
            cand.append((math.hypot(a[0] + vx * u - x, a[1] + vz * u - z), cum[i] + math.sqrt(q) * u))
        d, sp = min(cand); off = d
        if d < 250: s = sp
    report.append((name, round(expect), round(s), None if off is None else round(off)))
    marks.append({'name': name, 's': round(0 if not mile else s), 'h': h, 'published': pub})
marks.sort(key=lambda m: m['s'])
out = {'length': round(TOTAL, 1), 'official': OFFICIAL, 'origin': [LAT0, LON0],
       'points': [[round(x, 1), round(z, 1)] for x, z in pts], 'marks': marks}
(root / 'data/course.json').write_text(json.dumps(out, separators=(',', ':')))
print('points', len(pts), 'length', round(TOTAL), 'official', OFFICIAL)
for r in report: print('%-22s mile-> %6d  matched %6d  off %s' % r)
