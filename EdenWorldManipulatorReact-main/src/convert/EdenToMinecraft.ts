import JSZip from 'jszip';
import { deflate } from 'pako';
import { type WorldData } from '../domain/World';
import { mapEdenToMinecraft } from './BlockMap';

const CHUNK_SIZE = 16;
const CHUNKS_PER_COLUMN = 16; // Support up to 256 blocks height (16 chunks * 16 blocks)
const MAX_SECTIONS = 16; // Minecraft 1.12 supports Y=0 to Y=15 (256 blocks total)

interface Section {
  blocks: Uint8Array; // 4096 bytes
  data: Uint8Array; // 2048 bytes (nibbles)
}

interface RegionFile {
  header: Uint8Array; // 8KB
  chunks: Map<number, { offset: number; sectors: number; data: Uint8Array }>;
}

// Convert Eden world to Minecraft 1.12 Anvil format
export async function convertEdenToMinecraft(world: WorldData): Promise<Blob> {
  const zip = new JSZip();
  
  // Create world structure
  const regionFiles = new Map<string, RegionFile>();
  
  // Recenter around minimum chunk coordinates (like C++ code recenters around player position)
  const minChunkX = world.meta.worldArea.x;
  const minChunkZ = world.meta.worldArea.y;
  
  // Process each chunk column
  for (const chunk of world.meta.chunks) {
    const cx = chunk.x;
    const cz = chunk.y;
    
    // Recenter around origin (subtract minimum chunk coordinates)
    const outCX = cx - minChunkX;
    const outCZ = cz - minChunkZ;
    
    // Get region coordinates
    const regionX = Math.floor(outCX / 32);
    const regionZ = Math.floor(outCZ / 32);
    const localX = ((outCX % 32) + 32) % 32;
    const localZ = ((outCZ % 32) + 32) % 32;
    
    const regionKey = `r.${regionX}.${regionZ}.mca`;
    if (!regionFiles.has(regionKey)) {
      const rf: RegionFile = {
        header: new Uint8Array(8192),
        chunks: new Map()
      };
      regionFiles.set(regionKey, rf);
    }
    
    const region = regionFiles.get(regionKey)!;
    
    // Read chunk data from world bytes
    // Chunk address points to start of chunk data
    // Each vertical chunk is 8192 bytes (blocks) + 4096 bytes (colors) = 12288 bytes total
    // Eden files may have 4 chunks (64 blocks) or up to 16 chunks (256 blocks)
    const chunkAddress = chunk.address;
    const sections: Section[] = [];
    
    // Calculate how many chunks are available in this column
    // Each chunk is 12288 bytes (8192 blocks + 4096 colors)
    const chunkDataSize = 12288; // 8192 (blocks) + 4096 (colors)
    const maxAvailableChunks = Math.min(
      CHUNKS_PER_COLUMN,
      Math.floor((world.bytes.length - chunkAddress) / chunkDataSize)
    );
    
    for (let cy = 0; cy < MAX_SECTIONS; cy++) {
      const blocks = new Uint8Array(4096);
      const data = new Uint8Array(2048);
      
      // Only read data if chunk exists in file
      if (cy < maxAvailableChunks) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          for (let z = 0; z < CHUNK_SIZE; z++) {
            for (let y = 0; y < CHUNK_SIZE; y++) {
              // Eden format: baseHeight * 8192 + x * 256 + z * 16 + y
              // Color offset: chunkAddress + baseHeight * 8192 + x * 256 + z * 16 + y + 4096
              const baseHeight = cy;
              const edenIdx = chunkAddress + baseHeight * 8192 + x * 256 + z * 16 + y;
              const colorIdx = chunkAddress + baseHeight * 8192 + x * 256 + z * 16 + y + 4096;
              
              if (edenIdx >= world.bytes.length || colorIdx >= world.bytes.length) continue;
            
              const edenId = world.bytes[edenIdx];
              const edenColor = world.bytes[colorIdx];
              
              const mapped = mapEdenToMinecraft(edenId, edenColor);
              
              // Minecraft uses Y,Z,X order
              const voxelIdx = (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
              blocks[voxelIdx] = mapped.place ? mapped.id : 0;
              
              // Pack data nibbles
              const nibbleIdx = voxelIdx >> 1;
              const low = (voxelIdx & 1) === 0;
              if (low) {
                data[nibbleIdx] = (data[nibbleIdx] & 0xF0) | (mapped.data & 0x0F);
              } else {
                data[nibbleIdx] = (data[nibbleIdx] & 0x0F) | ((mapped.data & 0x0F) << 4);
              }
            }
          }
        }
      }
      // If chunk doesn't exist in file, sections[cy] will be all zeros (air)
      
      sections.push({ blocks, data });
    }
    
    // Build NBT chunk
    const chunkNBT = buildChunkNBT(outCX, outCZ, sections);
    
    // Compress with zlib
    const compressed = deflate(chunkNBT);
    
    // Build chunk payload
    const payload = new Uint8Array(5 + compressed.length);
    const length = compressed.length + 1;
    payload[0] = (length >> 24) & 0xFF;
    payload[1] = (length >> 16) & 0xFF;
    payload[2] = (length >> 8) & 0xFF;
    payload[3] = length & 0xFF;
    payload[4] = 2; // zlib compression
    payload.set(compressed, 5);
    
    // Pad to 4KB sectors
    const sectorsNeeded = Math.ceil(payload.length / 4096);
    const padded = new Uint8Array(sectorsNeeded * 4096);
    padded.set(payload);
    
    // Store chunk (will write to region file later)
    const chunkIdx = localX + localZ * 32;
    region.chunks.set(chunkIdx, {
      offset: 0, // will calculate later
      sectors: sectorsNeeded,
      data: padded
    });
  }
  
  // Write region files
  for (const [regionKey, region] of regionFiles) {
    let sectorOffset = 2; // sectors 0-1 reserved for header
    
    // Allocate sectors for chunks
    for (const [chunkIdx, chunk] of region.chunks) {
      chunk.offset = sectorOffset;
      sectorOffset += chunk.sectors;
    }
    
    // Build region file
    const regionData = new Uint8Array(sectorOffset * 4096);
    
    // Write header
    for (const [chunkIdx, chunk] of region.chunks) {
      const loc = (chunk.offset << 8) | chunk.sectors;
      const headerIdx = chunkIdx * 4;
      region.header[headerIdx] = (loc >> 24) & 0xFF;
      region.header[headerIdx + 1] = (loc >> 16) & 0xFF;
      region.header[headerIdx + 2] = (loc >> 8) & 0xFF;
      region.header[headerIdx + 3] = loc & 0xFF;
      
      // Timestamp
      const ts = Math.floor(Date.now() / 1000);
      const tsIdx = 4096 + headerIdx;
      region.header[tsIdx] = (ts >> 24) & 0xFF;
      region.header[tsIdx + 1] = (ts >> 16) & 0xFF;
      region.header[tsIdx + 2] = (ts >> 8) & 0xFF;
      region.header[tsIdx + 3] = ts & 0xFF;
    }
    
    regionData.set(region.header, 0);
    
    // Write chunk data
    for (const [chunkIdx, chunk] of region.chunks) {
      const offset = chunk.offset * 4096;
      regionData.set(chunk.data, offset);
    }
    
    zip.file(`region/${regionKey}`, regionData);
  }
  
  // Create level.dat
  const levelDat = createLevelDat(world.meta.name);
  zip.file('level.dat', levelDat);
  
  // Create world zip
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return blob;
}

function buildChunkNBT(chunkX: number, chunkZ: number, sections: Section[]): Uint8Array {
  const buf: number[] = [];
  
  // Root compound
  writeTagHeader(buf, 10, ''); // TAG_Compound, unnamed
  writeTagHeader(buf, 10, 'Level'); // Level compound
  
  writeInt(buf, 'xPos', chunkX);
  writeInt(buf, 'zPos', chunkZ);
  writeLong(buf, 'LastUpdate', BigInt(0));
  writeLong(buf, 'InhabitedTime', BigInt(0));
  writeByte(buf, 'TerrainPopulated', 1);
  writeByte(buf, 'LightPopulated', 1);
  
  // Biomes (256 bytes, all plains = 1)
  writeByteArray(buf, 'Biomes', new Array(256).fill(1));
  
  // HeightMap (256 blocks max, 0-255)
  const heightMap = new Array(256).fill(0);
  for (let i = sections.length - 1; i >= 0; i--) {
    if (sections[i]) {
      for (let z = 0; z < 16; z++) {
        for (let x = 0; x < 16; x++) {
          for (let y = 15; y >= 0; y--) {
            const idx = (y * 16 + z) * 16 + x;
            if (sections[i].blocks[idx] !== 0) {
              const height = i * 16 + y + 1;
              heightMap[z * 16 + x] = Math.min(height, 255); // Cap at 255
              break;
            }
          }
        }
      }
    }
  }
  writeIntArray(buf, 'HeightMap', heightMap);
  
  // Empty lists
  writeList(buf, 'Entities', 10, 0); // TAG_Compound, empty
  writeList(buf, 'TileEntities', 10, 0);
  
  // Sections
  const nonEmptySections = sections.filter(s => s.blocks.some(b => b !== 0));
  writeList(buf, 'Sections', 10, nonEmptySections.length);
  
  for (let si = 0; si < sections.length; si++) {
    if (!sections[si].blocks.some(b => b !== 0)) continue;
    
    // Unnamed compound (list element)
    writeByte(buf, 'Y', si);
    writeByteArray(buf, 'Blocks', Array.from(sections[si].blocks));
    writeByteArray(buf, 'Data', Array.from(sections[si].data));
    writeByteArray(buf, 'SkyLight', new Array(2048).fill(0xFF));
    writeByteArray(buf, 'BlockLight', new Array(2048).fill(0));
    writeEnd(buf); // end section compound
  }
  
  writeEnd(buf); // end Level
  writeEnd(buf); // end root
  
  return new Uint8Array(buf);
}

function createLevelDat(worldName: string): Uint8Array {
  const buf: number[] = [];
  
  writeTagHeader(buf, 10, ''); // root compound
  writeTagHeader(buf, 10, 'Data'); // Data compound
  
  writeInt(buf, 'version', 19133); // 1.12.2
  writeLong(buf, 'RandomSeed', BigInt(0));
  writeString(buf, 'LevelName', worldName);
  writeInt(buf, 'generatorVersion', 0);
  writeInt(buf, 'generatorName', 0); // default
  writeLong(buf, 'LastPlayed', BigInt(Math.floor(Date.now())));
  writeLong(buf, 'SizeOnDisk', BigInt(0));
  writeLong(buf, 'Time', BigInt(0));
  
  writeEnd(buf); // end Data
  writeEnd(buf); // end root
  
  const nbt = new Uint8Array(buf);
  const compressed = deflate(nbt);
  const result = new Uint8Array(5 + compressed.length);
  const length = compressed.length + 1;
  result[0] = (length >> 24) & 0xFF;
  result[1] = (length >> 16) & 0xFF;
  result[2] = (length >> 8) & 0xFF;
  result[3] = length & 0xFF;
  result[4] = 2; // zlib
  result.set(compressed, 5);
  return result;
}

// NBT encoding helpers (big-endian)
function writeTagHeader(buf: number[], type: number, name: string) {
  buf.push(type);
  writeBE16(buf, name.length);
  for (let i = 0; i < name.length; i++) {
    buf.push(name.charCodeAt(i));
  }
}

function writeEnd(buf: number[]) {
  buf.push(0); // TAG_End
}

function writeByte(buf: number[], name: string, value: number) {
  writeTagHeader(buf, 1, name);
  buf.push(value & 0xFF);
}

function writeInt(buf: number[], name: string, value: number) {
  writeTagHeader(buf, 3, name);
  writeBE32(buf, value);
}

function writeLong(buf: number[], name: string, value: bigint) {
  writeTagHeader(buf, 4, name);
  writeBE64(buf, value);
}

function writeString(buf: number[], name: string, value: string) {
  writeTagHeader(buf, 8, name);
  writeBE16(buf, value.length);
  for (let i = 0; i < value.length; i++) {
    buf.push(value.charCodeAt(i));
  }
}

function writeByteArray(buf: number[], name: string, value: number[]) {
  writeTagHeader(buf, 7, name);
  writeBE32(buf, value.length);
  for (const v of value) {
    buf.push(v & 0xFF);
  }
}

function writeIntArray(buf: number[], name: string, value: number[]) {
  writeTagHeader(buf, 11, name);
  writeBE32(buf, value.length);
  for (const v of value) {
    writeBE32(buf, v);
  }
}

function writeList(buf: number[], name: string, elemType: number, length: number) {
  writeTagHeader(buf, 9, name);
  buf.push(elemType);
  writeBE32(buf, length);
}

function writeBE16(buf: number[], v: number) {
  buf.push((v >> 8) & 0xFF);
  buf.push(v & 0xFF);
}

function writeBE32(buf: number[], v: number) {
  buf.push((v >> 24) & 0xFF);
  buf.push((v >> 16) & 0xFF);
  buf.push((v >> 8) & 0xFF);
  buf.push(v & 0xFF);
}

function writeBE64(buf: number[], v: bigint) {
  for (let i = 7; i >= 0; i--) {
    buf.push(Number((v >> BigInt(i * 8)) & BigInt(0xFF)));
  }
}

