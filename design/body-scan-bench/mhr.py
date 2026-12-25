"""Forward pass of the MHR body model (Meta, Apache-2.0) in numpy: parameters to skin and joints.

Units are centimetres, y up, z toward the camera. Quaternions are x, y, z, w.
"""
import numpy as np


def multiply(a, b):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0)
    x2, y2, z2, w2 = np.moveaxis(b, -1, 0)
    return np.stack((w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2,
                     w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2), -1)


def turn(q, v):
    axis = q[..., :3]
    c = np.cross(axis, v)
    return v + 2*(q[..., 3:]*c + np.cross(axis, c))


def from_euler(angles):
    roll, pitch, yaw = np.moveaxis(angles, -1, 0)*.5
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    return np.stack((sr*cp*cy - cr*sp*sy, cr*sp*cy + sr*cp*sy, cr*cp*sy - sr*sp*cy, cr*cp*cy + sr*sp*sy), -1)


def matrices(q):
    x, y, z, w = q.T
    return np.stack([np.stack([1 - 2*(y*y + z*z), 2*(x*y - z*w), 2*(x*z + y*w)], -1),
                     np.stack([2*(x*y + z*w), 1 - 2*(x*x + z*z), 2*(y*z - x*w)], -1),
                     np.stack([2*(x*z - y*w), 2*(y*z + x*w), 1 - 2*(x*x + y*y)], -1)], 1)


class MHR:
    def __init__(self, folder):
        rig, skin = np.load(f'{folder}/rig.npz'), np.load(f'{folder}/lod2.npz')
        self.joint = {str(name): i for i, name in enumerate(rig['joint_names'])}
        self.names = list(self.joint)
        self.parent, self.offset = rig['joint_parents'], rig['joint_offsets'].astype(float)
        before = rig['joint_prerotations'].astype(float)
        self.before = before/np.linalg.norm(before, axis=1, keepdims=True)
        self.transform = rig['parameter_transform'].astype(float)
        self.parameter = {str(name): i for i, name in enumerate(rig['parameter_names'])}
        self.unbind = rig['inverse_bind_pose'].astype(float)
        self.base, self.shapes = skin['base_shape'].astype(float), skin['shape_vectors'][:45].astype(np.float32)
        self.faces, self.bones, self.weights = skin['faces'], skin['skin_indices'], skin['skin_weights'].astype(float)

    def _locals(self, parameters, joints):
        p = np.zeros(self.transform.shape[1])
        for name, value in parameters.items(): p[self.parameter[name]] += value
        rows = (np.asarray(joints)[:, None]*7 + np.arange(7)).ravel()
        local = (self.transform[rows] @ p).reshape(-1, 7)
        return local[:, :3] + self.offset[joints], multiply(self.before[joints], from_euler(local[:, 3:6])), 2.0**local[:, 6]

    def state(self, parameters):
        """World position, rotation and scale of every joint."""
        t, q, s = self._locals(parameters, np.arange(len(self.parent)))
        P, Q, S = np.zeros_like(t), np.zeros_like(q), np.zeros(len(t))
        for i, up in enumerate(self.parent):
            if up < 0: P[i], Q[i], S[i] = t[i], q[i], s[i]
            else: P[i], Q[i], S[i] = P[up] + S[up]*turn(Q[up], t[i]), multiply(Q[up], q[i]), S[up]*s[i]
        return P, Q, S

    def chain(self, parameters, joint):
        """World positions on the way from the root to one joint only."""
        path = []
        while joint >= 0: path.append(joint); joint = self.parent[joint]
        path = path[::-1]
        t, q, s = self._locals(parameters, path)
        P, Q, S = t[0], q[0], s[0]
        out = {path[0]: P}
        for k in range(1, len(path)):
            P = P + S*turn(Q, t[k])
            Q, S = multiply(Q, q[k]), S*s[k]
            out[path[k]] = P
        return out

    def rest(self, shape): return self.base + np.tensordot(np.asarray(shape, np.float32), self.shapes, 1)

    def skin(self, state, rest):
        P, Q, S = state
        t = P + S[:, None]*turn(Q, self.unbind[:, :3])
        R = matrices(multiply(Q, self.unbind[:, 3:7]))*(S*self.unbind[:, 7])[:, None, None]
        out = np.zeros_like(rest)
        for k in range(self.bones.shape[1]):
            bone = self.bones[:, k]
            out += self.weights[:, k:k+1]*(np.einsum('nij,nj->ni', R[bone], rest) + t[bone])
        return out


def normals(points, faces):
    across = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    n = np.zeros_like(points)
    for k in range(3):
        for axis in range(3): n[:, axis] += np.bincount(faces[:, k], across[:, axis], len(points))
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
