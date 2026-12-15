import { copyDictionary } from "../../app/copyDictionary.ts";
import * as THREE from 'three';
import { fittingAidState, sceneBody, type FittingDraft } from '../../app/fitting.ts';
import type { HandGrip } from './realisticHuman.ts';
type Point = [
    number,
    number,
    number
];
export function disposeModel(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    root.traverse(object => { if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Line) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
            materials.add(material);
    } });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
}
export function createFittingModel(draft: FittingDraft) {
    const root = new THREE.Group(), body = sceneBody(draft.body), p = draft.parameters;
    root.name = copyDictionary.c9a34e311d80aabad;
    root.userData = { units: 'metres', purpose: 'visual-concept-only; not a scan, medical fitting or manufacturing file', enteredBodyFields: Object.keys(draft.body).filter(k => draft.body[k as keyof typeof draft.body]), parametersCm: p };
    const skin = new THREE.MeshStandardMaterial({ color: 0xcda78a, roughness: .83 }), joint = new THREE.MeshStandardMaterial({ color: 0xc4a18a, roughness: .9 }), blue = new THREE.MeshStandardMaterial({ color: 0x39564b, roughness: .38, metalness: .48 }), dark = new THREE.MeshStandardMaterial({ color: 0x283831, roughness: .85 }), rubber = new THREE.MeshStandardMaterial({ color: 0x26342e, roughness: 1 }), silver = new THREE.MeshStandardMaterial({ color: 0xaeb6ac, roughness: .4, metalness: .7 }), orange = new THREE.MeshStandardMaterial({ color: 0xb78d4a, roughness: .7 }), red = new THREE.MeshStandardMaterial({ color: 0xd8584a, roughness: .7 }), white = new THREE.MeshStandardMaterial({ color: 0xf6f5e9, roughness: .7 });
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, point: Point, name: string) => { const object = new THREE.Mesh(geometry, material); object.position.set(...point); object.castShadow = true; object.receiveShadow = true; object.name = name; root.add(object); return object; };
    const ball = (point: Point, r: number, material = skin, name = copyDictionary.c630e5531ed0ec1db) => mesh(new THREE.SphereGeometry(r, 20, 16), material, point, name);
    const ellipsoid = (point: Point, size: Point, material = skin, name = copyDictionary.c797b694189cd0502) => { const object = ball(point, 1, material, name); object.scale.set(...size); return object; };
    const box = (point: Point, size: Point, material: THREE.Material, name: string) => mesh(new THREE.BoxGeometry(...size), material, point, name);
    const rod = (from: Point, to: Point, r: number, material = blue, name = copyDictionary.c303615b5ec2b22c5) => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), object = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), material, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], name); object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); return object; };
    const limb = (a: Point, b: Point, r: number, name: string) => { rod(a, b, r, skin, name); ball(a, r * .96, joint); ball(b, r * .9, joint); };
    const ring = (point: Point, r: number, tube: number, material: THREE.Material, name: string) => mesh(new THREE.TorusGeometry(r, tube, 10, 48), material, point, name);
    const { chair, rollator, folded, seated } = fittingAidState(draft);
    const h = body.heightCm / 100, hip = body.hipWidthCm / 100, shoulder = body.shoulderWidthCm / 100, thigh = body.thighLengthCm / 100, shin = body.lowerLegCm / 100, seatY = p.seatHeight / 100;
    const pelvisY = seated ? seatY + .09 : thigh + shin + .16, bodyZ = seated ? -.05 : chair ? .46 : 0;
    const powered = chair === 'power-chair', transport = chair === 'transport-chair';
    const chairDepth = p.seatDepth / 100, chairWidth = p.seatWidth / 100;
    const controlSide = draft.side === 'left' ? 1 : -1;
    const chairZ = seated || folded ? 0 : -.7;
    const joystick: Point = [controlSide * (chairWidth / 2 + .07), seatY + .309, chairZ + chairDepth / 2 - .010];
    const torso = Math.max(.20, h - (thigh + shin + .16) - .23), shoulderY = pelvisY + torso, headY = shoulderY + .16;
    ellipsoid([0, pelvisY + .025, bodyZ], [hip * .51, .14, .135], skin, copyDictionary.cb78a7bfad9bf4683);
    // A smooth lathed torso gives the mannequin a readable silhouette.
    const torsoPoints = [new THREE.Vector2(.105, 0), new THREE.Vector2(.135, .10), new THREE.Vector2(.17, torso * .65), new THREE.Vector2(.17, torso * .85), new THREE.Vector2(.075, torso)];
    const trunk = mesh(new THREE.LatheGeometry(torsoPoints, 32), skin, [0, pelvisY + .05, bodyZ], copyDictionary.c7ea355853e5f36cc);
    trunk.scale.x = shoulder / .40;
    rod([0, shoulderY - .01, bodyZ], [0, headY - .07, bodyZ], .05, skin, copyDictionary.c16a569a44d76d9ea);
    ellipsoid([0, headY + .035, bodyZ], [.086, .119, .097], skin, copyDictionary.cae549a2e68a7ed70);
    ellipsoid([0, headY + .018, bodyZ + .096], [.016, .025, .024], skin, copyDictionary.c7f696cdf3122fa02);
    for (const side of [-1, 1]) {
        ellipsoid([side * .087, headY + .025, bodyZ], [.016, .031, .022], joint, copyDictionary.c3a1d55e33c5ec8b9);
        ball([side * .032, headY + .044, bodyZ + .087], .004, dark, copyDictionary.cf35945b44c7ea142);
    }
    const wrists: Point[] = [], elbows: Point[] = [], ankles: Point[] = [], shoulders: Point[] = [], hips: Point[] = [], knees: Point[] = [], footSupports: {
        center: Point;
        size: Point;
    }[] = [];
    const grips: (HandGrip | undefined)[] = [];
    const walkerHeight = p.handleHeight / 100;
    const walkerDepth = rollator && seated ? 0 : bodyZ + .39;
    const walkerWidth = Math.max(.52, shoulder + .14);
    const caneSide = draft.side === 'left' ? 1 : -1;
    const selectedSides = draft.side === 'both' ? [-1, 1] : [caneSide];
    const caneTip: Point = [caneSide * (shoulder * .50 + .33), .022, bodyZ + .76];
    for (const side of [-1, 1]) {
        const x = side * hip * .29, hipPoint: Point = [x, pelvisY - .035, bodyZ];
        const kneeDrop = Math.min(.025, thigh * Math.tan(THREE.MathUtils.degToRad(4)));
        const knee: Point = seated ? [x, hipPoint[1] - kneeDrop, bodyZ + thigh] : [x, pelvisY - thigh, bodyZ];
        // lowerLegCm is measured from the knee crease to the sole, not to the
        // ankle. Share that sole plane with the footrest rather than fixing the
        // footrest at a height unrelated to the seated person's measurements.
        const ankleAboveSole = .071, soleY = rollator && seated ? 0 : Math.max(.055, knee[1] - shin);
        const ankle: Point = seated ? [x, soleY + ankleAboveSole, knee[2]] : [x, ankleAboveSole, bodyZ];
        const legRadius = Math.min(.085, Math.max(.045, hip * .19));
        limb(hipPoint, knee, legRadius, copyDictionary.cc71861762dcaf0bf);
        limb(knee, ankle, legRadius * .67, copyDictionary.ce097251fbf7345a7);
        ankles.push(ankle);
        hips.push(hipPoint);
        knees.push(knee);
        ellipsoid([ankle[0], ankle[1] - ankleAboveSole / 2, ankle[2] + .075], [.047, ankleAboveSole / 2, body.footLengthCm / 200], joint, copyDictionary.cf0da2c5295b80cb3);
        if (seated && (chair || rollator))
            footSupports.push({ center: [x, soleY - .0125, ankle[2] + .075], size: [Math.max(.14, body.footLengthCm / 100 * .48), .025, Math.max(.30, body.footLengthCm / 100 + .03)] });
        const armStart: Point = [side * shoulder * .47, shoulderY - .05, bodyZ];
        const forearm = body.forearmLengthCm / 100;
        let wrist: Point = seated ? [side * (hip / 2 + .068), seatY + .235, bodyZ + .26] : [side * (shoulder / 2 + .025), pelvisY + .02, bodyZ + .08];
        let elbow: Point = seated ? [wrist[0], wrist[1] + .025, wrist[2] - forearm] : [side * (shoulder / 2 + .038), wrist[1] + forearm, bodyZ + .035];
        const makeGrip = (aid: HandGrip['aid'], center: Point, axis: THREE.Vector3, radius: number) => {
            axis.normalize();
            const forward = new THREE.Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize();
            const palm = axis.clone().cross(forward).multiplyScalar(-side);
            wrist = new THREE.Vector3(...center).addScaledVector(forward, -.070).addScaledVector(palm, -radius - .013).toArray();
            const elbowRise = Math.min(forearm * .64, seated ? .050 : aid === 'walker' ? .11 : .14);
            elbow = [side * (Math.abs(wrist[0]) + .018), wrist[1] + elbowRise,
                wrist[2] - Math.sqrt(Math.max(.0025, forearm ** 2 - elbowRise ** 2 - .018 ** 2))];
            return { aid, center, axis: axis.toArray(), forward: forward.toArray(), palm: palm.toArray(), radius };
        };
        let grip: HandGrip | undefined;
        if (powered && seated && side === controlSide) {
            grip = makeGrip('joystick', joystick, new THREE.Vector3(-side, 0, 0), .016);
        } else if (side === caneSide && draft.aids.includes('cane')) {
            const center: Point = [side * (shoulder / 2 + .036), wrist[1] + .085, bodyZ + (seated ? .36 : .27)];
            grip = makeGrip('cane', center, new THREE.Vector3(...center).sub(new THREE.Vector3(...caneTip)), .015);
        } else if (selectedSides.includes(side) && draft.aids.includes('crutch')) {
            grip = makeGrip('crutch', [side * (shoulder / 2 + .085), seated ? wrist[1] : walkerHeight, bodyZ + .23],
                new THREE.Vector3(-side, 0, 0), .018);
        } else if (rollator && !seated) {
            grip = makeGrip('rollator', [side * walkerWidth / 2, walkerHeight + .025, walkerDepth - .12],
                new THREE.Vector3(-side, 0, 0), .017);
        } else if (!rollator && !chair && draft.aids.includes('walker')) {
            grip = makeGrip('walker', [side * walkerWidth / 2, walkerHeight + .025, walkerDepth - .060],
                new THREE.Vector3(-side, 0, 0), .018);
        } else if (rollator && seated) {
            wrist = [side * (hip * .31), seatY + .14, bodyZ + thigh * .63];
            elbow = [side * (hip * .51 + .055), wrist[1] + .047, wrist[2] - Math.min(forearm * .95, .24)];
        }
        grips.push(grip);
        limb(armStart, elbow, .048, copyDictionary.cdc3062b3dd760b3b);
        limb(elbow, wrist, .036, copyDictionary.c3842417fcb3c589e);
        if (grip) {
            const origin = new THREE.Vector3(...wrist), forward = new THREE.Vector3(...grip.forward), palm = new THREE.Vector3(...grip.palm), axis = new THREE.Vector3(...grip.axis);
            const center = new THREE.Vector3(...grip.center);
            const hand = ellipsoid(origin.clone().addScaledVector(forward, .036).toArray(), [.028, .035, .014], skin, copyDictionary.c5fb6d5ffe144a7f8);
            hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axis, forward, axis.clone().cross(forward)));
            for (const position of [-.024, -.008, .008, .024]) {
                const fingerCenter = center.clone().addScaledVector(axis, position);
                const points = [-1.05, -.32, .42, 1.12, 1.8].map(angle => fingerCenter.clone()
                    .addScaledVector(forward, Math.sin(angle) * (grip.radius + .006))
                    .addScaledVector(palm, -Math.cos(angle) * (grip.radius + .006)));
                mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, .006, 7), skin, [0, 0, 0], copyDictionary.c5fb6d5ffe144a7f8);
            }
            const thumb = [
                origin.clone().addScaledVector(forward, .025).addScaledVector(axis, .021),
                center.clone().addScaledVector(axis, .035).addScaledVector(palm, -.009),
                center.clone().addScaledVector(axis, .025).addScaledVector(forward, .013).addScaledVector(palm, .014),
            ];
            mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(thumb), 10, .008, 7), skin, [0, 0, 0], copyDictionary.c5fb6d5ffe144a7f8);
        } else {
            ellipsoid([wrist[0], wrist[1] - .025, wrist[2] + .035], [.036, .058, .026], skin, copyDictionary.c5fb6d5ffe144a7f8);
        }
        wrists.push(wrist);
        elbows.push(elbow);
        shoulders.push(armStart);
    }
    const placeholder = new THREE.Group();
    placeholder.name = copyDictionary.cce7137b6979c6c13;
    for (const child of [...root.children])
        placeholder.add(child);
    if (folded) disposeModel(placeholder);
    else root.add(placeholder);
    if (chair) {
        const w = folded ? chairWidth * .38 : chairWidth, d = chairDepth, z = chairZ, y = seatY;
        const frame = powered ? new THREE.MeshStandardMaterial({ color: 0x206786, roughness: .42, metalness: .35 }) : blue;
        if (powered) {
            const base = box([0, .18, z - .025], [w + .16, .21, d + .19], frame, copyDictionary.fittingPowerChair);
            base.userData.part = 'drive-base';
            box([0, .30, z], [.19, .26, .23], dark, copyDictionary.fittingPowerChair);
            const stem: Point = [joystick[0], joystick[1] - .043, joystick[2]];
            box([joystick[0], joystick[1] - .055, joystick[2]], [.083, .037, .145], dark, copyDictionary.fittingJoystick);
            rod(stem, joystick, .008, silver, copyDictionary.fittingJoystick);
            const knob = ball(joystick, .016, dark, copyDictionary.fittingJoystick);
            knob.userData.part = 'joystick';
        }
        if (folded) {
            for (const side of [-1, 1]) {
                const fabric = box([side * w * .27, y + w * .28, z], [w * .68, .014, d], dark, copyDictionary.c0dc8f2c0efc46c0c);
                fabric.rotation.z = -side * .85;
            }
        }
        else box([0, y, z], [w, .065, d], dark, copyDictionary.c0dc8f2c0efc46c0c);
        const back = box([0, y + (folded ? .075 : p.backHeight / 200), z - d / 2], [w * .98, p.backHeight / 100, .055], dark, copyDictionary.cf9a2b5c9d0da733d);
        if (folded) back.rotation.x = Math.PI * .40;
        for (const side of [-1, 1]) {
            const x = side * (w / 2 + .07), wheelX = side * (w / 2 + .115);
            const radius = powered ? .16 : transport ? .13 : .29;
            const axle = powered || transport ? radius + .018 : .305, rimRadius = powered || transport ? radius * .88 : .255;
            const tire = ring([wheelX, axle, z - .135], radius, powered || transport ? .018 : .022, rubber, copyDictionary.c2e6a35fd50bf66ba);
            tire.rotation.y = Math.PI / 2;
            const rim = ring([wheelX, axle, z - .135], rimRadius, .009, silver, copyDictionary.cc87409e523ea1232);
            rim.rotation.y = Math.PI / 2;
            if (!transport && !powered) {
                const handrim = ring([wheelX + side * .035, axle, z - .135], rimRadius, .008, silver, copyDictionary.c835e33ddf54d2e20);
                handrim.rotation.y = Math.PI / 2;
            }
            for (let i = 0; i < (powered || transport ? 6 : 16); i++) {
                const angle = i * 2 * Math.PI / (powered || transport ? 6 : 16);
                rod([wheelX, axle, z - .135], [wheelX, axle + Math.cos(angle) * rimRadius, z - .135 + Math.sin(angle) * rimRadius], .0025, silver, copyDictionary.c267f0e1a1105031f);
            }
            rod([wheelX - side * .025, axle, z - .135], [wheelX + side * .025, axle, z - .135], .025, blue, copyDictionary.c86c63d57af5f4227);
            if (powered || transport) {
                rod([x, y - .055, z - .135], [x, axle, z - .135], .021, frame, copyDictionary.c86c63d57af5f4227);
                rod([x, axle, z - .135], [wheelX, axle, z - .135], .016, silver, copyDictionary.c86c63d57af5f4227);
            }
            rod([x, y - .035, z - d / 2], [x, y - .035, z + d / 2], .017, frame, copyDictionary.c679618769b0101c8);
            rod([x, .30, z - .135], [x, y - .04, z + d / 2], .016, blue, copyDictionary.c5eae711df609a8bd);
            const backTop = y + (folded ? .16 : p.backHeight / 100 + .055);
            rod([x, y - .03, z - d / 2], [x, backTop, z - d / 2], .017, blue, copyDictionary.c406565c57003304b);
            rod([x, backTop, z - d / 2], [x, backTop, z - d / 2 - .11], .02, dark, copyDictionary.cc78ea73da5546d35);
            const armrestY = y + (folded ? .12 : .235);
            rod([x, y - .02, z + d / 2 - .04], [x, armrestY - .015, z + d / 2 - .04], .014, blue, copyDictionary.c9b5657a7cfd3ba9d);
            box([x, armrestY, z + .025], [.065, .035, d * .85], dark, copyDictionary.c6f3e6b30bc72c2cc);
            rod([x, y - .03, z + d / 2], [x, .11, z + d / 2 + .16], .015, blue, copyDictionary.c31ba3f59a23897e4);
            const caster = ring([x, .075, z + d / 2 + .16], .06, .017, rubber, copyDictionary.c5ed4e30ea2304b3c);
            caster.rotation.y = Math.PI / 2;
            if (folded) {
                box([side * (w / 2 + .025), y - .14, z + d / 2 + .11], [.023, .145, .16], dark, copyDictionary.c23697d172a944fdc);
                continue;
            }
            const support = footSupports[side === -1 ? 0 : 1] ?? { center: [side * w * .27, .075, z + d / 2 + .32] as Point, size: [w * .43, .025, .16] as Point };
            rod([side * w * .30, y - .04, z + d / 2], [support.center[0], support.center[1] + .0125, support.center[2] - .055], .013, silver, copyDictionary.c38db674aee53bdd6);
            box(support.center, support.size, dark, copyDictionary.c23697d172a944fdc);
        }
        rod([-w / 2 - .06, y - .08, z + .1], [w / 2 + .06, y - .08, z - .17], .013, silver, copyDictionary.cb62fc6503fde2d49);
        rod([w / 2 + .06, y - .08, z + .1], [-w / 2 - .06, y - .08, z - .17], .013, silver, copyDictionary.cb62fc6503fde2d49);
    }
    if (folded) {
        const bounds = new THREE.Box3().setFromObject(root), size = bounds.getSize(new THREE.Vector3());
        root.userData.foldedTransportChair = true;
        root.userData.illustrativeFoldedDimensionsCm = { length: Math.ceil(size.z * 100), width: Math.ceil(size.x * 100), height: Math.ceil(size.y * 100) };
        return { root, center: bounds.getCenter(new THREE.Vector3()), size, seated, folded, body, placeholder,
            anchors: { pelvis: [0, pelvisY, bodyZ] as Point, head: [0, headY - .07, bodyZ] as Point, shoulders, elbows, wrists, grips, hips, knees, ankles, footSupports } };
    }
    if (rollator) {
        const z = walkerDepth, w = walkerWidth, top = walkerHeight;
        const frame = new THREE.MeshStandardMaterial({ color: 0x943943, metalness: .28, roughness: .45 });
        box([0, seatY, z], [w - .045, .058, .29], dark, copyDictionary.fittingRollator);
        box([0, seatY + .245, z - .15], [w - .050, .068, .045], dark, copyDictionary.fittingRollator);
        for (const side of [-1, 1]) {
            const x = side * w / 2, handleZ = z - .12;
            for (const end of [-1, 1]) {
                const wheelZ = z + end * .24;
                rod([x, .085, wheelZ], [x, seatY, z + end * .10], .018, frame, copyDictionary.fittingRollator);
                const tire = ring([x, .079, wheelZ], .067, .012, rubber, copyDictionary.c5ed4e30ea2304b3c);
                tire.rotation.y = Math.PI / 2;
                rod([x - .017, .079, wheelZ], [x + .017, .079, wheelZ], .040, silver, copyDictionary.fittingRollator);
            }
            rod([x, seatY, z - .10], [x, top + .025, handleZ], .017, frame, copyDictionary.fittingRollator);
            rod([x - .055, top + .025, handleZ], [x + .055, top + .025, handleZ], .017, dark, copyDictionary.cb2de488a8fa23ecf);
            const lever = rod([x - .044, top + .007, handleZ + .033], [x + .044, top + .007, handleZ + .033], .005, silver, copyDictionary.fittingRollator);
            lever.userData.part = 'brake-lever';
        }
    }
    if (!rollator && !chair && draft.aids.includes('walker')) {
        const top = walkerHeight, z = walkerDepth, w = walkerWidth;
        for (const side of [-1, 1])
            for (const end of [-1, 1]) {
                const x = side * w / 2, zz = z + end * .18;
                rod([x, .04, zz], [x, top - .02, zz], .016, silver, copyDictionary.c24f6ff0ff22c6ca3);
                ball([x, .035, zz], .029, rubber, copyDictionary.ccbd0dac1807643c1);
            }
        for (const side of [-1, 1]) {
            rod([side * w / 2, top, z - .18], [side * w / 2, top, z + .18], .019, blue, copyDictionary.c7fae953f7a1f8994);
            rod([side * w / 2 - .059, top + .025, z - .060], [side * w / 2 + .059, top + .025, z - .060], .018, dark, copyDictionary.cb2de488a8fa23ecf);
        }
        rod([-w / 2, top * .75, z + .18], [w / 2, top * .75, z + .18], .016, blue, copyDictionary.cc0e6452fc0abf2fd);
    }
    for (const side of selectedSides) {
        const index = side === -1 ? 0 : 1, wrist = wrists[index], elbow = elbows[index];
        if (draft.aids.includes('crutch')) {
            const grip = grips[index];
            const handle = grip?.aid === 'crutch' ? grip.center : [wrist[0] + side * .16, wrist[1], wrist[2]];
            const foot: Point = [handle[0] + side * .12, .035, handle[2] + .12];
            const cuffCenter = grip?.aid === 'crutch' ? new THREE.Vector3(...wrist).lerp(new THREE.Vector3(...elbow), .73).toArray()
                : [handle[0], handle[1] + .12, handle[2] - .12] as Point;
            rod(foot, [handle[0] + side * .065, handle[1], handle[2]], .014, silver, copyDictionary.cd7762b62140d9f6b);
            rod([handle[0] + side * .065, handle[1], handle[2]], cuffCenter, .014, silver, copyDictionary.cd7762b62140d9f6b);
            rod([handle[0] - side * .057, handle[1], handle[2]], [handle[0] + side * .065, handle[1], handle[2]], .018, dark, copyDictionary.c916f6887175ba08c);
            ball(foot, .028, rubber, copyDictionary.c0516d600a0268475);
            const cuff = ring(cuffCenter, .053, .012, blue, copyDictionary.cbef1d6358b0ecc13);
            cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...elbow).sub(new THREE.Vector3(...wrist)).normalize());
        }
    }
    const cane = grips.find(grip => grip?.aid === 'cane');
    if (cane) {
        const center = new THREE.Vector3(...cane.center), axis = new THREE.Vector3(...cane.axis), tip = new THREE.Vector3(...caneTip);
        const from = center.clone().addScaledVector(axis, -.064);
        const middle = from.clone().lerp(tip, .73);
        rod(from.toArray(), middle.toArray(), .009, white, copyDictionary.caa98a03186bc255b);
        rod(middle.toArray(), caneTip, .009, red, copyDictionary.c9d16856801b5cdaf);
        ball(caneTip, .018, white, copyDictionary.cb9cc4351e2d37d0e);
        rod(from.toArray(), center.addScaledVector(axis, .064).toArray(), cane.radius, dark, copyDictionary.c2be822309e7ed81d);
    }
    if (draft.showDimensions) {
        const points = [new THREE.Vector3(-hip / 2, pelvisY + .16, bodyZ + .2), new THREE.Vector3(hip / 2, pelvisY + .16, bodyZ + .2)], line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x167d73 }));
        root.add(line);
        for (const side of [-1, 1])
            rod([side * hip / 2, pelvisY + .14, bodyZ + .2], [side * hip / 2, pelvisY + .18, bodyZ + .2], .003, blue, copyDictionary.c58cda373764ae00c);
    }
    const bounds = new THREE.Box3().setFromObject(root), size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    return { root, center, size, seated, folded, body, placeholder, anchors: { pelvis: [0, pelvisY, bodyZ] as Point, head: [0, headY - .07, bodyZ] as Point, shoulders, elbows, wrists, grips, hips, knees, ankles, footSupports } };
}
