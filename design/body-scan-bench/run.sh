#!/bin/zsh
# See README.md for the original and follow-up experiments. With --real, also score public recordings.
# usage: ./run.sh <work folder> [--real] [set ...]     Needs macOS, Xcode, Node 24 or newer, and Python 3 with numpy; --real also needs ffmpeg.
set -e
here=${0:A:h}; work=${1:?give a work folder outside the repository}; shift; mkdir -p $work; work=${work:A}
real=; if [[ $1 == --real ]]; then real=--real; shift; fi
sets=($@); (( $#sets )) || sets=(dev dev-more dev-rounds dev-days dev-wall held held-rounds held-days held-wall)
if (( ${sets[(I)fresh-rounds]} && $#sets != 1 )); then echo 'Run fresh-rounds on its own.' >&2; exit 1; fi
workers=4
# Keep the follow-up's participant order fixed for the paired bootstrap.
if [[ $sets[1] == fresh-rounds ]]; then workers=2; fi
cd $here
python3 fetch.py $work $real
xcrun swiftc -O vision.swift -o $work/vision
git show 8fd5de2c:apps/form/src/body/scan/bodyScan.ts > $work/original.ts
# The same arithmetic with checks as loose as the new ones, because the original refuses nearly every scan.
sed -E 's/(minScore|maxDisagreement|minBodySpan|maxHipOffset|edgeMargin): [0-9.]+/\1: LOOSE_\1/; s/LOOSE_minScore/0.40/; s/LOOSE_maxDisagreement/9/; s/LOOSE_minBodySpan/0.30/; s/LOOSE_maxHipOffset/0.20/; s/LOOSE_edgeMargin/0.01/' \
  $work/original.ts > $work/original-loose.ts

read_photos() { # share the photos of one folder between a few processes
  local folder=$1 ids=() i; mkdir -p $folder/share
  cat $folder/jobs-<->.jsonl | awk -v f=$folder/share/ -v n=$workers '{ print > (f (NR % n) ".jsonl") }'
  for i in {0..$((workers - 1))}; do $work/vision $folder/share/$i.jsonl $folder/seen-$i.jsonl 2>/dev/null & ids+=$!; done
  for i in $ids; do wait $i; done; rm -r $folder/share
}
for name in $sets; do
  folder=$work/$name
  if [[ ! -e $folder/done ]]; then
    ids=(); for part in {0..$((workers - 1))}; do OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 python3 scans.py $work $name $part $workers & ids+=$!; done
    for id in $ids; do wait $id; done
    read_photos $folder
    if [[ $name == fresh-rounds ]]; then python3 surface.py $folder; fi
    find $folder -name '*.mesh' -delete; touch $folder/done
  fi
done
if [[ -n $real ]]; then
  [[ -e $work/real/done ]] || { python3 real.py frames $work; read_photos $work/real; touch $work/real/done; }
fi
if [[ $sets[1] != fresh-rounds ]]; then python3 score.py $work $sets; fi
[[ -z $real ]] || python3 real.py score $work
if [[ $sets[1] == fresh-rounds ]]; then python3 followup.py $work $real; fi
