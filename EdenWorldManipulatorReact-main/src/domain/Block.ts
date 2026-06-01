import { BlockType } from './BlockTypes';
import { Painting } from './Paintings';

export type Block = {
  blockType: BlockType;
  painting: Painting;
  x: number;
  y: number;
  z: number;
};

