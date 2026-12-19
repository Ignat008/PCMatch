export type GpuPart = {
  id: string;
  name: string;
  shortName: string;
  brand: 'NVIDIA' | 'AMD' | 'Intel';
  year: number;
  vram: string;
  pcie: string;
  tdp: number;
  priceUah: number;
  estimated: boolean;
};

export type CpuPart = {
  id: string;
  name: string;
  shortName: string;
  brand: 'AMD' | 'Intel';
  socket: string;
  ramType: string;
  cores: string;
  tdp: number;
  needsBiosCheck: boolean;
  pcie: string;
  priceUah: number;
  estimated: boolean;
};

export type MotherboardPart = {
  id: string;
  name: string;
  shortName: string;
  brand: 'AMD' | 'Intel';
  socket: string;
  ramType: string;
  formFactor: string;
  pcieGen: string;
  priceUah: number;
  estimated: boolean;
};

export const gpuParts: GpuPart[];
export const cpuParts: CpuPart[];
export const motherboardParts: MotherboardPart[];
