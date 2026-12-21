"""Arrival marquee and street lighting for the existing Midtown set."""

from math import cos, pi, sin


def add_midtown(g):
    # These additions sit on the existing facade, clear of the player routes.
    box, join, mats = g['box'], g['combined_boxes'], g['MATS']
    def line(name, parts, material):
        join(name, parts, mats[material])

    box("CANOPY_FASCIA", (0,4,-11.9), (7.45,1.08,.23), mats["brick_navy"], .065)
    line("CANOPY_DUAL_REVEAL",
         [((0,y,-11.755),(7.38,.055,.1)) for y in (3.55,4.43)] +
         [((x,3.5,-12.81),(.06,.09,2)) for x in (-3.68,3.68)] +
         [((x,3.20,-12.75),(.036,.04,1.8)) for x in (-3.1,-2.35,-1.6,-.85,0,.85,1.6,2.35,3.1)],
         "neon_gold")
    line("CANOPY_PEARLS",
         [((i*.23,y,-11.747),(.05,.05,.045)) for i in range(-15,16) for y in (3.68,4.31)],
         "neon_gold")
    line("ARRIVAL_PATH",
         [((x,.169,-10.7),(.036,.013,3.16)) for x in (-1.26,1.26)] +
         [((x,1.41,-13.54),(.04,1.04,.065)) for x in (-.27,.27)],
         "brass")
    box("ARRIVAL_CARPET", (0,.164,-10.7), (2.64,.02,3.22), mats["paint_burgundy"])
    line("MARQUEE_WINGS",
         [((side*(4.54+.35*i),3.9,-13.36),(.13,4.9-.81*i,.08))
          for i in range(5) for side in (-1,1)], "neon_gold")
    line("MARQUEE_BAFFLES",
         [((side*5.23,3.65,-13.51),(2.05,5.4,.16)) for side in (-1,1)], "brick_navy")
    line("AVENUE_BORDERS",
         [((side*x,y,-13.12),(.08,h,.11)) for side in (-1,1)
          for x,y,h in ((7.25,10.8,18.5),(7.5,11.8,19.5),(7.77,12.8,20.5))] +
         [((0,y,-13.77),(13.65,.07,.11)) for y in (14.6,22.4)], "neon_rose")
    line("AVENUE_GOLD",
         [((side*x,10.1,-13.05),(.05,10.2,.095)) for x in (6.62,6.84) for side in (-1,1)] +
         [((0,y,-13.81),(12.51,.044,.093)) for y in (15,22)], "neon_gold")
    line("EAST_WEST_FASCIA",
         [((x,y,-13.5),(7.11,.065,.1)) for x,y in ((12.9,10.55),(12.9,15.45),(-12.9,10.8),(-12.9,16.2))],
         "neon_blue")
    # Recessed heart marquee with 3D brass and rose light channels.
    box("HEART_BACKPLATE", (0,8.47,-13.75), (5.62,6.0,.23), mats["brick_navy"], .1)
    line("HEART_GOLD_EDGE",
         [((0,y,-13.56),(5.46,.055,.07)) for y in (5.56,11.38)] +
         [((x,8.47,-13.56),(.055,5.86,.07)) for x in (-2.73,2.73)] +
         [((side*(2.96+w/2),y,-13.55),(w,.052,.04)) for side in (-1,1)
          for y,w in ((8.63,2.63),(8.4,2.25),(8.17,1.79))], "neon_gold")
    for ring, scale in enumerate((.127,.106)):
        for i in range(64):
            def xy(t):
                return (scale*16*sin(t)**3, 8.74+scale*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)))
            x1,y1 = xy(i*pi/32)
            x2,y2 = xy((i+1)*pi/32)
            segment = box(f"RIBBON_{ring}_{i}", ((x1+x2)/2,(y1+y2)/2,-13.43),
                          (((x2-x1)**2+(y2-y1)**2)**.5+.028,.078,.05),
                          mats["neon_rose" if not ring else "neon_gold"])
            segment.rotation_euler[1] = g["math"].atan2(y2-y1,x2-x1)
