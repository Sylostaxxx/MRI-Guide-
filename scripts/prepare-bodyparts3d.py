"""Pack selected published BodyParts3D 4.0 OBJ elements without registration.

Pass the publisher's isa archive, isa_parts_list_e.txt, and isa_element_parts.txt.
Gzip contains the original indexed triangles with coordinates rounded to 0.01 mm.
"""
import argparse
import csv
import gzip
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

SOURCE = 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/'
# Match the published English catalog. Optional bilateral prefixes preserve side.
RULES = [
    ('skeletal','Bones','Head',r'frontal bone|parietal bone|occipital bone|temporal bone|sphenoid bone|ethmoid bone|mandible|maxilla|zygomatic bone|nasal bone|vomer|lacrimal bone|palatine bone|hyoid bone'),
    ('skeletal','Bones','Spine',r'(?:\w+ )?(?:cervical|thoracic|lumbar) vertebra|sacrum|coccyx|atlas|axis'),
    ('skeletal','Cartilage','Spine',r'intervertebral disk of \w+ (?:cervical|thoracic|lumbar) vertebra'),
    ('skeletal','Bones','Chest',r'body of sternum|manubrium|xiphoid process|\w+ rib'),
    ('skeletal','Bones','Upper extremity',r'clavicle|scapula|humerus|radius|ulna|scaphoid bone|lunate bone|triquetral bone|pisiform bone|trapezium|trapezoid bone|capitate bone|hamate bone|\w+ metacarpal bone|(?:proximal|middle|distal) phalanx of (?:right |left )?(?:thumb|\w+ finger)'),
    ('skeletal','Bones','Lower extremity',r'hip bone|ilium|ischium|pubis|femur|patella|tibia|fibula|talus|calcaneus|cuboid bone|\w+ cuneiform bone|navicular bone of \w+ foot|\w+ metatarsal bone|(?:proximal|middle|distal) phalanx of (?:right |left )?(?:\w+ toe)'),
    ('muscular','Muscles','Head',r'masseter|temporalis|medial pterygoid|lateral pterygoid|orbicularis oculi|buccinator'),
    ('muscular','Muscles','Neck',r'sternocleidomastoid|scalenus anterior|scalenus medius|longus colli|sternothyroid'),
    ('muscular','Muscles','Chest',r'pectoralis major|pectoralis minor|serratus anterior|trapezius|latissimus dorsi|rhomboid major|rhomboid minor'),
    ('muscular','Muscles','Abdomen',r'rectus abdominis|external oblique|internal oblique|transversus abdominis|psoas major|iliacus'),
    ('muscular','Muscles','Upper extremity',r'deltoid|supraspinatus|infraspinatus|subscapularis|teres minor|teres major|biceps brachii|triceps brachii|brachialis|brachioradialis|pronator teres|supinator|flexor carpi radialis|flexor carpi ulnaris|extensor carpi radialis longus|extensor carpi ulnaris|abductor pollicis brevis|adductor pollicis'),
    ('muscular','Muscles','Lower extremity',r'gluteus maximus|gluteus medius|gluteus minimus|piriformis|rectus femoris|vastus lateralis|vastus medialis|vastus intermedius|adductor longus|gracilis|sartorius|biceps femoris|semitendinosus|semimembranosus|tibialis anterior|tibialis posterior|gastrocnemius|soleus|fibularis longus|abductor hallucis'),
    ('muscular','Tendons','Lower extremity',r'calcaneal tendon'),
    ('nervous','CNS','Head',r'cerebellum|pons|medulla oblongata|midbrain|thalamus|hypothalamus|corpus callosum|putamen|caudate nucleus|hippocampus|optic chiasm|fourth ventricle|lateral ventricle|internal capsule'),
    ('nervous','Peripheral nerves','Head',r'optic nerve|oculomotor nerve|trochlear nerve|trigeminal nerve|abducent nerve|facial nerve|vestibulocochlear nerve|glossopharyngeal nerve|vagus nerve|accessory nerve|hypoglossal nerve'),
    ('nervous','Peripheral nerves','Upper extremity',r'median nerve|ulnar nerve|radial nerve|axillary nerve|musculocutaneous nerve'),
    ('nervous','Peripheral nerves','Lower extremity',r'sciatic nerve|tibial nerve|common fibular nerve|femoral nerve'),
    ('cardiovascular','Heart','Chest',r'heart|left atrium|right atrium|left ventricle|right ventricle|cavity of left ventricle|cavity of right ventricle|mitral valve|tricuspid valve'),
    ('cardiovascular','Arteries','Chest',r'ascending aorta|arch of aorta|thoracic aorta|pulmonary trunk|pulmonary artery'),
    ('cardiovascular','Arteries','Neck',r'common carotid artery|internal carotid artery|vertebral artery|subclavian artery'),
    ('cardiovascular','Arteries','Abdomen',r'abdominal aorta|renal artery|celiac trunk|superior mesenteric artery|inferior mesenteric artery'),
    ('cardiovascular','Arteries','Pelvis',r'common iliac artery|internal iliac artery|external iliac artery'),
    ('cardiovascular','Arteries','Upper extremity',r'axillary artery|brachial artery|radial artery|ulnar artery'),
    ('cardiovascular','Arteries','Lower extremity',r'femoral artery|popliteal artery|anterior tibial artery|posterior tibial artery'),
    ('cardiovascular','Veins','Chest',r'superior vena cava|inferior vena cava|pulmonary vein|brachiocephalic vein'),
    ('cardiovascular','Veins','Neck',r'internal jugular vein|subclavian vein'),
    ('cardiovascular','Veins','Abdomen',r'renal vein|hepatic portal vein'),
    ('cardiovascular','Veins','Lower extremity',r'femoral vein|popliteal vein|great saphenous vein'),
    ('respiratory','Respiratory organs','Chest',r'trachea|main bronchus|lung|(?:upper|middle|lower) lobe of (?:right |left )?lung|diaphragm'),
    ('digestive','Digestive organs','Abdomen',r'esophagus|stomach|liver|gallbladder|pancreas|duodenum|ascending colon|transverse colon|descending colon|sigmoid colon|jejunum|ileum'),
    ('digestive','Digestive organs','Pelvis',r'rectum'),
    ('urinary','Urinary organs','Abdomen',r'kidney|ureter|renal pelvis'),
    ('urinary','Urinary organs','Pelvis',r'urinary bladder|urethra'),
    ('endocrine','Endocrine organs','Head',r'pituitary gland|pineal body'),
    ('endocrine','Endocrine organs','Neck',r'thyroid gland|parathyroid gland'),
    ('endocrine','Endocrine organs','Abdomen',r'adrenal gland'),
    ('lymphatic','Lymphatic and immune','Chest',r'thymus|thoracic duct|right lymphatic duct|palatine tonsil'),
    ('lymphatic','Lymphatic and immune','Abdomen',r'spleen'),
    ('reproductive','Reproductive organs','Pelvis',r'prostate|testis|epididymis|seminal vesicle|ductus deferens|penis|uterus|ovary|uterine tube|cervix|vagina'),
    ('integumentary','Skin','Whole body',r'skin'),
]
# For source IDs with anatomy supported by an existing, source-checked MRI raster.
MRI_LINKS = {'FMA258716':('n01','brain','91'), 'FMA7097':('x01','cardiac','1')}
SYNONYMS = {'mandible':['lower jaw'],'calcaneal tendon':['achilles tendon'],
    'pituitary gland':['hypophysis'],'pineal body':['pineal gland'],'urinary bladder':['bladder'],
    'medulla oblongata':['medulla'],'esophagus':['oesophagus'],'gallbladder':['gall bladder']}


def catalog(parts, elements):
    with parts.open() as f:
        table = list(csv.DictReader(f, delimiter='\t'))
    groups = defaultdict(list)
    with elements.open() as f:
        for item in csv.DictReader(f, delimiter='\t'):
            groups[item['concept id']].append(item['element file id'])
    return table, groups


def obj(text):
    vertices, faces = [], []
    for line in text.splitlines():
        if line.startswith('v '):
            vertices.extend(round(float(x),2) for x in line.split()[1:4])
        elif line.startswith('f '):
            face = [int(token.split('/')[0])-1 for token in line.split()[1:]]
            if len(face) != 3 or min(face)<0:
                raise ValueError('Unexpected non-triangular BodyParts3D element')
            faces.extend(face)
    if not vertices or not faces or max(faces)>=len(vertices)//3:
        raise ValueError('Invalid geometry')
    return vertices, faces


def main(args):
    table, groups = catalog(args.parts,args.elements)
    supplemental, extra_groups = catalog(args.partof_parts,args.partof_elements)
    supplemental_rows = [item for item in supplemental if item['concept id'] not in groups]
    table.extend(supplemental_rows)
    groups.update({item['concept id']:extra_groups[item['concept id']] for item in supplemental_rows})
    with ZipFile(args.archive) as archive, ZipFile(args.partof) as alternate:
        files = {Path(k).stem:(archive,k) for k in archive.namelist() if k.endswith('.obj')}
        for k in alternate.namelist():
            if k.endswith('.obj'):
                files.setdefault(Path(k).stem,(alternate,k))
        candidates = []
        for item in table:
            name, identity = item['en'], item['concept id']
            found = next((row for row in RULES if re.fullmatch(r'(?:right |left )?(?:'+row[3]+')',name)), None)
            parts = sorted(set(groups[identity]))
            if any(part not in files for part in parts):
                continue
            if found and parts and len(parts)<=130:
                candidates.append((identity,name,found[:3],parts))
        # Bilateral structures are selected individually rather than duplicating their aggregate.
        names = {item[1] for item in candidates}
        candidates = [row for row in candidates if not ('right '+row[1] in names or 'left '+row[1] in names)]
        systems = defaultdict(dict)
        structures = {}
        seen = set()
        for identity,name,(system,layer,region),parts in candidates:
            if (system,tuple(parts)) in seen:
                continue
            seen.add((system,tuple(parts)))
            structures[identity] = dict(name=name,system=system,layer=layer,region=region,parts=parts,
                synonyms=SYNONYMS.get(name,[]))
            if identity in MRI_LINKS:
                asset, pack, label = MRI_LINKS[identity]
                structures[identity]['mri'] = dict(asset=asset,pack=pack,label=label)
            for part in parts:
                if part not in systems[system]:
                    source_file, member = files[part]
                    systems[system][part] = obj(source_file.read(member).decode())
    dest = Path('atlas/models')
    dest.mkdir(parents=True,exist_ok=True)
    manifest = dict(source=SOURCE,license='CC BY 4.0',licenseUrl='https://creativecommons.org/licenses/by/4.0/',
        attribution='BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International',
        sourceVersion='BodyParts3D 4.0, isa and partof OBJ 99-percent reduction',
        sourceSHA256=hashlib.sha256(args.archive.read_bytes()).hexdigest(),
        partofSHA256=hashlib.sha256(args.partof.read_bytes()).hexdigest(),
        modifications='Selected publisher element files, preserved transforms, converted indexed triangles, rounded coordinates to 0.01 mm, gzip-compressed.',
        structures=structures,packs={})
    for key,model in systems.items():
        data = gzip.compress(json.dumps(model,separators=(',',':')).encode(),mtime=0)
        filename = dest/(key+'.json.gz')
        filename.write_bytes(data)
        manifest['packs'][key] = dict(path='./'+str(filename),bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),meshes=len(model))
    (dest/'manifest.js').write_text('globalThis.ModelAtlas = '+json.dumps(manifest,separators=(',',':'))+';\n')
    print(len(structures),[(k,sum(m['system']==k for m in structures.values()),v['bytes']) for k,v in manifest['packs'].items()])


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for option in ['archive','parts','elements','partof','partof_parts','partof_elements']:
        parser.add_argument(option,type=Path)
    main(parser.parse_args())
