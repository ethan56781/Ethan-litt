// Placeholder for ported manipulation logic.
// The C# version mutates byte arrays representing chunks, block types, and paintings.
// We will port those routines incrementally; for now this file holds the shape.

export type ManipulationName =
  | 'Generate Random Trees'
  | 'Create Ocean'
  | 'Lower or Raise'
  | 'Bedrock World'
  | 'Move Area Horizontally'
  | 'Rotate and Move'
  | 'Winterize'
  | 'Block and Color Change'
  | 'Block Change'
  | 'Color Change'
  | 'Remove Dirt,Stone,Grass'
  | 'Add Land'
  | 'Erase';

export type ManipulationRequest = {
  name: ManipulationName;
  // add selection rectangles, Z ranges, block/paint choices, density, rotation, etc.
};

export function applyManipulation(bytes: Uint8Array, request: ManipulationRequest): Uint8Array {
  // TODO: port C# logic from Manipulator.Manipulate and its helpers.
  console.warn('applyManipulation is not yet implemented', request.name);
  return new Uint8Array(bytes);
}

