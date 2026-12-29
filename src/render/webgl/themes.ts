import type { BiomeId } from '../../core/types.ts';

export interface BiomePalette {
  readonly id: BiomeId;
  readonly name: string;
  readonly skyZenith: string;
  readonly skyMid: string;
  readonly skyHorizon: string;
  readonly skyBottom: string; // Deepened slightly so waterfalls & bottom controls never wash out
  readonly fogColor: string;
  readonly cloudColor: string;
  readonly cloudEmissive: string;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly rimColor: string;
  readonly turfTop: string;
  readonly turfLip: string;
  readonly earthUpper: string;
  readonly earthLower: string;
  readonly rockColor: string;
  readonly paverMain: string;
  readonly paverInner: string;
  readonly paverGrout: string;
  readonly waterColor: string;
  readonly waterFoam: string;
  readonly bridgeWood: string;
  readonly bridgeTrim: string;
  readonly treeTrunk: string;
  readonly treeLeafDark: string;
  readonly treeLeafLight: string;
  readonly treeStyle: 'round' | 'palm' | 'sakura' | 'pine' | 'autumn';
  readonly flowerColors: readonly string[];
  readonly goalLightColor: string;
  readonly ambientParticle: 'none' | 'petals' | 'snow' | 'fireflies' | 'motes';
  readonly ambientParticleColor: string;
  readonly uiAccent: string;
}

/**
 * 5 cohesive storybook biome palettes with moderated environment saturation
 * so bold glazed ceramic puzzle blocks & the Frog/Sprout hero always read clearly.
 */
export const BIOME_THEMES: Record<BiomeId, BiomePalette> = {
  default: {
    id: 'default',
    name: 'Sky-Garden Meadow',
    skyZenith: '#46A4EB',
    skyMid: '#82C8F8',
    skyHorizon: '#C4E8FF',
    skyBottom: '#A6D7F8',
    fogColor: '#BCE4FC',
    cloudColor: '#FFFFFF',
    cloudEmissive: '#E4F3FF',
    hemiSky: '#FFFDF6',
    hemiGround: '#98B5CE',
    sunColor: '#FFF6DF',
    sunIntensity: 1.9,
    rimColor: '#FFEAB8',
    turfTop: '#72CD56',
    turfLip: '#52AB3E',
    earthUpper: '#C48854',
    earthLower: '#9C663B',
    rockColor: '#A4B2BD',
    paverMain: '#EFE0C4',
    paverInner: '#E2CEAA',
    paverGrout: 'rgba(115, 92, 68, 0.30)',
    waterColor: '#42C6E2',
    waterFoam: '#F2FDFF',
    bridgeWood: '#C48A54',
    bridgeTrim: '#966338',
    treeTrunk: '#996844',
    treeLeafDark: '#4AB246',
    treeLeafLight: '#7AD85B',
    treeStyle: 'round',
    flowerColors: ['#FFFFFF', '#FFE066', '#FF9F87', '#7FD4FF'],
    goalLightColor: '#FFDC66',
    ambientParticle: 'motes',
    ambientParticleColor: '#FFF8D8',
    uiAccent: '#4AA4EB',
  },
  beach: {
    id: 'beach',
    name: 'Sunlit Cove',
    skyZenith: '#38A2EC',
    skyMid: '#78CBF8',
    skyHorizon: '#C0ECFF',
    skyBottom: '#98D8F5',
    fogColor: '#BAE8FC',
    cloudColor: '#FFFFFF',
    cloudEmissive: '#E6F6FF',
    hemiSky: '#FFFDF5',
    hemiGround: '#B2AE92',
    sunColor: '#FFF7DC',
    sunIntensity: 1.98,
    rimColor: '#FFEBAD',
    turfTop: '#F2DA9F', // Warm golden sand
    turfLip: '#DAB470',
    earthUpper: '#D1A168',
    earthLower: '#AA7D4C',
    rockColor: '#C2B9AC',
    paverMain: '#F2E3C6',
    paverInner: '#E6D2AE',
    paverGrout: 'rgba(135, 106, 68, 0.28)',
    waterColor: '#30CCE4',
    waterFoam: '#F4FEFF',
    bridgeWood: '#D4AC78',
    bridgeTrim: '#A88254',
    treeTrunk: '#AE7D4E',
    treeLeafDark: '#4EB852',
    treeLeafLight: '#80DC66',
    treeStyle: 'palm',
    flowerColors: ['#FFF8E6', '#FFC878', '#78EAFA', '#FFAD96'],
    goalLightColor: '#FFE47A',
    ambientParticle: 'motes',
    ambientParticleColor: '#FFF8DF',
    uiAccent: '#30CCE4',
  },
  cherry: {
    id: 'cherry',
    name: 'Blossom Shrine',
    skyZenith: '#6CAEEA',
    skyMid: '#AAD2F8',
    skyHorizon: '#E4E2FC',
    skyBottom: '#C8CEF0',
    fogColor: '#DFDFFA',
    cloudColor: '#FFF9FD',
    cloudEmissive: '#F5E4F5',
    hemiSky: '#FFF6FB',
    hemiGround: '#A298B5',
    sunColor: '#FFF2E6',
    sunIntensity: 1.85,
    rimColor: '#FFD6EA',
    turfTop: '#6EC266',
    turfLip: '#4FA24E',
    earthUpper: '#AC7D60',
    earthLower: '#875D48',
    rockColor: '#ABB1BE',
    paverMain: '#EEE7DC',
    paverInner: '#E2D8CA',
    paverGrout: 'rgba(104, 96, 104, 0.28)',
    waterColor: '#56C2DC',
    waterFoam: '#F8FCFF',
    bridgeWood: '#CA685C',
    bridgeTrim: '#8E413A',
    treeTrunk: '#78544B',
    treeLeafDark: '#F08DB5',
    treeLeafLight: '#FFC2DC',
    treeStyle: 'sakura',
    flowerColors: ['#FFD2E6', '#FFFFFF', '#FA9EC4', '#FFE694'],
    goalLightColor: '#FFD99E',
    ambientParticle: 'petals',
    ambientParticleColor: '#FFBDD9',
    uiAccent: '#E882AC',
  },
  winter: {
    id: 'winter',
    name: 'Frost Peak',
    skyZenith: '#5096D8',
    skyMid: '#8CC2EE',
    skyHorizon: '#CCE6FA',
    skyBottom: '#A6D0EC',
    fogColor: '#C4E2F6',
    cloudColor: '#FFFFFF',
    cloudEmissive: '#E2F2FF',
    hemiSky: '#F6FBFF',
    hemiGround: '#8FAAC4',
    sunColor: '#FFF8EB',
    sunIntensity: 1.85,
    rimColor: '#D6F2FF',
    turfTop: '#F0F7FD',
    turfLip: '#C8E0F2',
    earthUpper: '#86A5C2',
    earthLower: '#6483A1',
    rockColor: '#B4CEE2',
    paverMain: '#DEEAF4',
    paverInner: '#CCDCEB',
    paverGrout: 'rgba(88, 112, 136, 0.28)',
    waterColor: '#66C4E8',
    waterFoam: '#F6FDFF',
    bridgeWood: '#9A7C66',
    bridgeTrim: '#6E5645',
    treeTrunk: '#765A46',
    treeLeafDark: '#448C78',
    treeLeafLight: '#6EC2A8',
    treeStyle: 'pine',
    flowerColors: ['#FFFFFF', '#BCEEFF', '#E8F7FF', '#FFE38C'],
    goalLightColor: '#FFE480',
    ambientParticle: 'snow',
    ambientParticleColor: '#FFFFFF',
    uiAccent: '#5096D8',
  },
  halloween: {
    id: 'halloween',
    name: 'Harvest Hollow',
    skyZenith: '#4E4484',
    skyMid: '#865C92',
    skyHorizon: '#D48882',
    skyBottom: '#986484',
    fogColor: '#BA7E86',
    cloudColor: '#F0C8B0',
    cloudEmissive: '#9E6E88',
    hemiSky: '#FFE0C0',
    hemiGround: '#665278',
    sunColor: '#FFD08E',
    sunIntensity: 1.75,
    rimColor: '#FFB866',
    turfTop: '#869A4C',
    turfLip: '#647636',
    earthUpper: '#8A6352',
    earthLower: '#63463C',
    rockColor: '#8B8698',
    paverMain: '#DCD0BE',
    paverInner: '#CCBFA9',
    paverGrout: 'rgba(70, 56, 62, 0.34)',
    waterColor: '#5698AC',
    waterFoam: '#DFF0F5',
    bridgeWood: '#9A6C4C',
    bridgeTrim: '#6A4732',
    treeTrunk: '#644940',
    treeLeafDark: '#E07C32',
    treeLeafLight: '#FFAC46',
    treeStyle: 'autumn',
    flowerColors: ['#FFAC3E', '#FFDC6B', '#EA8AC0', '#FFF2CC'],
    goalLightColor: '#FFC04D',
    ambientParticle: 'fireflies',
    ambientParticleColor: '#FFE478',
    uiAccent: '#9A6494',
  },
};
