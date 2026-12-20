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

export type RamPart = {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  memoryType: string;
  capacity: string;
  speed: string;
  priceUah: number;
  estimated: boolean;
};

export type StoragePart = {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  storageType: string;
  capacity: string;
  interfaceType: string;
  priceUah: number;
  estimated: boolean;
};

export type PsuPart = {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  wattage: string;
  efficiency: string;
  modular: string;
  priceUah: number;
  estimated: boolean;
};

export type CasePart = {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  formFactor: string;
  gpuLength: string;
  radiatorSupport: string;
  priceUah: number;
  estimated: boolean;
};

export type CoolingPart = {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  coolingType: string;
  socketSupport: string;
  height: string;
  priceUah: number;
  estimated: boolean;
};

export const ramParts: RamPart[];
export const storageParts: StoragePart[];
export const psuParts: PsuPart[];
export const caseParts: CasePart[];
export const coolingParts: CoolingPart[];
