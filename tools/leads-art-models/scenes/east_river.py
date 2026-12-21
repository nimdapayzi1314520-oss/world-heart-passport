"""Distant steel, stone and suspended lights across the water."""
from math import hypot, sin


def add_bridge(strip):
    steel, trim, stone = "25263f", "d09576", "4b364a"
    def stroke(x1,y1,x2,y2,w,z,colour=steel):
        d = hypot(x2-x1,y2-y1)
        dx,dy = (y1-y2)*w*.5/d,(x2-x1)*w*.5/d
        strip([(x1+dx,y1+dy,z),(x2+dx,y2+dy,z),(x2-dx,y2-dy,z),(x1-dx,y1-dy,z)],
              [colour]*4)

    for x in (-25,-6):
        for z in (-25,-23.65):
            for side in (-1,1):
                foot, top = x+side*.71, x+side*.48
                stroke(foot,-.5,top,6.34,.38,z,stone)
                stroke(foot+.18,-.5,top+.18,6.34,.035,z+.01,trim)
                stroke(foot,.25,foot,1.14,.68,z+.02)
                stroke(top-.25,6.35,top+.25,6.35,.25,z+.02)
                stroke(top,5.2,x,5.89,.23,z+.03)
            stroke(x-.76,5.99,x+.76,5.99,.35,z+.04)
            stroke(x-.80,6.18,x+.80,6.18,.053,z+.05,trim)
            stroke(x-.68,1.8,x+.68,1.8,.25,z+.055)
    stroke(-62,1.69,6,1.69,.29,-24.7)
    stroke(-62,1.91,6,1.91,.05,-24.6,trim)
    for i in range(73):
        x=-46+i*.705
        stroke(x,1.77,x,2.2,.036,-24.1)
        stroke(x,2.2,x+.053,2.2,.067,-24.08,"ffc875")
    for start,end,y1,y2,sag in [(-46,-25,2.25,6.4,1.25),(-25,-6,6.4,6.4,3.83),(-6,6,6.4,1.87,1.1)]:
        def point(i):
            t=i/40
            return start+(end-start)*t, y1+(y2-y1)*t-4*sag*t*(1-t)
        for i in range(40):
            x,y = point(i)
            xx,yy = point(i+1)
            stroke(x,y,xx,yy,.071,-23.59)
            stroke(x,y+.083,xx,yy+.083,.022,-23.55,trim)
            if i%2==0:
                stroke(x,y,x,1.81,.026,-24.0)
    # Small paired silhouettes against the clouds, independent of the water.
    for i,(x,y) in enumerate(((-4,9),(-1,9.6),(1,9.32),(5,10.05),(3,9.45))):
        for side in (-1,1):
            strip([(x,y,-27),(x+.34*side,y+.24,-27),
                   (x+.72*side,y+.19+.09*sin(i),-27),(x+.31*side,y+.15,-27)],
                  ["4b364a"]*4)
