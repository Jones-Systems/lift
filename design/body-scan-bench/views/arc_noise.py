"""How much independent knee-point noise (as % of itself) reaches the hip height, by arc of leg lift, full-known-scale planar circle fit."""
import numpy as np
print('arc from -lo to hi | amp for N=1 per frame: free centre | horizontal hip known to s cm (prior) 1cm noise, 30 frames, sd of hip height cm with horizontal prior inf,2,1')
for lo,hi in((0,45),(0,60),(0,75),(0,90),(0,110),(-20,45),(-20,75),(-20,90),(-20,110),(-30,30)):
    f=np.radians(np.linspace(lo,hi,2001)); A=np.c_[np.ones_like(f),np.sin(f),np.cos(f)]
    I=A.T@A/len(f); out=[]
    for s in(np.inf,2,1):
        J=30*I.copy(); J[1,1]+=1/s**2; out.append(np.linalg.inv(J)[2,2]**.5)
    print((lo,hi),'amp %.1f'%np.linalg.inv(I)[2,2]**.5,'| sd',np.round(out,2))
