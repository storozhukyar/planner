export type ColorPaletteThemeId =
  | 'alpine_horizon'
  | 'studio_terracotta'
  | 'teal_botanical'
  | 'ficus_rose'
  | 'coastal_gold'
  | 'winter_pastel'
  | 'crane_gold'
  | 'arctic_astronaut'
  | 'caesar_burgundy'
  | 'ocean_waves'
  | 'espresso_blueberry';

export type LegacyDesignTheme = 'minimal' | 'editorial' | 'classic';
export type DesignTheme = LegacyDesignTheme | ColorPaletteThemeId;

export interface ThemeColorOverrides {
  primaryHex?: string;
  chartAccentHex?: string;
}

export interface PaletteModeTokens {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryHover: string;
  primaryForeground: string;
  primaryInk: string;
  accent: string;
  accentForeground: string;
  sidebar: string;
  sidebarForeground: string;
  sidebarMutedForeground: string;
  sidebarBorder: string;
  sidebarAccent: string;
  sidebarAccentForeground: string;
  chartPrimary: string;
  chartSecondary: string;
  chartTertiary: string;
  chartGrid: string;
  shellFrom: string;
  shellVia: string;
  shellTo: string;
}

export interface ColorPalettePreset {
  id: DesignTheme;
  isCuratedPalette: boolean;
  recommendedMode: 'light' | 'dark';
  nameUk: string;
  nameEn: string;
  subtitleUk: string;
  subtitleEn: string;
  swatches: { hex: string; label?: string }[];
  light: PaletteModeTokens;
  dark: PaletteModeTokens;
}

export const COLOR_PALETTE_PRESETS: ColorPalettePreset[] = [
  {
    id: 'alpine_horizon',
    isCuratedPalette: true,
    recommendedMode: 'light',
    nameUk: 'Альпійський горизонт',
    nameEn: 'Alpine Horizon',
    subtitleUk: 'Глибокий нічний флот, небесний кобальт та чистий сніжний інтерфейс',
    subtitleEn: 'Deep midnight sidebar, crisp sky cobalt & clean snow canvas',
    swatches: [
      { hex: '#0B162C', label: 'Midnight Navy' },
      { hex: '#1D6CF2', label: 'Cobalt Blue' },
      { hex: '#60A5FA', label: 'Alpine Sky' },
      { hex: '#F3F6FB', label: 'Glacier Mist' },
      { hex: '#10B981', label: 'Pine Emerald' },
      { hex: '#F59E0B', label: 'Sunrise Amber' },
    ],
    light: {
      background: '#F3F6FB',
      foreground: '#0F172A',
      card: '#FFFFFF',
      cardForeground: '#0F172A',
      muted: '#E8EFF8',
      mutedForeground: '#475569',
      border: '#DCE5F2',
      primary: '#1D6CF2',
      primaryHover: '#1558CE',
      primaryForeground: '#FFFFFF',
      primaryInk: '#1558CE',
      accent: '#E6F0FE',
      accentForeground: '#1558CE',
      sidebar: '#0B162C',
      sidebarForeground: '#F1F5F9',
      sidebarMutedForeground: '#94A3B8',
      sidebarBorder: '#1A2942',
      sidebarAccent: '#1D6CF2',
      sidebarAccentForeground: '#FFFFFF',
      chartPrimary: '#1D6CF2',
      chartSecondary: '#10B981',
      chartTertiary: '#F59E0B',
      chartGrid: '#DCE5F2',
      shellFrom: '#0B162C',
      shellVia: '#15325E',
      shellTo: '#60A5FA',
    },
    dark: {
      background: '#08101F',
      foreground: '#F1F5F9',
      card: '#0F1B31',
      cardForeground: '#F1F5F9',
      muted: '#172744',
      mutedForeground: '#9FB1CA',
      border: '#1E3254',
      primary: '#4E8FF8',
      primaryHover: '#3B7EEB',
      primaryForeground: '#08101F',
      primaryInk: '#7FB2FA',
      accent: '#172C52',
      accentForeground: '#BFD9FD',
      sidebar: '#060D1A',
      sidebarForeground: '#F1F5F9',
      sidebarMutedForeground: '#8FA4C2',
      sidebarBorder: '#162540',
      sidebarAccent: '#1D6CF2',
      sidebarAccentForeground: '#FFFFFF',
      chartPrimary: '#4E8FF8',
      chartSecondary: '#34D399',
      chartTertiary: '#FBBF24',
      chartGrid: '#1E3254',
      shellFrom: '#060D1A',
      shellVia: '#11254A',
      shellTo: '#3B7EEB',
    },
  },
  {
    id: 'studio_terracotta',
    isCuratedPalette: true,
    recommendedMode: 'light',
    nameUk: 'Студійна теракота і флот',
    nameEn: 'Studio Navy & Sand',
    subtitleUk: 'Північний флот, петроль, теплий крем, охра й теракота',
    subtitleEn: 'Midnight navy, petrol teal, warm ivory, ochre & terracotta',
    swatches: [
      { hex: '#132B40', label: 'Navy' },
      { hex: '#2D6C8E', label: 'Petrol' },
      { hex: '#7FA3B0', label: 'Mist' },
      { hex: '#F5F2EB', label: 'Ivory' },
      { hex: '#DE9236', label: 'Ochre' },
      { hex: '#B84A24', label: 'Rust' },
    ],
    light: {
      background: '#F4F1EA',
      foreground: '#132B40',
      card: '#FCFBF8',
      cardForeground: '#132B40',
      muted: '#EAE5DA',
      mutedForeground: '#4A5F70',
      border: '#DFD9CB',
      primary: '#132B40',
      primaryHover: '#0E2030',
      primaryForeground: '#FFFFFF',
      primaryInk: '#132B40',
      accent: '#E8EFF2',
      accentForeground: '#132B40',
      sidebar: '#F8F6F0',
      sidebarForeground: '#132B40',
      sidebarMutedForeground: '#4A5F70',
      sidebarBorder: '#DFD9CB',
      sidebarAccent: '#132B40',
      sidebarAccentForeground: '#FFFFFF',
      chartPrimary: '#132B40',
      chartSecondary: '#2D6C8E',
      chartTertiary: '#DE9236',
      chartGrid: '#DFD9CB',
      shellFrom: '#0B1D2D',
      shellVia: '#132B40',
      shellTo: '#2D6C8E',
    },
    dark: {
      background: '#081826',
      foreground: '#EEF2F5',
      card: '#0F2436',
      cardForeground: '#EEF2F5',
      muted: '#17324A',
      mutedForeground: '#9EB4C2',
      border: '#1E3D57',
      primary: '#D4E1E6',
      primaryHover: '#C1D3DA',
      primaryForeground: '#081826',
      primaryInk: '#D4E1E6',
      accent: '#17324A',
      accentForeground: '#EEF2F5',
      sidebar: '#0B1D2D',
      sidebarForeground: '#EEF2F5',
      sidebarMutedForeground: '#9EB4C2',
      sidebarBorder: '#1E3D57',
      sidebarAccent: '#D4E1E6',
      sidebarAccentForeground: '#081826',
      chartPrimary: '#7FA3B0',
      chartSecondary: '#DE9236',
      chartTertiary: '#B84A24',
      chartGrid: '#1E3D57',
      shellFrom: '#081826',
      shellVia: '#0F2436',
      shellTo: '#2D6C8E',
    },
  },
  {
    id: 'teal_botanical',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Смарагдове скло',
    nameEn: 'Emerald Apothecary',
    subtitleUk: 'Мʼятний шавлій, бірюза і глибокий емеральд',
    subtitleEn: 'Sage mint, peacock teal & deep emerald glass',
    swatches: [
      { hex: '#A9C0A4', label: 'Sage Mint' },
      { hex: '#308C99', label: 'Peacock Teal' },
      { hex: '#096D65', label: 'Deep Emerald' },
      { hex: '#253A35', label: 'Pine Shadow' },
      { hex: '#1F1D1E', label: 'Obsidian' },
    ],
    light: {
      background: '#F3F6F4',
      foreground: '#1F1D1E',
      card: '#FFFFFF',
      cardForeground: '#1F1D1E',
      muted: '#E6EEE9',
      mutedForeground: '#465A54',
      border: '#D1DED6',
      primary: '#096D65',
      primaryHover: '#075650',
      primaryForeground: '#FFFFFF',
      primaryInk: '#096D65',
      accent: '#E1F0EE',
      accentForeground: '#096D65',
      sidebar: '#FAFDFB',
      sidebarForeground: '#1F1D1E',
      sidebarMutedForeground: '#465A54',
      sidebarBorder: '#D1DED6',
      sidebarAccent: '#E1F0EE',
      sidebarAccentForeground: '#096D65',
      chartPrimary: '#096D65',
      chartSecondary: '#308C99',
      chartTertiary: '#A9C0A4',
      chartGrid: '#D1DED6',
      shellFrom: '#1F1D1E',
      shellVia: '#253A35',
      shellTo: '#096D65',
    },
    dark: {
      background: '#151918',
      foreground: '#EDF3EF',
      card: '#1D2623',
      cardForeground: '#EDF3EF',
      muted: '#253A35',
      mutedForeground: '#A9C0A4',
      border: '#2E4740',
      primary: '#227A86',
      primaryHover: '#1B646E',
      primaryForeground: '#FFFFFF',
      primaryInk: '#64C2CE',
      accent: '#183B37',
      accentForeground: '#A9C0A4',
      sidebar: '#19211E',
      sidebarForeground: '#EDF3EF',
      sidebarMutedForeground: '#A9C0A4',
      sidebarBorder: '#2E4740',
      sidebarAccent: '#253A35',
      sidebarAccentForeground: '#A9C0A4',
      chartPrimary: '#308C99',
      chartSecondary: '#A9C0A4',
      chartTertiary: '#096D65',
      chartGrid: '#2E4740',
      shellFrom: '#1F1D1E',
      shellVia: '#253A35',
      shellTo: '#096D65',
    },
  },
  {
    id: 'ficus_rose',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Фікус і троянда',
    nameEn: 'Ficus & Dusty Rose',
    subtitleUk: 'Хвойний ліс, олива й пудрова троянда',
    subtitleEn: 'Deep ficus foliage with dusty rose warmth',
    swatches: [
      { hex: '#AF6E68', label: 'Dusty Rose' },
      { hex: '#171C18', label: 'Night Moss' },
      { hex: '#1D2D20', label: 'Forest Dark' },
      { hex: '#365337', label: 'Ficus Leaf' },
      { hex: '#578153', label: 'Olive Sage' },
    ],
    light: {
      background: '#F5F6F4',
      foreground: '#171C18',
      card: '#FFFFFF',
      cardForeground: '#171C18',
      muted: '#EAECE8',
      mutedForeground: '#4A584C',
      border: '#D7DDD5',
      primary: '#365337',
      primaryHover: '#29402A',
      primaryForeground: '#FFFFFF',
      primaryInk: '#365337',
      accent: '#F5EAE8',
      accentForeground: '#8A4E48',
      sidebar: '#FAFBF9',
      sidebarForeground: '#171C18',
      sidebarMutedForeground: '#4A584C',
      sidebarBorder: '#D7DDD5',
      sidebarAccent: '#EBF0EA',
      sidebarAccentForeground: '#1D2D20',
      chartPrimary: '#365337',
      chartSecondary: '#AF6E68',
      chartTertiary: '#578153',
      chartGrid: '#D7DDD5',
      shellFrom: '#171C18',
      shellVia: '#1D2D20',
      shellTo: '#365337',
    },
    dark: {
      background: '#121613',
      foreground: '#EEF2EE',
      card: '#1B261D',
      cardForeground: '#EEF2EE',
      muted: '#253528',
      mutedForeground: '#A6B7A7',
      border: '#2F4532',
      primary: '#4B7448',
      primaryHover: '#3E623B',
      primaryForeground: '#FFFFFF',
      primaryInk: '#8DB888',
      accent: '#2D2121',
      accentForeground: '#D89A94',
      sidebar: '#172018',
      sidebarForeground: '#EEF2EE',
      sidebarMutedForeground: '#A6B7A7',
      sidebarBorder: '#2F4532',
      sidebarAccent: '#263829',
      sidebarAccentForeground: '#D89A94',
      chartPrimary: '#578153',
      chartSecondary: '#AF6E68',
      chartTertiary: '#8DB888',
      chartGrid: '#2F4532',
      shellFrom: '#171C18',
      shellVia: '#1D2D20',
      shellTo: '#365337',
    },
  },
  {
    id: 'coastal_gold',
    isCuratedPalette: true,
    recommendedMode: 'light',
    nameUk: 'Лазур і золото',
    nameEn: 'Lagoon & Gold',
    subtitleUk: 'Охра золота, теплий пісок і глибокий петроль',
    subtitleEn: 'Ochre gold, sand greige & coastal petrol teal',
    swatches: [
      { hex: '#C39501', label: 'Ochre Gold' },
      { hex: '#DAC961', label: 'Sunlit Sand' },
      { hex: '#BFBDB0', label: 'Greige Stone' },
      { hex: '#43939E', label: 'Lagoon Aqua' },
      { hex: '#015263', label: 'Deep Petrol' },
    ],
    light: {
      background: '#F6F5F0',
      foreground: '#0E262B',
      card: '#FFFFFF',
      cardForeground: '#0E262B',
      muted: '#ECEAE1',
      mutedForeground: '#4B6368',
      border: '#D8D5C8',
      primary: '#015263',
      primaryHover: '#01404D',
      primaryForeground: '#FFFFFF',
      primaryInk: '#015263',
      accent: '#F8F2D9',
      accentForeground: '#8A6700',
      sidebar: '#FAF9F5',
      sidebarForeground: '#0E262B',
      sidebarMutedForeground: '#4B6368',
      sidebarBorder: '#D8D5C8',
      sidebarAccent: '#E3F1F3',
      sidebarAccentForeground: '#015263',
      chartPrimary: '#43939E',
      chartSecondary: '#C39501',
      chartTertiary: '#015263',
      chartGrid: '#D8D5C8',
      shellFrom: '#013B47',
      shellVia: '#015263',
      shellTo: '#2A6F78',
    },
    dark: {
      background: '#0B1D22',
      foreground: '#F2F4F1',
      card: '#112B32',
      cardForeground: '#F2F4F1',
      muted: '#183B44',
      mutedForeground: '#BFBDB0',
      border: '#214F5B',
      primary: '#DAC961',
      primaryHover: '#C9B74D',
      primaryForeground: '#0B1D22',
      primaryInk: '#DAC961',
      accent: '#153A43',
      accentForeground: '#DAC961',
      sidebar: '#0E242A',
      sidebarForeground: '#F2F4F1',
      sidebarMutedForeground: '#BFBDB0',
      sidebarBorder: '#214F5B',
      sidebarAccent: '#183B44',
      sidebarAccentForeground: '#DAC961',
      chartPrimary: '#43939E',
      chartSecondary: '#DAC961',
      chartTertiary: '#C39501',
      chartGrid: '#214F5B',
      shellFrom: '#08171B',
      shellVia: '#015263',
      shellTo: '#1A4B56',
    },
  },
  {
    id: 'winter_pastel',
    isCuratedPalette: true,
    recommendedMode: 'light',
    nameUk: 'Снігова пастель',
    nameEn: 'Winter Shimmer',
    subtitleUk: 'Крижаний блакитний, бурулька й ніжно-рожевий',
    subtitleEn: 'Grey shimmer, icicle blue bell & dusty pink',
    swatches: [
      { hex: '#C6CFD9', label: 'Grey Shimmer' },
      { hex: '#A3C6E0', label: 'Icicle Blue' },
      { hex: '#87B1D0', label: 'Blue Bell' },
      { hex: '#466B89', label: 'Winter Spirit' },
      { hex: '#D0B2C1', label: 'Polar Rose' },
    ],
    light: {
      background: '#F1F4F8',
      foreground: '#1D2D3B',
      card: '#FFFFFF',
      cardForeground: '#1D2D3B',
      muted: '#E4EBF2',
      mutedForeground: '#4E657A',
      border: '#CDD7E2',
      primary: '#466B89',
      primaryHover: '#385770',
      primaryForeground: '#FFFFFF',
      primaryInk: '#466B89',
      accent: '#F4EBF0',
      accentForeground: '#704D5E',
      sidebar: '#F8FAFC',
      sidebarForeground: '#1D2D3B',
      sidebarMutedForeground: '#4E657A',
      sidebarBorder: '#CDD7E2',
      sidebarAccent: '#E4EFF7',
      sidebarAccentForeground: '#466B89',
      chartPrimary: '#466B89',
      chartSecondary: '#87B1D0',
      chartTertiary: '#D0B2C1',
      chartGrid: '#CDD7E2',
      shellFrom: '#2F4A61',
      shellVia: '#466B89',
      shellTo: '#6288A6',
    },
    dark: {
      background: '#141D26',
      foreground: '#EDF2F7',
      card: '#1C2936',
      cardForeground: '#EDF2F7',
      muted: '#253749',
      mutedForeground: '#A3C6E0',
      border: '#31485E',
      primary: '#87B1D0',
      primaryHover: '#75A1C2',
      primaryForeground: '#10202E',
      primaryInk: '#A3C6E0',
      accent: '#2D2936',
      accentForeground: '#E2C6D4',
      sidebar: '#18232E',
      sidebarForeground: '#EDF2F7',
      sidebarMutedForeground: '#A3C6E0',
      sidebarBorder: '#31485E',
      sidebarAccent: '#253749',
      sidebarAccentForeground: '#A3C6E0',
      chartPrimary: '#87B1D0',
      chartSecondary: '#D0B2C1',
      chartTertiary: '#A3C6E0',
      chartGrid: '#31485E',
      shellFrom: '#141D26',
      shellVia: '#263D52',
      shellTo: '#466B89',
    },
  },
  {
    id: 'crane_gold',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Ніч і шампань',
    nameEn: 'Indigo & Champagne',
    subtitleUk: 'Північний синій, сталь і тепле золото шампань',
    subtitleEn: 'Midnight navy, silver mist & champagne gold',
    swatches: [
      { hex: '#071739', label: 'Midnight Indigo' },
      { hex: '#4B6382', label: 'Slate Blue' },
      { hex: '#A4B5C4', label: 'Silver Mist' },
      { hex: '#CDD5DB', label: 'Pearl Frost' },
      { hex: '#A68868', label: 'Warm Bronze' },
      { hex: '#E3C39D', label: 'Champagne Gold' },
    ],
    light: {
      background: '#F3F5F7',
      foreground: '#071739',
      card: '#FFFFFF',
      cardForeground: '#071739',
      muted: '#E6EAEF',
      mutedForeground: '#4B6382',
      border: '#CDD5DB',
      primary: '#071739',
      primaryHover: '#112754',
      primaryForeground: '#FFFFFF',
      primaryInk: '#071739',
      accent: '#F7EFE4',
      accentForeground: '#7A5E40',
      sidebar: '#FAFBFD',
      sidebarForeground: '#071739',
      sidebarMutedForeground: '#4B6382',
      sidebarBorder: '#CDD5DB',
      sidebarAccent: '#E8EDF3',
      sidebarAccentForeground: '#071739',
      chartPrimary: '#4B6382',
      chartSecondary: '#A68868',
      chartTertiary: '#071739',
      chartGrid: '#CDD5DB',
      shellFrom: '#071739',
      shellVia: '#1A3059',
      shellTo: '#4B6382',
    },
    dark: {
      background: '#071739',
      foreground: '#F2F4F7',
      card: '#0E214A',
      cardForeground: '#F2F4F7',
      muted: '#182E5C',
      mutedForeground: '#A4B5C4',
      border: '#264173',
      primary: '#E3C39D',
      primaryHover: '#D6B287',
      primaryForeground: '#071739',
      primaryInk: '#E3C39D',
      accent: '#182E5C',
      accentForeground: '#E3C39D',
      sidebar: '#0A1B40',
      sidebarForeground: '#F2F4F7',
      sidebarMutedForeground: '#A4B5C4',
      sidebarBorder: '#264173',
      sidebarAccent: '#182E5C',
      sidebarAccentForeground: '#E3C39D',
      chartPrimary: '#E3C39D',
      chartSecondary: '#A4B5C4',
      chartTertiary: '#A68868',
      chartGrid: '#264173',
      shellFrom: '#071739',
      shellVia: '#122754',
      shellTo: '#2E4366',
    },
  },
  {
    id: 'arctic_astronaut',
    isCuratedPalette: true,
    recommendedMode: 'light',
    nameUk: 'Арктичний космос',
    nameEn: 'Arctic Orbit',
    subtitleUk: 'Крижаний туман, сталевий графіт і холодний сріблястий',
    subtitleEn: 'Glacier ice, arctic slate & storm steel',
    swatches: [
      { hex: '#435565', label: 'Arctic Slate' },
      { hex: '#738A9A', label: 'Storm Steel' },
      { hex: '#636D7D', label: 'Graphite Dusk' },
      { hex: '#CCDBE2', label: 'Glacier Ice' },
      { hex: '#697773', label: 'Frost Sage' },
    ],
    light: {
      background: '#EEF3F6',
      foreground: '#222E38',
      card: '#FAFCFD',
      cardForeground: '#222E38',
      muted: '#DFE9EE',
      mutedForeground: '#4E5F6D',
      border: '#C7D6DD',
      primary: '#435565',
      primaryHover: '#354452',
      primaryForeground: '#FFFFFF',
      primaryInk: '#435565',
      accent: '#DCE8EE',
      accentForeground: '#334352',
      sidebar: '#F7FAFC',
      sidebarForeground: '#222E38',
      sidebarMutedForeground: '#4E5F6D',
      sidebarBorder: '#C7D6DD',
      sidebarAccent: '#DCE8EE',
      sidebarAccentForeground: '#2E3D4B',
      chartPrimary: '#435565',
      chartSecondary: '#738A9A',
      chartTertiary: '#697773',
      chartGrid: '#C7D6DD',
      shellFrom: '#2F3D4A',
      shellVia: '#435565',
      shellTo: '#636D7D',
    },
    dark: {
      background: '#19222B',
      foreground: '#EBF1F4',
      card: '#222E3A',
      cardForeground: '#EBF1F4',
      muted: '#2D3C4B',
      mutedForeground: '#CCDBE2',
      border: '#3B4D5F',
      primary: '#CCDBE2',
      primaryHover: '#B8CBD4',
      primaryForeground: '#151E26',
      primaryInk: '#CCDBE2',
      accent: '#2D3E4D',
      accentForeground: '#CCDBE2',
      sidebar: '#1D2833',
      sidebarForeground: '#EBF1F4',
      sidebarMutedForeground: '#CCDBE2',
      sidebarBorder: '#3B4D5F',
      sidebarAccent: '#2D3C4B',
      sidebarAccentForeground: '#CCDBE2',
      chartPrimary: '#CCDBE2',
      chartSecondary: '#738A9A',
      chartTertiary: '#697773',
      chartGrid: '#3B4D5F',
      shellFrom: '#19222B',
      shellVia: '#2C3A48',
      shellTo: '#435565',
    },
  },
  {
    id: 'caesar_burgundy',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Чорний, бордо і білий',
    nameEn: 'Editorial Burgundy',
    subtitleUk: 'Контрастний обсидіан, королівський бордо та чистий білий',
    subtitleEn: 'Pure obsidian black, deep burgundy & crisp white',
    swatches: [
      { hex: '#000000', label: 'Black' },
      { hex: '#6D001A', label: 'Burgundy' },
      { hex: '#FFFFFF', label: 'White' },
    ],
    light: {
      background: '#F7F6F6',
      foreground: '#000000',
      card: '#FFFFFF',
      cardForeground: '#000000',
      muted: '#EFECEE',
      mutedForeground: '#52494B',
      border: '#E0D9DB',
      primary: '#6D001A',
      primaryHover: '#520013',
      primaryForeground: '#FFFFFF',
      primaryInk: '#6D001A',
      accent: '#F7E7EB',
      accentForeground: '#6D001A',
      sidebar: '#FFFFFF',
      sidebarForeground: '#000000',
      sidebarMutedForeground: '#52494B',
      sidebarBorder: '#E0D9DB',
      sidebarAccent: '#F7E7EB',
      sidebarAccentForeground: '#6D001A',
      chartPrimary: '#6D001A',
      chartSecondary: '#1A1A1A',
      chartTertiary: '#9E334B',
      chartGrid: '#E0D9DB',
      shellFrom: '#000000',
      shellVia: '#38000D',
      shellTo: '#6D001A',
    },
    dark: {
      background: '#050506',
      foreground: '#FFFFFF',
      card: '#111012',
      cardForeground: '#FFFFFF',
      muted: '#1D1719',
      mutedForeground: '#C7BEC0',
      border: '#2E2125',
      primary: '#8C112E',
      primaryHover: '#A31738',
      primaryForeground: '#FFFFFF',
      primaryInk: '#F094A8',
      accent: '#2D0A14',
      accentForeground: '#FFD6DF',
      sidebar: '#0B0A0C',
      sidebarForeground: '#FFFFFF',
      sidebarMutedForeground: '#C7BEC0',
      sidebarBorder: '#2E2125',
      sidebarAccent: '#2D0A14',
      sidebarAccentForeground: '#FFD6DF',
      chartPrimary: '#A8183A',
      chartSecondary: '#E5E5E5',
      chartTertiary: '#6D001A',
      chartGrid: '#2E2125',
      shellFrom: '#000000',
      shellVia: '#29000A',
      shellTo: '#6D001A',
    },
  },
  {
    id: 'ocean_waves',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Океанські хвилі',
    nameEn: 'Deep Ocean Waves',
    subtitleUk: 'Морська піна, пелагічний синій і глибока безодня',
    subtitleEn: 'Foam white, sea spray ice & abyssal navy',
    swatches: [
      { hex: '#0A1931', label: 'Abyssal Navy' },
      { hex: '#B3CFE5', label: 'Sea Spray' },
      { hex: '#4A7FA7', label: 'Pelagic Blue' },
      { hex: '#1A3D63', label: 'Deep Ocean' },
      { hex: '#F6FAFD', label: 'Foam White' },
    ],
    light: {
      background: '#F6FAFD',
      foreground: '#0A1931',
      card: '#FFFFFF',
      cardForeground: '#0A1931',
      muted: '#E6F0F8',
      mutedForeground: '#3B5C7D',
      border: '#CAE0F0',
      primary: '#1A3D63',
      primaryHover: '#132E4B',
      primaryForeground: '#FFFFFF',
      primaryInk: '#1A3D63',
      accent: '#E1EEF8',
      accentForeground: '#1A3D63',
      sidebar: '#FFFFFF',
      sidebarForeground: '#0A1931',
      sidebarMutedForeground: '#3B5C7D',
      sidebarBorder: '#CAE0F0',
      sidebarAccent: '#E1EEF8',
      sidebarAccentForeground: '#1A3D63',
      chartPrimary: '#4A7FA7',
      chartSecondary: '#1A3D63',
      chartTertiary: '#B3CFE5',
      chartGrid: '#CAE0F0',
      shellFrom: '#0A1931',
      shellVia: '#1A3D63',
      shellTo: '#4A7FA7',
    },
    dark: {
      background: '#0A1931',
      foreground: '#F6FAFD',
      card: '#112545',
      cardForeground: '#F6FAFD',
      muted: '#1A3D63',
      mutedForeground: '#B3CFE5',
      border: '#25507D',
      primary: '#B3CFE5',
      primaryHover: '#9EC1DC',
      primaryForeground: '#0A1931',
      primaryInk: '#B3CFE5',
      accent: '#1A3D63',
      accentForeground: '#F6FAFD',
      sidebar: '#0D1F3C',
      sidebarForeground: '#F6FAFD',
      sidebarMutedForeground: '#B3CFE5',
      sidebarBorder: '#25507D',
      sidebarAccent: '#1A3D63',
      sidebarAccentForeground: '#F6FAFD',
      chartPrimary: '#B3CFE5',
      chartSecondary: '#4A7FA7',
      chartTertiary: '#1A3D63',
      chartGrid: '#25507D',
      shellFrom: '#0A1931',
      shellVia: '#1A3D63',
      shellTo: '#4A7FA7',
    },
  },
  {
    id: 'espresso_blueberry',
    isCuratedPalette: true,
    recommendedMode: 'dark',
    nameUk: 'Шоколад і чорниця',
    nameEn: 'Espresso & Blueberry',
    subtitleUk: 'Темне какао, еспресо та прохолодний чорничний туман',
    subtitleEn: 'Deep espresso, cocoa chestnut & blueberry mist',
    swatches: [
      { hex: '#37160F', label: 'Dark Espresso' },
      { hex: '#78371B', label: 'Cocoa Chestnut' },
      { hex: '#8095A6', label: 'Blueberry Mist' },
      { hex: '#2F4054', label: 'Slate Dusk' },
      { hex: '#111111', label: 'Obsidian Bean' },
    ],
    light: {
      background: '#F6F4F2',
      foreground: '#1B1412',
      card: '#FFFFFF',
      cardForeground: '#1B1412',
      muted: '#EDE9E5',
      mutedForeground: '#5C4C46',
      border: '#DBD3CD',
      primary: '#78371B',
      primaryHover: '#602B14',
      primaryForeground: '#FFFFFF',
      primaryInk: '#78371B',
      accent: '#EBF0F4',
      accentForeground: '#2F4054',
      sidebar: '#FAF8F6',
      sidebarForeground: '#1B1412',
      sidebarMutedForeground: '#5C4C46',
      sidebarBorder: '#DBD3CD',
      sidebarAccent: '#F3EAE4',
      sidebarAccentForeground: '#78371B',
      chartPrimary: '#78371B',
      chartSecondary: '#2F4054',
      chartTertiary: '#8095A6',
      chartGrid: '#DBD3CD',
      shellFrom: '#111111',
      shellVia: '#37160F',
      shellTo: '#2F4054',
    },
    dark: {
      background: '#111111',
      foreground: '#F3EFEA',
      card: '#1E1412',
      cardForeground: '#F3EFEA',
      muted: '#2D1B16',
      mutedForeground: '#B7BFC6',
      border: '#3E2720',
      primary: '#8095A6',
      primaryHover: '#6E8598',
      primaryForeground: '#111111',
      primaryInk: '#A3B6C6',
      accent: '#2F4054',
      accentForeground: '#E2EBF2',
      sidebar: '#171110',
      sidebarForeground: '#F3EFEA',
      sidebarMutedForeground: '#B7BFC6',
      sidebarBorder: '#3E2720',
      sidebarAccent: '#2F4054',
      sidebarAccentForeground: '#E2EBF2',
      chartPrimary: '#8095A6',
      chartSecondary: '#A85734',
      chartTertiary: '#2F4054',
      chartGrid: '#3E2720',
      shellFrom: '#111111',
      shellVia: '#37160F',
      shellTo: '#2F4054',
    },
  },
];

export const LEGACY_DESIGN_PRESETS: ColorPalettePreset[] = [
  {
    id: 'minimal',
    isCuratedPalette: false,
    recommendedMode: 'light',
    nameUk: 'Мінімал',
    nameEn: 'Minimal',
    subtitleUk: 'Чистий синій і нейтральний сланець',
    subtitleEn: 'Clean cobalt blue & crisp slate',
    swatches: [
      { hex: '#2563EB', label: 'Cobalt' },
      { hex: '#F8F9FB', label: 'Mist White' },
      { hex: '#0F172A', label: 'Slate Ink' },
    ],
    light: {
      background: '#F8F9FB',
      foreground: '#0F172A',
      card: '#FFFFFF',
      cardForeground: '#0F172A',
      muted: '#F1F5F9',
      mutedForeground: '#64748B',
      border: '#E5E7EB',
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      primaryForeground: '#FFFFFF',
      primaryInk: '#2563EB',
      accent: '#EFF6FF',
      accentForeground: '#1D4ED8',
      sidebar: '#FFFFFF',
      sidebarForeground: '#0F172A',
      sidebarMutedForeground: '#64748B',
      sidebarBorder: '#E5E7EB',
      sidebarAccent: '#EFF6FF',
      sidebarAccentForeground: '#1D4ED8',
      chartPrimary: '#2563EB',
      chartSecondary: '#10B981',
      chartTertiary: '#64748B',
      chartGrid: '#E2E8F0',
      shellFrom: '#0F172A',
      shellVia: '#1E3A5F',
      shellTo: '#0F172A',
    },
    dark: {
      background: '#0B1120',
      foreground: '#F8FAFC',
      card: '#111827',
      cardForeground: '#F8FAFC',
      muted: '#1E293B',
      mutedForeground: '#94A3B8',
      border: '#1F2937',
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      primaryForeground: '#FFFFFF',
      primaryInk: '#60A5FA',
      accent: '#172554',
      accentForeground: '#93C5FD',
      sidebar: '#111827',
      sidebarForeground: '#F8FAFC',
      sidebarMutedForeground: '#94A3B8',
      sidebarBorder: '#1F2937',
      sidebarAccent: '#172554',
      sidebarAccentForeground: '#93C5FD',
      chartPrimary: '#3B82F6',
      chartSecondary: '#10B981',
      chartTertiary: '#64748B',
      chartGrid: '#1F2937',
      shellFrom: '#0F172A',
      shellVia: '#1E3A5F',
      shellTo: '#0F172A',
    },
  },
  {
    id: 'editorial',
    isCuratedPalette: false,
    recommendedMode: 'light',
    nameUk: 'Преміум-блокнот',
    nameEn: 'Editorial',
    subtitleUk: 'Теплий папір, чорнило й мʼякий графіт',
    subtitleEn: 'Warm paper, espresso ink & gentle borders',
    swatches: [
      { hex: '#1E293B', label: 'Ink Slate' },
      { hex: '#FBFAF7', label: 'Warm Paper' },
      { hex: '#D97706', label: 'Amber Ochre' },
    ],
    light: {
      background: '#FBFAF7',
      foreground: '#1C1917',
      card: '#FFFFFF',
      cardForeground: '#1C1917',
      muted: '#F3EFE6',
      mutedForeground: '#57534E',
      border: '#E7E0D2',
      primary: '#1E293B',
      primaryHover: '#0F172A',
      primaryForeground: '#FFFFFF',
      primaryInk: '#1E293B',
      accent: '#F5EFE2',
      accentForeground: '#78350F',
      sidebar: '#FDFCF9',
      sidebarForeground: '#1C1917',
      sidebarMutedForeground: '#57534E',
      sidebarBorder: '#E7E0D2',
      sidebarAccent: '#F3EFE6',
      sidebarAccentForeground: '#1C1917',
      chartPrimary: '#1E293B',
      chartSecondary: '#B45309',
      chartTertiary: '#78716C',
      chartGrid: '#E7E0D2',
      shellFrom: '#1C1917',
      shellVia: '#292524',
      shellTo: '#44403C',
    },
    dark: {
      background: '#141210',
      foreground: '#F5F5F4',
      card: '#1C1917',
      cardForeground: '#F5F5F4',
      muted: '#292524',
      mutedForeground: '#A8A29E',
      border: '#2E2925',
      primary: '#F59E0B',
      primaryHover: '#D97706',
      primaryForeground: '#141210',
      primaryInk: '#FBBF24',
      accent: '#2E2318',
      accentForeground: '#FCD34D',
      sidebar: '#181512',
      sidebarForeground: '#F5F5F4',
      sidebarMutedForeground: '#A8A29E',
      sidebarBorder: '#2E2925',
      sidebarAccent: '#292524',
      sidebarAccentForeground: '#FCD34D',
      chartPrimary: '#F59E0B',
      chartSecondary: '#10B981',
      chartTertiary: '#A8A29E',
      chartGrid: '#2E2925',
      shellFrom: '#141210',
      shellVia: '#292524',
      shellTo: '#44403C',
    },
  },
  {
    id: 'classic',
    isCuratedPalette: false,
    recommendedMode: 'light',
    nameUk: 'Класика',
    nameEn: 'Classic',
    subtitleUk: 'Насичений індіго та строгий контраст',
    subtitleEn: 'Crisp indigo & structured contrast',
    swatches: [
      { hex: '#4338CA', label: 'Indigo' },
      { hex: '#F4F6FA', label: 'Ice Grey' },
      { hex: '#1E1B4B', label: 'Deep Indigo' },
    ],
    light: {
      background: '#F4F6FA',
      foreground: '#111827',
      card: '#FFFFFF',
      cardForeground: '#111827',
      muted: '#E8ECF4',
      mutedForeground: '#4B5563',
      border: '#DCE1EC',
      primary: '#4338CA',
      primaryHover: '#3730A3',
      primaryForeground: '#FFFFFF',
      primaryInk: '#4338CA',
      accent: '#EEF2FF',
      accentForeground: '#3730A3',
      sidebar: '#FFFFFF',
      sidebarForeground: '#111827',
      sidebarMutedForeground: '#4B5563',
      sidebarBorder: '#DCE1EC',
      sidebarAccent: '#EEF2FF',
      sidebarAccentForeground: '#3730A3',
      chartPrimary: '#4338CA',
      chartSecondary: '#059669',
      chartTertiary: '#6B7280',
      chartGrid: '#DCE1EC',
      shellFrom: '#1E1B4B',
      shellVia: '#312E81',
      shellTo: '#1E1B4B',
    },
    dark: {
      background: '#0C0F1D',
      foreground: '#F9FAFB',
      card: '#13182B',
      cardForeground: '#F9FAFB',
      muted: '#1F2640',
      mutedForeground: '#9CA3AF',
      border: '#283152',
      primary: '#4F46E5',
      primaryHover: '#4338CA',
      primaryForeground: '#FFFFFF',
      primaryInk: '#818CF8',
      accent: '#1E1B4B',
      accentForeground: '#C7D2FE',
      sidebar: '#101426',
      sidebarForeground: '#F9FAFB',
      sidebarMutedForeground: '#9CA3AF',
      sidebarBorder: '#283152',
      sidebarAccent: '#1E1B4B',
      sidebarAccentForeground: '#C7D2FE',
      chartPrimary: '#818CF8',
      chartSecondary: '#34D399',
      chartTertiary: '#9CA3AF',
      chartGrid: '#283152',
      shellFrom: '#0C0F1D',
      shellVia: '#1E1B4B',
      shellTo: '#312E81',
    },
  },
];

export const ALL_THEME_PRESETS: ColorPalettePreset[] = [
  ...LEGACY_DESIGN_PRESETS,
  ...COLOR_PALETTE_PRESETS,
];

const THEME_MAP = new Map<string, ColorPalettePreset>(
  ALL_THEME_PRESETS.map(preset => [preset.id, preset])
);

export function resolveDesignTheme(raw?: string | null): DesignTheme {
  if (raw && THEME_MAP.has(raw)) {
    return raw as DesignTheme;
  }
  return 'alpine_horizon';
}

export function getThemePreset(theme?: string | null): ColorPalettePreset {
  const id = resolveDesignTheme(theme);
  return THEME_MAP.get(id) || COLOR_PALETTE_PRESETS[0];
}

export function getThemeModeTokens(
  theme: string | null | undefined,
  isDarkMode: boolean
): PaletteModeTokens {
  const preset = getThemePreset(theme);
  return isDarkMode ? preset.dark : preset.light;
}

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map(n => n.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbTuple(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgbTuple(hexA);
  const [r2, g2, b2] = hexToRgbTuple(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex([
    r1 + (r2 - r1) * w,
    g1 + (g2 - g1) * w,
    b1 + (b2 - b1) * w,
  ]);
}

function ensureAccessibleButtonColor(
  candidateHex: string,
  preferDarkFg: boolean
): { bg: string; fg: string; hover: string } {
  const lightFg = '#FFFFFF';
  const darkFg = '#0F172A';
  const crLight = getContrastRatio(lightFg, candidateHex);
  const crDark = getContrastRatio(darkFg, candidateHex);

  const fg = crLight >= crDark ? lightFg : darkFg;
  let bg = candidateHex.toUpperCase();

  if (getContrastRatio(fg, bg) < 4.5) {
    const target = fg === lightFg ? '#000000' : '#FFFFFF';
    for (let step = 1; step <= 12; step++) {
      const mixed = mixHex(bg, target, step * 0.06);
      if (getContrastRatio(fg, mixed) >= 4.55) {
        bg = mixed;
        break;
      }
    }
  } else if (preferDarkFg && crDark >= 4.5 && crLight < 4.5) {
    bg = candidateHex.toUpperCase();
  }

  const hover = mixHex(bg, fg === lightFg ? '#000000' : '#FFFFFF', 0.14);
  return { bg, fg, hover };
}

function ensureAccessibleInkOnSurface(candidateHex: string, surfaceHex: string, fallbackInk: string): string {
  if (getContrastRatio(candidateHex, surfaceHex) >= 4.5) {
    return candidateHex.toUpperCase();
  }
  const target = relativeLuminance(surfaceHex) > 0.4 ? '#0F172A' : '#FFFFFF';
  for (let step = 1; step <= 14; step++) {
    const mixed = mixHex(candidateHex, target, step * 0.06);
    if (getContrastRatio(mixed, surfaceHex) >= 4.55) {
      return mixed;
    }
  }
  return fallbackInk;
}

export function getEffectiveThemeTokens(
  theme: string | null | undefined,
  isDarkMode: boolean,
  overrides?: ThemeColorOverrides
): PaletteModeTokens {
  const base = getThemeModeTokens(theme, isDarkMode);
  if (!overrides || (!overrides.primaryHex && !overrides.chartAccentHex)) {
    return base;
  }

  const next: PaletteModeTokens = { ...base };

  if (overrides.primaryHex && HEX6_RE.test(overrides.primaryHex)) {
    const btn = ensureAccessibleButtonColor(overrides.primaryHex, isDarkMode);
    next.primary = btn.bg;
    next.primaryHover = btn.hover;
    next.primaryForeground = btn.fg;
    next.primaryInk = ensureAccessibleInkOnSurface(overrides.primaryHex, base.card, base.primaryInk);
    next.sidebarAccent = btn.bg;
    next.sidebarAccentForeground = btn.fg;
    next.chartPrimary = overrides.primaryHex.toUpperCase();
  }

  if (overrides.chartAccentHex && HEX6_RE.test(overrides.chartAccentHex)) {
    next.chartSecondary = overrides.chartAccentHex.toUpperCase();
  }

  return next;
}
