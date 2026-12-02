import assert from 'node:assert/strict';

// Transform the pinned reference GLB into a static room. Unused research
// geometry AND embedded images are removed from the output buffer, not hidden.
export function makeStaticRoom(bytes) {
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, 'Expected GLB');
  assert.equal(bytes.readUInt32LE(4), 2, 'Expected GLB v2');
  assert.equal(bytes.readUInt32LE(8), bytes.length, 'GLB length mismatch');
  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a, 'Expected JSON chunk');
  const src = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  const binaryStart = 20 + jsonLength;
  assert.equal(bytes.readUInt32LE(binaryStart + 4), 0x004e4942, 'Expected BIN chunk');
  const binary = bytes.subarray(binaryStart + 8);
  assert.equal(src.buffers.length, 1, 'Only one embedded buffer is supported');
  assert(!src.animations && !src.skins, 'Animated models require a different adapter');
  assert(src.nodes.every(node => !node.children), 'Pinned reference must contain flat nodes');
  const oldResearch = node => /^(Exhibit_|Ruler post|Monitor stem)/.test(node.name ?? '');
  const removedNodes = src.nodes.filter(oldResearch).map(node => node.name);
  assert(removedNodes.some(name => name === 'Exhibit_Surface'));
  assert(removedNodes.some(name => name === 'Exhibit_TerminalFace'));
  assert(removedNodes.some(name => name === 'Exhibit_Zero_100'));
  const nodes = src.nodes.filter(node => !oldResearch(node)).map(node => ({...node}));
  const take = (table, ids) => {
    const indexes = [...new Set(ids)].sort((a,b) => a-b);
    const remap = new Map(indexes.map((id, index) => [id,index]));
    return {items:indexes.map(id => structuredClone(table[id])), remap};
  };
  const meshes = take(src.meshes, nodes.filter(n => n.mesh !== undefined).map(n => n.mesh));
  nodes.forEach(node => {if(node.mesh !== undefined) node.mesh = meshes.remap.get(node.mesh);});
  const primitives = meshes.items.flatMap(mesh => mesh.primitives);
  assert(primitives.every(p => !p.targets && !p.extensions), 'Unexpected mesh extensions');
  const materials = take(src.materials, primitives.filter(p=>p.material!==undefined).map(p=>p.material));
  primitives.forEach(p => {if(p.material!==undefined) p.material = materials.remap.get(p.material);});
  const blankedMaterials=[];
  materials.items.forEach(material => {
    if (/^Slate and chalk /.test(material.name ?? '')) {
      blankedMaterials.push(material.name);
      material.name = 'Blank presentation board';
      material.pbrMetallicRoughness = {baseColorFactor:[0.035,0.075,0.065,1],metallicFactor:0,roughnessFactor:0.9};
      delete material.normalTexture; delete material.emissiveTexture; delete material.occlusionTexture;
    }
  });
  assert.equal(blankedMaterials.length, 6, 'Expected six reference boards');
  const textureInfos=[];
  function findTextureInfo(value) {
    if(!value || typeof value !== 'object') return;
    for(const [key, child] of Object.entries(value)) {
      if(key.endsWith('Texture') && child && Number.isInteger(child.index)) textureInfos.push(child);
      else if(child && typeof child === 'object') findTextureInfo(child);
    }
  }
  materials.items.forEach(findTextureInfo);
  const textures=take(src.textures,textureInfos.map(v=>v.index));
  textureInfos.forEach(v=>v.index=textures.remap.get(v.index));
  assert(textures.items.every(t=>Number.isInteger(t.source) && !t.extensions));
  const images=take(src.images,textures.items.map(t=>t.source));
  textures.items.forEach(t=>t.source=images.remap.get(t.source));
  assert(images.items.every(i=>Number.isInteger(i.bufferView) && !i.uri), 'Images must be embedded');
  const accessors=take(src.accessors,primitives.flatMap(p=>[...Object.values(p.attributes), ...(p.indices===undefined?[]:[p.indices])]));
  primitives.forEach(p=>{
    for(const key of Object.keys(p.attributes)) p.attributes[key]=accessors.remap.get(p.attributes[key]);
    if(p.indices!==undefined) p.indices=accessors.remap.get(p.indices);
  });
  assert(accessors.items.every(a=>Number.isInteger(a.bufferView) && !a.sparse));
  const views=take(src.bufferViews,[...accessors.items.map(a=>a.bufferView),...images.items.map(i=>i.bufferView)]);
  accessors.items.forEach(a=>a.bufferView=views.remap.get(a.bufferView));
  images.items.forEach(i=>i.bufferView=views.remap.get(i.bufferView));
  const chunks=[];let offset=0;
  views.items.forEach(view=>{
    assert.equal(view.buffer,0);
    const oldOffset=view.byteOffset??0;
    const slice=binary.subarray(oldOffset,oldOffset+view.byteLength);
    assert.equal(slice.length,view.byteLength);
    const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}
    view.byteOffset=offset;chunks.push(slice);offset+=slice.length;
  });
  const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}
  const bin=Buffer.concat(chunks);
  const model={asset:{version:'2.0',generator:'riemann-hypothesis static-room adapter'},extensionsUsed:src.extensionsUsed,
    scene:0,scenes:[{name:'Research presentation room',nodes:nodes.map((_,i)=>i)}],nodes,meshes:meshes.items,
    materials:materials.items,textures:textures.items,images:images.items,accessors:accessors.items,bufferViews:views.items,
    samplers:src.samplers,buffers:[{byteLength:bin.length}]};
  const raw=Buffer.from(JSON.stringify(model));const json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,0x20)]);
  const head=Buffer.alloc(20);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+bin.length,8);
  head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);
  const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
  return {bytes:Buffer.concat([head,json,bh,bin]),report:{removedNodes,blankedMaterials,originalImages:src.images.length,retainedImages:images.items.length,
    originalMeshes:src.meshes.length,retainedMeshes:meshes.items.length,retainedNodes:nodes.length}};
}
