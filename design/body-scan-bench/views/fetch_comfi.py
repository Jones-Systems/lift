"""Fetch only the named files out of a COMFI archive. usage: fetch_comfi.py <archive> '<regex>' <out>"""
import sys,re,io,zipfile
from pathlib import Path
B = str(__import__('pathlib').Path(__file__).resolve().parents[1])
sys.path.insert(0,B)
from fetch import members
out=Path(sys.argv[3]); out.mkdir(parents=True,exist_ok=True)
members(sys.argv[1],sys.argv[2],out)
