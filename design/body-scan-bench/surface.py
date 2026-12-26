"""Approximate the native 3x3 depth sample at each detected landmark on a drawn person.

Only the clothed mesh is projected. Rays that miss the body have no reading. This models neither
background returns nor the noise, holes and motion of a particular phone. See followup.py for noise tests.
"""
import json, pathlib, sys
import numpy as np
from score import rows

PARTS = ('nose', 'leftAnkle', 'rightAnkle', 'leftWrist', 'rightWrist')


def sample(x, y, triangles):
    """Frontmost positive depth at each pixel, from barycentric interpolation of inverse depth."""
    (ax, bx, cx), (ay, by, cy), inverse = triangles
    determinant = (by - cy)*(ax - cx) + (cx - bx)*(ay - cy)
    inv = np.divide(1, determinant, out=np.zeros_like(determinant), where=determinant != 0)
    depths = []
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            vx, vy = x + i - cx, y + j - cy
            u = ((by - cy)*vx + (cx - bx)*vy)*inv
            v = ((cy - ay)*vx + (ax - cx)*vy)*inv
            hit = (u >= 0) & (v >= 0) & (u + v <= 1) & (determinant != 0)
            if hit.any():
                z = inverse[0]*u + inverse[1]*v + inverse[2]*(1 - u - v)
                depths.append(1/z[hit].max())
    return float(sorted(depths)[len(depths)//2]) if len(depths) >= 5 else None


def surface(job, found, faces):
    camera = job['camera']
    pose = np.array(camera['pose']).reshape(4, 4).T
    vertices = np.fromfile(job['mesh'], dtype='<f4').reshape(3, -1, 3)[0]
    x, y, z = ((vertices - pose[:3, 3]) @ pose[:3, :3]).T
    step = camera['h']/256  # assume a 192 x 256 depth map registered to the portrait photo
    px = (camera['w']/2 - x*camera['f']/z)/step
    py = (camera['h']/2 + y*camera['f']/z)/step
    triangles = np.array([px[faces], py[faces], -1/z[faces]]).transpose(0, 2, 1)
    left, top = triangles[:2].min(axis=1)
    right, bottom = triangles[:2].max(axis=1)
    x0, y0, width, height = found['box']
    measured = {}
    for part in PARTS:
        if part not in found.get('joints', {}): continue
        u, v, _ = found['joints'][part]
        col, row = int((x0 + width*u)/step) + .5, int((y0 + height*v)/step) + .5
        near = (left <= col + 1) & (right >= col - 1) & (top <= row + 1) & (bottom >= row - 1)
        value = sample(col, row, triangles[:, :, near])
        if value is not None: measured[part] = value
    return measured


def main(folder):
    seen = {row['id']: row for row in rows(folder, 'seen-')}
    faces = np.fromfile(folder/'faces.bin', dtype='<u4').reshape(-1, 3)
    result = {}
    for job in rows(folder, 'jobs-'):
        row = seen[job['id']]
        result[job['id']] = surface(job, row.get('crop') or row['whole'], faces)
    (folder/'surface.json').write_text(json.dumps(result))


if __name__ == '__main__': main(pathlib.Path(sys.argv[1]))
