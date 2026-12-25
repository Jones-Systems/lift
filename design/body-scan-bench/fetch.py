"""Download the public data the bench needs into <work>/data and check it. Nothing here is ever committed.

usage: python3 fetch.py <work> [--real]
"""
import hashlib, io, pathlib, re, sys, urllib.request, zipfile

MHR = 'https://github.com/facebookresearch/MHR/releases/download/v1.2.2/'
ANSUR = 'https://tools.openlab.psu.edu/publicData/'
FILES = [  # address, local name, sha256
    (MHR + 'mhr-assets-v1-common.zip', 'mhr-common.zip', 'e8fa874ccdaa12a87ee830d5aac84581c68bde6dceb919836d75c39671c05724'),
    (MHR + 'mhr-assets-v1-lod2.zip', 'mhr-lod2.zip', '2a5558857474709532884a5915dafef7f3bbc5eb6931e6b7bd82c50ee1ececc9'),
    (ANSUR + 'ANSUR_II_MALE_Public.csv', 'ansur-male.csv', '0547aea0170e5293de519389981135e75803f02e6d40c77ace740decc0caac64'),
    (ANSUR + 'ANSUR_II_FEMALE_Public.csv', 'ansur-female.csv', 'ed7e800aa97a4d42f8286b988be2fe1883a2e789588169db959864b707d1757a'),
]
COMFI = 'https://zenodo.org/api/records/18163808/files/%s.zip/content'
AGENT = {'User-Agent': 'body-scan-bench'}


def get(url, headers=None):
    return urllib.request.urlopen(urllib.request.Request(url, headers={**AGENT, **(headers or {})}), timeout=180)


class Remote(io.RawIOBase):
    """A file on a web server, read in pieces, so that a few members of a very large zip can be taken."""

    def __init__(self, url):
        first = get(url, {'Range': 'bytes=0-0'})
        self.url, self.size, self.at = first.geturl(), int(first.headers['Content-Range'].split('/')[1]), 0

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def readinto(self, buffer):
        count = min(len(buffer), self.size - self.at)
        if count <= 0: return 0
        data = get(self.url, {'Range': f'bytes={self.at}-{self.at + count - 1}'}).read()
        buffer[:len(data)] = data
        self.at += len(data)
        return len(data)


def members(archive, wanted, folder):
    """Take the members of one COMFI zip whose names match, under flat names."""
    remote = zipfile.ZipFile(io.BufferedReader(Remote(COMFI % archive), 1 << 20))
    for item in remote.infolist():
        target = folder / item.filename.replace('/', '__').replace('..', '_')
        if item.is_dir() or not re.search(wanted, item.filename): continue
        if not target.exists() or target.stat().st_size != item.file_size: target.write_bytes(remote.read(item))


def main(work, real):
    data = pathlib.Path(work) / 'data'
    data.mkdir(parents=True, exist_ok=True)
    for url, name, digest in FILES:
        target = data / name
        if not target.exists(): target.write_bytes(get(url).read())
        if hashlib.sha256(target.read_bytes()).hexdigest() != digest: sys.exit(f'{target} is not the file this bench was built on')
    for name in ('common', 'lod2'):
        with zipfile.ZipFile(data / f'mhr-{name}.zip') as archive:
            for item in archive.infolist():
                target = data / pathlib.PurePosixPath(item.filename).name
                if target.suffix == '.npz' and not target.exists(): target.write_bytes(archive.read(item))
    if real:  # about 1.1 GB of video, of which real.py keeps a few hundred still frames
        folder = data / 'comfi'
        folder.mkdir(exist_ok=True)
        members('metadata', r'\d{4}\.yaml$', folder)
        members('cam_params', r'intrinsics/camera_[02]_|cam_to_world/camera_[02]/camera_[02]_extrinsics', folder)
        members('mocap', r'aligned/.*/(Static|Upper)/joint_center', folder)
        for part in range(1, 7): members(f'videos{part}', r'/(Static|Upper)/camera_[02]\.mp4$', folder)


if __name__ == '__main__': main(sys.argv[1], '--real' in sys.argv)
