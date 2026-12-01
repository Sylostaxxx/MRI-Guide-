"""Convert selected TotalSegmentator MRI v1.0.0 NIfTI series into offline packs.
Install Nibabel, NumPy and Pillow. Pass a folder of source case files and meta.csv.
Original intensity values, native geometry and every acquired slice are retained.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path

import nibabel as nib
import numpy as np
from PIL import Image

# The source identifiers match meta.csv. Partial coverage is tracked separately.
CASES = {
    'leg':('s0057','Lower Leg MRI'), 'shoulder':('s0058','Shoulder MRI'),
    'breast':('s0066','Breast MRI'), 'wrist':('s0069','Wrist MRI'),
    'arm':('s0072','Distal Upper Arm MRI'), 'elbow':('s0076','Elbow MRI'),
    'hand':('s0078','Hand and Fingers MRI'), 'thigh':('s0085','Thigh MRI'),
    'thoracic':('s0088','Thoracic Spine MRI'), 'ankle':('s0091','Ankle MRI'),
    'sacrum':('s0137','Sacrum and SI MRI'), 'forearm':('s0140','Forearm MRI'),
    'chest':('s0202','Chest MRI'), 'hip':('s0217','Hip and Pelvis MRI'),
    'abdomen':('s0219','Abdominal MRI'),
}
SOURCE = 'https://doi.org/10.5281/zenodo.11367005'


def file_hash(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file,'sha256').hexdigest()


def main(folder, meta):
    rows = {}
    with meta.open(encoding='utf-8-sig') as file:
        rows = {row['image_id']:row for row in csv.DictReader(file,delimiter=';')}
    packs = {}
    for region,(case,title) in CASES.items():
        source = folder/(case+'.nii.gz')
        row = rows[case]
        assert row['source']=='usb' and row['study_type'].strip().startswith('mri ')
        original = nib.as_closest_canonical(nib.load(source))
        values = np.asarray(original.dataobj)
        assert values.ndim==3 and values.size<=35000000 and min(values.shape)>=15 and np.isfinite(values).all()
        affine=original.affine
        assert nib.aff2axcodes(affine)==('R','A','S')
        spacing=nib.affines.voxel_sizes(affine)
        axis=int(np.argmax(spacing))
        plane=['sagittal','coronal','axial'][axis]
        oblique=not np.allclose(affine[:3,:3],np.diag(np.diag(affine[:3,:3])),atol=1e-4)
        for col in range(3):
            assert affine[col,col]>np.linalg.norm(np.delete(affine[:3,col],col))
        folder_out=Path('atlas/regions')/region
        folder_out.mkdir(parents=True,exist_ok=True)
        scan=folder_out/'image.nii.gz'
        clean=nib.Nifti1Image(values,affine)
        clean.set_sform(affine,code=1)
        clean.set_qform(affine,code=1)
        nib.save(clean,scan)
        thumb = np.take(values,values.shape[axis]//2,axis=axis).T[::-1]
        lo,hi=np.percentile(thumb,[2,99.5])
        preview=Image.fromarray(np.uint8(np.clip((thumb-lo)/max(1,hi-lo)*255,0,255)))
        preview.thumbnail((420,370))
        preview.save(folder_out/'preview.webp',quality=86)
        manifest=dict(id='ts-mri-'+case,source=SOURCE,
            attribution="Jakob Wasserthal and Tugba Akinci D’Antonoli, University Hospital of Basel, TotalSegmentator MRI dataset v1.0.0.",
            license='CC BY-NC-SA 2.0',licenseUrl='https://creativecommons.org/licenses/by-nc-sa/2.0/',
            region=title,modality='MRI',sourceCase=case,sourceStudy=row['study_type'],
            sequence=f"Source sequence code {row['scanning_sequence']}; TE {row['echo_time']} ms. Weighting and contrast preparation not independently confirmed.",
            orientation=f"{'Near-RAS oblique' if oblique else 'RAS+'} native grid; closest acquired plane {plane}. The other views are voxel-plane reformats.",
            processing='Axis permutation or flip when required. No interpolation, cropping or intensity remapping. Fresh NIfTI header.',
            labelsNote='The source series is included for anatomy browsing. No validated regional segmentation or game markers are supplied with this pack.',
            dimensions=list(values.shape),spacingMM=spacing.tolist(),affine=affine[:3].reshape(-1).tolist(),
            labels={},anchors={},volumes=[dict(title=title,path='./'+scan.as_posix(),bytes=scan.stat().st_size,sha256=file_hash(scan),
            sourceFile=case+'/mri.nii.gz',sourceSha256=file_hash(source))])
        path=folder_out/'manifest.json'
        path.write_text(json.dumps(manifest,indent=2)+'\n')
        packs[region]=dict(id='ts-'+case,cache='mri-ts-'+case+'-1',path=path.as_posix(),title=title,
            intro=f'One representative {plane} acquisition. Follow the slice controls to explore the acquired coverage.',
            coordinates='RAS', preview='./'+(folder_out/'preview.webp').as_posix(),unlabeled=True,oblique=oblique,acquiredAxis=axis)
        print(region,values.shape,scan.stat().st_size)
    Path('regional-mri.js').write_text('globalThis.RegionalMRI = '+json.dumps(packs,indent=2)+';\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('metadata',type=Path)
    a=parser.parse_args()
    main(a.folder,a.metadata)
