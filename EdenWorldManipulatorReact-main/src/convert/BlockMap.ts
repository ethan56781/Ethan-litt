// Maps Eden block types to Minecraft 1.12 block IDs and metadata
// Based on EdenToMC/BlockMap.cpp

export function mapEdenToMinecraft(
  edenId: number,
  edenColor: number
): { id: number; data: number; place: boolean } {
  if (edenId <= 0) return { id: 0, data: 0, place: false }; // air

  // Block type to Minecraft mapping
  const blockMap: Record<number, { id: number; data: number }> = {
    1: { id: 7, data: 0 }, // TYPE_BEDROCK -> Bedrock
    2: { id: 1, data: 0 }, // TYPE_STONE -> Stone
    3: { id: 3, data: 0 }, // TYPE_DIRT -> Dirt
    4: { id: 24, data: 2 }, // TYPE_SAND -> Smooth Sandstone
    5: { id: 18, data: 0 }, // TYPE_LEAVES -> Oak Leaves
    6: { id: 17, data: 0 }, // TYPE_TREE -> Oak Log
    7: { id: 5, data: 0 }, // TYPE_WOOD -> Oak Planks
    8: { id: 2, data: 0 }, // TYPE_GRASS -> Grass Block
    9: { id: 46, data: 0 }, // TYPE_TNT -> TNT
    10: { id: 4, data: 0 }, // TYPE_DARK_STONE -> Cobblestone
    11: { id: 2, data: 0 }, // TYPE_GRASS2 -> Grass Block
    12: { id: 2, data: 0 }, // TYPE_GRASS3 -> Grass Block
    13: { id: 45, data: 0 }, // TYPE_BRICK -> Bricks
    14: { id: 98, data: 0 }, // TYPE_COBBLESTONE -> Stone Bricks
    15: { id: 1, data: 5 }, // TYPE_ICE -> Andesite
    16: { id: 155, data: 1 }, // TYPE_CRYSTAL -> Chiseled Quartz
    17: { id: 173, data: 0 }, // TYPE_TRAMPOLINE -> Coal Block
    18: { id: 5, data: 3 }, // TYPE_LADDER -> Jungle Planks
    19: { id: 35, data: 0 }, // TYPE_CLOUD -> White Wool
    20: { id: 9, data: 0 }, // TYPE_WATER -> Water
    21: { id: 85, data: 0 }, // TYPE_WEAVE -> Oak Fence
    22: { id: 48, data: 0 }, // TYPE_VINE -> Mossy Cobblestone
    23: { id: 89, data: 0 }, // TYPE_LAVA -> Glowstone
    56: { id: 112, data: 0 }, // TYPE_SHINGLE -> Nether Brick
    57: { id: 155, data: 0 }, // TYPE_GRADIENT -> Block of Quartz
    58: { id: 20, data: 0 }, // TYPE_GLASS -> Glass
    59: { id: 9, data: 0 }, // TYPE_WATER3 -> Water
    60: { id: 9, data: 0 }, // TYPE_WATER2 -> Water
    61: { id: 9, data: 0 }, // TYPE_WATER1 -> Water
    62: { id: 89, data: 0 }, // TYPE_LAVA3 -> Glowstone
    63: { id: 89, data: 0 }, // TYPE_LAVA2 -> Glowstone
    64: { id: 89, data: 0 }, // TYPE_LAVA1 -> Glowstone
    66: { id: 64, data: 0 }, // TYPE_DOOR1 -> Oak Door
    67: { id: 64, data: 0 }, // TYPE_DOOR2 -> Oak Door
    68: { id: 64, data: 0 }, // TYPE_DOOR3 -> Oak Door
    69: { id: 64, data: 0 }, // TYPE_DOOR4 -> Oak Door
    72: { id: 169, data: 0 }, // TYPE_LIGHTBOX -> Sea Lantern
    73: { id: 38, data: 0 }, // TYPE_FLOWER -> Poppy
    74: { id: 42, data: 0 }, // TYPE_STEEL -> Block of Iron
  };

  // Ramp mappings (stairs)
  const rampMap: Record<number, { id: number; baseData: number }> = {
    24: { id: 67, data: 1 }, // TYPE_STONE_RAMP1 -> Cobblestone Stairs
    25: { id: 67, data: 0 }, // TYPE_STONE_RAMP2
    26: { id: 67, data: 3 }, // TYPE_STONE_RAMP3
    27: { id: 67, data: 2 }, // TYPE_STONE_RAMP4
    28: { id: 53, data: 1 }, // TYPE_WOOD_RAMP1 -> Oak Stairs
    29: { id: 53, data: 0 }, // TYPE_WOOD_RAMP2
    30: { id: 53, data: 3 }, // TYPE_WOOD_RAMP3
    31: { id: 53, data: 2 }, // TYPE_WOOD_RAMP4
    32: { id: 114, data: 1 }, // TYPE_SHINGLE_RAMP1 -> Nether Brick Stairs
    33: { id: 114, data: 0 }, // TYPE_SHINGLE_RAMP2
    34: { id: 114, data: 3 }, // TYPE_SHINGLE_RAMP3
    35: { id: 114, data: 2 }, // TYPE_SHINGLE_RAMP4
    36: { id: 156, data: 1 }, // TYPE_ICE_RAMP1 -> Quartz Stairs
    37: { id: 156, data: 0 }, // TYPE_ICE_RAMP2
    38: { id: 156, data: 3 }, // TYPE_ICE_RAMP3
    39: { id: 156, data: 2 }, // TYPE_ICE_RAMP4
  };

  // Side mappings (walls/fences)
  const sideMap: Record<number, { id: number; data: number }> = {
    40: { id: 139, data: 0 }, // TYPE_STONE_SIDE1 -> Cobblestone Wall
    41: { id: 139, data: 0 }, // TYPE_STONE_SIDE2
    42: { id: 139, data: 0 }, // TYPE_STONE_SIDE3
    43: { id: 139, data: 0 }, // TYPE_STONE_SIDE4
    44: { id: 85, data: 0 }, // TYPE_WOOD_SIDE1 -> Oak Fence
    45: { id: 85, data: 0 }, // TYPE_WOOD_SIDE2
    46: { id: 85, data: 0 }, // TYPE_WOOD_SIDE3
    47: { id: 85, data: 0 }, // TYPE_WOOD_SIDE4
    48: { id: 139, data: 0 }, // TYPE_SHINGLE_SIDE1 -> Cobblestone Wall
    49: { id: 139, data: 0 }, // TYPE_SHINGLE_SIDE2
    50: { id: 139, data: 0 }, // TYPE_SHINGLE_SIDE3
    51: { id: 139, data: 0 }, // TYPE_SHINGLE_SIDE4
    52: { id: 139, data: 0 }, // TYPE_ICE_SIDE1 -> Cobblestone Wall
    53: { id: 139, data: 0 }, // TYPE_ICE_SIDE2
    54: { id: 139, data: 0 }, // TYPE_ICE_SIDE3
    55: { id: 139, data: 0 }, // TYPE_ICE_SIDE4
  };

  // Check ramps
  if (rampMap[edenId]) {
    const ramp = rampMap[edenId];
    return { id: ramp.id, data: ramp.baseData, place: true };
  }

  // Check sides
  if (sideMap[edenId]) {
    const side = sideMap[edenId];
    return { id: side.id, data: side.data, place: true };
  }

  // Check regular blocks
  if (blockMap[edenId]) {
    const block = blockMap[edenId];
    return { id: block.id, data: block.data, place: true };
  }

  // Fallback to stone
  return { id: 1, data: 0, place: true };
}

