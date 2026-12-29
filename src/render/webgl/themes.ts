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
    skyZenith: '#64AEE0',
    skyMid: '#96CCF0',
    skyHorizon: '#CBE5F4',
    skyBottom: '#B5D7EB',
    fogColor: '#C5E1F2',
    cloudColor: '#FFFFFF',
    cloudEmissive: '#D8EAF6',
    hemiSky: '#FFFBF0',
    hemiGround: '#7B93AC',
    sunColor: '#FFF2D6',
    sunIntensity: 1.25,
    rimColor: '#FFE5B4',
    turfTop: '#76B066',
    turfLip: '#5A9150',
    earthUpper: '#B57F52',
    earthLower: '#8F603C',
    rockColor: '#9AA5AE',
    paverMain: '#E2D4BC',
    paverInner: '#D6C5A7',
    paverGrout: 'rgba(105, 86, 66, 0.34)',
    waterColor: '#66B4C4',
    waterFoam: '#EBF8FA',
    bridgeWood: '#B58152',
    bridgeTrim: '#8A5D38',
    treeTrunk: '#8F6344',
    treeLeafDark: '#5A9B52',
    treeLeafLight: '#7EC067',
    treeStyle: 'round',
    flowerColors: ['#FFF8EB', '#F5D86B', '#F0B392', '#8ECAE8'],
    goalLightColor: '#FFD670',
    ambientParticle: 'motes',
    ambientParticleColor: '#FFF7DA',
    uiAccent: '#64AEE0',
  },
  beach: {
    id: 'beach',
    name: 'Sunlit Cove',
    skyZenith: '#56AEE6',
    skyMid: '#8FD1F4',
    skyHorizon: '#C8EAF8',
    skyBottom: '#A6D7EE',
    fogColor: '#C2E4F5',
    cloudColor: '#FFFFFF',
    cloudEmissive: '#DCF0FA',
    hemiSky: '#FFFDF2',
    hemiGround: '#9E9B84',
    sunColor: '#FFF5D8',
    sunIntensity: 1.32,
    rimColor: '#FFE8B0',
    turfTop: '#E5CFA0', // Warm golden sand
    turfLip: '#CCA972',
    earthUpper: '#C49A68',
    earthLower: '#9E774E',
    rockColor: '#B5ADA2',
    paverMain: '#E8D9BF', // Bleached boardwalk / sandstone
    paverInner: '#DCC9A8',
    paverGrout: 'rgba(130, 102, 68, 0.32)',
    waterColor: '#4EBAD0',
    waterFoam: '#F0FCFE',
    bridgeWood: '#C9A477',
    bridgeTrim: '#9C7B53',
    treeTrunk: '#A3774E',
    treeLeafDark: '#5CA65A',
    treeLeafLight: '#82C96E',
    treeStyle: 'palm',
    flowerColors: ['#FFF6E4', '#F4C58D', '#8CE0EB', '#F5B5A2'],
    goalLightColor: '#FFE08A',
    ambientParticle: 'motes',
    ambientParticleColor: '#FFF8DF',
    uiAccent: '#4EBAD0',
  },
  cherry: {
    id: 'cherry',
    name: 'Blossom Shrine',
    skyZenith: '#7FB4E2',
    skyMid: '#B5D5F2',
    skyHorizon: '#E3DFF4',
    skyBottom: '#C8CCE6',
    fogColor: '#DFDCF0',
    cloudColor: '#FFF9FC',
    cloudEmissive: '#EEDDF0',
    hemiSky: '#FFF5FA',
    hemiGround: '#8D869E',
    sunColor: '#FFF0E4',
    sunIntensity: 1.22,
    rimColor: '#FFD6E6',
    turfTop: '#72A86E',
    turfLip: '#568B56',
    earthUpper: '#9D755C',
    earthLower: '#7A5745',
    rockColor: '#9EA3AE',
    paverMain: '#E4DDD3', // Pale stone courtyard
    paverInner: '#D7CEC2',
    paverGrout: 'rgba(98, 92, 98, 0.30)',
    waterColor: '#6EB3C9',
    waterFoam: '#F6FAFC',
    bridgeWood: '#B56358', // Muted lacquer cedar
    bridgeTrim: '#7D3E38',
    treeTrunk: '#6E5049',
    treeLeafDark: '#E395B4',
    treeLeafLight: '#F7C2D6',
    treeStyle: 'sakura',
    flowerColors: ['#FAD0E0', '#FFF8FA', '#F2A7C3', '#F5E09C'],
    goalLightColor: '#FFD6A5',
    ambientParticle: 'petals',
    ambientParticleColor: '#F8BDD4',
    uiAccent: '#D988A8',
  },
  winter: {
    id: 'winter',
    name: 'Frost Peak',
    skyZenith: '#6599CB',
    skyMid: '#9CC2E4',
    skyHorizon: '#CEE0F0',
    skyBottom: '#B0CAE0',
    fogColor: '#C8DCED',
    cloudColor: '#F8FCFF',
    cloudEmissive: '#D6E8F7',
    hemiSky: '#F4FAFF',
    hemiGround: '#7B92AA',
    sunColor: '#FFF6E8',
    sunIntensity: 1.2,
    rimColor: '#D6F0FF',
    turfTop: '#E8F1F8', // Soft crisp snow
    turfLip: '#C6DAE9',
    earthUpper: '#809BB4', // Slate-blue alpine cliff
    earthLower: '#607B94',
    rockColor: '#A9C2D6',
    paverMain: '#D5E0EA', // Frosted stone
    paverInner: '#C4D2E0',
    paverGrout: 'rgba(84, 106, 128, 0.32)',
    waterColor: '#82BBD8', // Glacier pond
    waterFoam: '#F4FBFF',
    bridgeWood: '#8E7360',
    bridgeTrim: '#634E40',
    treeTrunk: '#6D5544',
    treeLeafDark: '#4D7D6E',
    treeLeafLight: '#73A694',
    treeStyle: 'pine',
    flowerColors: ['#FFFFFF', '#C6ECFF', '#E8F6FF', '#FCE09B'],
    goalLightColor: '#FFE18C',
    ambientParticle: 'snow',
    ambientParticleColor: '#FFFFFF',
    uiAccent: '#6599CB',
  },
  halloween: {
    id: 'halloween',
    name: 'Harvest Hollow',
    skyZenith: '#4C4678', // Cozy twilight plum-indigo (warm storybook dusk, never pitch black!)
    skyMid: '#7D5C82',
    skyHorizon: '#C0837E',
    skyBottom: '#8C6279',
    fogColor: '#A9787E',
    cloudColor: '#E5BFA8',
    cloudEmissive: '#8D667B',
    hemiSky: '#FFDAB8',
    hemiGround: '#544663',
    sunColor: '#FFC98A',
    sunIntensity: 1.15,
    rimColor: '#FFB366',
    turfTop: '#7C884C', // Muted autumn moss-olive
    turfLip: '#5D6938',
    earthUpper: '#7B5A4C',
    earthLower: '#583F38',
    rockColor: '#7E7B8A',
    paverMain: '#CFC2B2', // Warm twilight cobbles
    paverInner: '#BFB09E',
    paverGrout: 'rgba(65, 52, 58, 0.36)',
    waterColor: '#5B8796',
    waterFoam: '#D6E8EC',
    bridgeWood: '#8A6247',
    bridgeTrim: '#5C3F2D',
    treeTrunk: '#59423B',
    treeLeafDark: '#C97334',
    treeLeafLight: '#EB9E46',
    treeStyle: 'autumn',
    flowerColors: ['#F5A542', '#FFD670', '#D986B5', '#FFF0C9'],
    goalLightColor: '#FFB84D',
    ambientParticle: 'fireflies',
    ambientParticleColor: '#FFE07A',
    uiAccent: '#8E6288',
  },
};
