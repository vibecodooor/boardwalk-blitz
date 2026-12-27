import { dribble } from "./dribble.js";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { group, mesh, paint, tau, oval, batch } from "./art.js";
import { assets } from "./assets.js";
import { accessory, pastime, knockedDown } from "./activities.js";

import { cast } from "./cast.js";
const contact = new T.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  map: paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, "#1c1111cf");
    g.addColorStop(0.45, "#2c201950");
    g.addColorStop(1, "#2c201900");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }),
});
export function person(scene, id, activity, dye = 0) {
  const hero = id === 0;
  const [name, stride, sole] = cast[id];
  const asset = assets[name];
  const root = group(scene),
    body = group(root, 0, 0.92, 0),
    model = clone(asset.scene);
  model.position.y = -0.92;
  body.add(model);
  const joints = {};
  let detail = () => {};
  model.traverse((o) => {
    if (o.isBone) joints[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    o.material = o.material.clone();
    o.material.envMapIntensity = 0.8;
    if (hero) shirtPrint(o.material);
    characterLight(o, id, dye);
    const indices = assets[name + ".lod"];
    if (indices) {
      const full = o.geometry;
      if (!asset.distant) {
        const reduced = new T.BufferGeometry();
        for (const [key, value] of Object.entries(full.attributes))
          reduced.setAttribute(key, value);
        reduced.setIndex(indices);
        asset.distant = reduced;
      }
      detail = (distance, clear = 1) => {
        o.material.opacity = clear;
        if (o.material.transparent !== clear < 1) {
          o.material.transparent = clear < 1;
          o.material.depthWrite = clear === 1;
          o.material.needsUpdate = true;
        }
        o.geometry = distance > 14 ? asset.distant : full;
        o.castShadow = distance < 24;
      };
    }
  });
  const ground = mesh(
    root,
    new T.PlaneGeometry(1.05, 0.72),
    contact,
    0,
    0.009,
    0,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = ground.receiveShadow = false;
  const prop = accessory(root, activity);
  const contacts = ["LeftFoot", "RightFoot"].map((name) => {
    const foot = mesh(root, ground.geometry, contact, 0, 0.011, 0);
    foot.scale.set(0.32, 0.54, 1);
    foot.rotation.x = -Math.PI / 2;
    foot.castShadow = foot.receiveShadow = false;
    if (activity === "skate") {
      const shoe = group(root);
      oval(shoe, 0x282837, 0, 0.063, 0, 0.076, 0.064, 0.156);
      oval(shoe, 0xf6e6c6, 0, 0.027, 0, 0.078, 0.021, 0.162);
      for (let i = 0; i < 3; i++)
        oval(
          shoe,
          0xf6e6c6,
          0,
          0.119 - i * 0.007,
          0.03 + i * 0.021,
          0.042,
          0.006,
          0.006,
        );
      batch(shoe);
      shoe.position.copy(local(name));
      shoe.position.y = 0;
      shoe.position.z += 0.048;
      joints[name].attach(shoe);
    }
    return { foot, name };
  });
  // A mixer can skip unchanged tracks, leaving last frame's procedural
  // overrides in the next pose. Always sample from the unmodified clip.
  const tracks = asset.animations[0].tracks
    .filter((t) => t.name.endsWith(".quaternion") || t.name === "Hips.position")
    .map((track) => {
      const [name, field] = track.name.split(".");
      const value = joints[name][field];
      return {
        value,
        base: value.clone(),
        sample: track.createInterpolant(),
        target: value.clone(),
      };
    });
  const axis = new T.Vector3();
  function local(name) {
    return root.worldToLocal(joints[name].getWorldPosition(new T.Vector3()));
  }
  // Two-bone IK in actor space. The pole selects the knee or elbow bend.
  function limb(prefix, arm, target, pole, weight = 1) {
    const from = prefix + (arm ? "Arm" : "UpLeg"),
      mid = prefix + (arm ? "ForeArm" : "Leg"),
      to = prefix + (arm ? "Hand" : "Foot");
    const start = local(from),
      pivot = local(mid);
    const a = start.distanceTo(pivot),
      b = pivot.distanceTo(local(to));
    const aim = new T.Vector3(...target).sub(start);
    const d = T.MathUtils.clamp(
      aim.length(),
      Math.abs(a - b) + 0.0001,
      a + b - 0.0001,
    );
    aim.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    const offset = new T.Vector3(...pole)
      .projectOnPlane(aim)
      .setLength(Math.sqrt(Math.max(0, a * a - along * along)));
    const upper = offset.addScaledVector(aim, along);
    const lower = aim.multiplyScalar(d).sub(upper);
    point(from, mid, upper.x, upper.y, upper.z, weight);
    point(mid, to, lower.x, lower.y, lower.z, weight);
  }
  const rig = { body, ground, prop, point, limb, local };
  const saved = [body, ...Object.values(joints)].map((bone) => ({
    bone,
    q: new T.Quaternion(),
    p: new T.Vector3(),
  }));
  function snapshot() {
    for (const { bone, q, p } of saved) {
      q.copy(bone.quaternion);
      p.copy(bone.position);
    }
  }
  const inverse = new T.Quaternion(),
    direction = new T.Vector3(),
    turn = new T.Quaternion();
  function point(name, to, x, y, z, amount = 1) {
    const bone = joints[name];
    bone.parent.getWorldQuaternion(inverse).invert();
    direction
      .set(x, y, z)
      .applyQuaternion(root.quaternion)
      .applyQuaternion(inverse)
      .normalize();
    axis.copy(joints[to].position).normalize().applyQuaternion(bone.quaternion);
    turn.setFromUnitVectors(axis, direction);
    bone.quaternion.slerp(turn.multiply(bone.quaternion), amount);
  }
  const hand = hero ? group(root) : null;
  const bounce = hero ? dribble() : null;
  // The hero mesh has one rigid hand bone. Orient its measured fingertip axis
  // along the ball tangent, with the palm normal aimed into the leather.
  const finger = new T.Vector3(-0.049, -0.192, 0.012).normalize();
  const palm = new T.Vector3(1, -0.25, 0).projectOnPlane(finger).normalize();
  const grip = new T.Quaternion();
  const relaxed = new T.Quaternion();
  function handFrame(tangent, normal) {
    const across = new T.Vector3().crossVectors(tangent, normal).normalize();
    return new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(
        tangent,
        new T.Vector3().crossVectors(across, tangent),
        across,
      ),
    );
  }
  if (hero) {
    relaxed
      .copy(
        handFrame(
          new T.Vector3(0.26, -0.96, 0.06).normalize(),
          new T.Vector3(-1, 0, 0),
        ),
      )
      .invert()
      .multiply(joints.LeftHand.getWorldQuaternion(new T.Quaternion()));
    grip
      .copy(handFrame(finger, palm))
      .invert()
      .multiply(joints.RightHand.getWorldQuaternion(new T.Quaternion()));
  }
  function gripBall(amount, shot) {
    const angle = -0.52 * (1 - amount) + shot * 0.42;
    // Flex through the push, then roll the palm behind the ball to throw.
    const follow =
      amount * (1 - T.MathUtils.smoothstep(hand.position.y, 0.19, 0.83));
    const roll =
      1.36 * T.MathUtils.smoothstep(shot, 0, 0.81) -
      1.98 * T.MathUtils.smoothstep(shot, 0.83, 1) -
      0.56 * follow;
    const normal = new T.Vector3(
      Math.sin(angle) * Math.cos(roll),
      -Math.cos(angle) * Math.cos(roll),
      Math.sin(roll),
    );
    const tangent = new T.Vector3(
      -Math.sin(angle) * Math.sin(roll),
      Math.cos(angle) * Math.sin(roll),
      Math.cos(roll),
    );
    const wrist = hand.position
      .clone()
      .addScaledVector(normal, -0.154)
      .addScaledVector(tangent, -0.099);
    // Below release height the hand slows into the return.
    if (wrist.y < 0.984)
      wrist.y = 0.984 - 0.149 * Math.tanh((0.984 - wrist.y) / 0.149);
    limb("Right", true, wrist.toArray(), [-0.21, -1, -0.31]);
    const q = handFrame(tangent, normal)
      .multiply(grip)
      .premultiply(root.quaternion);
    joints.RightHand.quaternion.copy(
      joints.RightHand.parent.getWorldQuaternion(inverse).invert().multiply(q),
    );
  }
  function pose(
    step,
    motion,
    shot = 0,
    fall = null,
    time = 0,
    attention = 0,
    heading = 0,
    response,
  ) {
    body.position.set(0, 0.92 - sole * motion, 0);
    body.rotation.set(0, 0, 0);
    const phase = T.MathUtils.euclideanModulo(step / tau, 1);
    for (const { base, value, sample, target } of tracks) {
      value.copy(base);
      if (!motion) continue;
      target.fromArray(sample.evaluate(phase));
      if (value.isQuaternion) value.slerp(target, motion);
      else value.lerp(target, motion);
    }
    for (const prefix of ["Left", "Right"]) {
      const sign = prefix === "Right" ? -1 : 1;
      point(
        prefix + "Arm",
        prefix + "ForeArm",
        sign * 0.135,
        -1,
        -0.105,
        1 - motion,
      );
      point(
        prefix + "ForeArm",
        prefix + "Hand",
        sign * 0.075,
        -1,
        0.29,
        1 - motion,
      );
    }
    if (hero) {
      const idle = 1 - motion,
        sway = Math.sin(time * 2.35);
      const load = 0.5 + 0.5 * Math.sin(time * 3.1);
      body.rotation.y = heading * motion + shot * 0.42 - idle * 0.23;
      body.position.y -=
        idle * (0.056 + 0.012 * load + 0.068 * Math.sin(shot * Math.PI));
      body.position.z += idle * 0.064 * shot;
      body.position.x -= idle * (0.032 + 0.021 * sway);
      if (idle > 0) {
        for (const [side, x, z] of [
          ["Right", -0.228, -0.135],
          ["Left", 0.193, 0.134],
        ]) {
          limb(side, false, [x, 0.144, z], [x * 0.75, 0, 1], idle);
          point(side + "Foot", side + "ToeBase", x * 0.6, -0.72, 1, idle);
        }
      }
      const spine = joints.Spine02;
      const up = direction
        .set(0, 1, 0)
        .applyQuaternion(spine.parent.getWorldQuaternion(inverse).invert());
      spine.quaternion.premultiply(
        turn.setFromAxisAngle(up, -heading * motion * 0.67),
      );
      const across = direction
        .set(1, 0, 0)
        .applyQuaternion(root.quaternion)
        .applyQuaternion(inverse);
      spine.quaternion.premultiply(
        turn.setFromAxisAngle(across, 0.16 + 0.034 * load - 0.09 * shot),
      );
      point("Head", "headfront", 0, -0.045, 1, 0.83);
      limb(
        "Left",
        true,
        [
          0.32 - 0.16 * shot,
          0.924 + 0.035 * sway + 0.17 * shot,
          0.238 + 0.12 * shot,
        ],
        [0.42, -1, -0.38],
        1 - motion * 0.72,
      );
      const fingers = local("LeftHand").sub(local("LeftForeArm")).normalize();
      const leftQ = handFrame(fingers, new T.Vector3(-1, 0, 0))
        .multiply(relaxed)
        .premultiply(root.quaternion);
      joints.LeftHand.quaternion.slerp(
        joints.LeftHand.parent
          .getWorldQuaternion(inverse)
          .invert()
          .multiply(leftQ),
        1 - 0.76 * motion,
      );
      hand.position.set(
        -0.477 + 0.257 * shot,
        1.055 + 0.023 * sway + 0.34 * shot,
        0.202 + 0.416 * shot,
      );
      const dribbling = bounce.pose(hand);
      gripBall(dribbling, shot);
    } else if (fall) {
      knockedDown(rig, fall);
      if (fall.age < 0.33) {
        const weight = 1 - T.MathUtils.smoothstep(fall.age, 0, 0.33);
        for (const { bone, q, p } of saved) {
          bone.quaternion.slerp(q, weight);
          bone.position.lerp(p, weight);
        }
      }
    } else if (!motion) pastime(rig, activity, time, attention, response);
    else if (response?.concern) {
      body.rotation.x = -response.startle * 0.09;
      point("Head", "headfront", attention, -0.23 * response.concern, 1, 0.84);
      point("LeftForeArm", "LeftHand", -0.3, 0.2, 1, response.startle * 0.8);
    }
    for (const { foot, name } of contacts) {
      const p = local(name);
      foot.visible = ground.visible && p.y < 0.205 && !fall;
      if (foot.visible) foot.position.set(p.x, 0.011, p.z + 0.045);
    }
  }
  const center = new T.Vector3();
  function head() {
    joints.Head.getWorldPosition(center);
    center.y += 0.127;
    return center;
  }
  return {
    id,
    root,
    body,
    hand,
    pose,
    head,
    ground,
    prop,
    stride,
    snapshot,
    detail,
    bounce,
  };
}

export function basketball() {
  const ball = new T.Group();
  const grain = paint(1024, 512, (c, w, h) => {
    c.fillStyle = "#622510";
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < h; j += 4)
      for (let i = 0; i < w; i += 4) {
        c.beginPath();
        c.arc(i + (j % 10 ? 2.5 : 0), j, 1.9, 0, tau);
        c.fillStyle =
          "hsl(" +
          (17 + Math.random() * 5) +
          " 80% " +
          (39 + Math.random() * 9) +
          "%)";
        c.fill();
      }
  });
  mesh(
    ball,
    new T.SphereGeometry(0.131, 64, 32),
    new T.MeshStandardMaterial({
      map: grain,
      bumpMap: grain,
      bumpScale: 0.0013,
      roughness: 0.71,
    }),
    0,
    0,
    0,
  );
  const rubber = new T.MeshStandardMaterial({
    color: 0x160f0c,
    roughness: 0.8,
  });
  for (let i = 0; i < 4; i++) {
    const pts = [];
    for (let j = 0; j < 96; j++) {
      const a = (j * tau) / 96;
      pts.push(
        new T.Vector3(
          Math.cos(a),
          Math.sin(a),
          i < 2 ? 0 : (i === 2 ? 1 : -1) * (0.28 + 0.88 * Math.sin(a) ** 2),
        ).setLength(0.1302),
      );
    }
    const line = mesh(
      ball,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 96, 0.003, 6, true),
      rubber,
      0,
      0,
      0,
    );
    if (i === 1) line.rotation.y = Math.PI / 2;
  }
  return ball;
}

function characterLight(mesh, id, dye) {
  const { geometry, material, skeleton } = mesh;
  if (!geometry.hasAttribute("cloth")) {
    const { skinIndex, skinWeight } = geometry.attributes;
    const fabric = skeleton.bones.map((b) =>
      /Spine|Shoulder|Arm|UpLeg|Hips/.test(b.name),
    );
    const cloth = new Float32Array(skinIndex.count);
    for (let i = 0; i < cloth.length; i++) {
      for (let j = 0; j < 4; j++) {
        if (fabric[skinIndex.getComponent(i, j)])
          cloth[i] += skinWeight.getComponent(i, j);
      }
    }
    geometry.setAttribute("cloth", new T.BufferAttribute(cloth, 1));
  }
  const previous = material.onBeforeCompile;
  material.customProgramCacheKey = () => (id === 0 ? "printed" : "pedestrian");
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.wardrobe = { value: dye };
    shader.vertexShader =
      "attribute float cloth; varying float textile;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntextile=cloth;",
      );
    shader.fragmentShader =
      "uniform float wardrobe; varying float textile;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        if(wardrobe!=0.0){
          vec3 dye=diffuseColor.rgb;
          float vivid=smoothstep(.04,.21,max(dye.r,max(dye.g,dye.b))-min(dye.r,min(dye.g,dye.b)));
          float fabric=smoothstep(.87,.98,textile)*max(smoothstep(.0,.13,dye.b-dye.r),smoothstep(.48,.65,dye.r));
          diffuseColor.rgb=mix(dye,wardrobe>0.0?dye.gbr:dye.brg,fabric*vivid*.75);
        }
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        vec3 sunDirection=normalize(mat3(viewMatrix)*vec3(-.25,.44,-1.));
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight+=vec3(1.05,.51,.23)*grazing*max(0.,dot(normal,sunDirection)+.26)+vec3(.008,.006,.012);
        #include <opaque_fragment>
      `,
        );
  };
}
function shirtPrint(material) {
  const print = paint(768, 768, (c) => {
    c.translate(384, 340);
    c.textAlign = "center";
    c.fillStyle = "#ffdaa0";
    c.font = "italic 73px Anton";
    c.fillText("BAY CITY", 0, -188);
    const dusk = c.createLinearGradient(0, -158, 0, 187);
    dusk.addColorStop(0, "#ffb545");
    dusk.addColorStop(0.75, "#fe694a");
    dusk.addColorStop(1, "#da5871");
    c.fillStyle = dusk;
    c.beginPath();
    c.arc(0, 30, 188, 0, tau);
    c.fill();
    c.globalCompositeOperation = "destination-out";
    for (let j = 0; j < 7; j++) c.fillRect(-200, 44 + 26 * j, 400, 4 + j * 1.7);
    for (const [x, y, scale] of [
      [-67, -48, 1],
      [63, 0, 0.7],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-43, 80, -24, 248);
      c.lineTo(-2, 268);
      c.quadraticCurveTo(-26, 65, 6, 0);
      c.fill();
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate(i * 0.79);
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(38, -45, 100, 0);
        c.quadraticCurveTo(45, -18, 0, 6);
        c.fill();
        c.restore();
      }
      c.restore();
    }
    c.globalCompositeOperation = "source-over";
    c.font = "42px Barlow";
    c.fillStyle = "#f6d5aa";
    c.fillText("A T H L E T I C   C L U B", 0, 282);
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 5800; i++)
      c.fillRect(
        Math.random() * 500 - 250,
        Math.random() * 600 - 300,
        1 + Math.random() * 4,
        Math.random() * 3,
      );
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clubPrint = { value: print };
    shader.vertexShader =
      "varying vec3 rest;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrest=position;",
      );
    shader.fragmentShader =
      "varying vec3 rest;uniform sampler2D clubPrint;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
     #include <map_fragment>
     vec2 st = vec2(.5-rest.x*1.93,.5+(rest.y-.384)*1.99);
     vec4 decal=texture2D(clubPrint,st);
     if(rest.z<-.045)diffuseColor.rgb=mix(diffuseColor.rgb,decal.rgb*(.28+3.0*diffuseColor.g),decal.a*.85);
   `,
      );
  };
}
